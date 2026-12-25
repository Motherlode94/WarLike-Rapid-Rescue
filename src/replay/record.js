// Enregistrement et rejeu déterministes. Une partie est entièrement décrite par son
// en-tête (parcours, règles, bateau, améliorations, version de simulation) et par la
// suite des commandes, une par pas de simulation. Fonctions pures.
import { SIM_VERSION, RULES_SUPPORTED, VERSION, clamp, keyRules } from '../core/config.js';
import { MODES } from '../missions/modes.js';
import { SIM_DT } from '../core/clock.js';
import { createSim, stepSim } from '../core/sim.js';
import { computeResult } from '../missions/mission.js';
import { LEVELS } from '../world/levels.js';
import { BOATS, UPGRADES, NO_UPGRADES } from '../boat/boats.js';

// Deux versions indépendantes : REPLAY_VERSION décrit la forme du fichier (migrable),
// replay.sim les règles de simulation sous lesquelles la partie a été jouée (non migrable :
// un replay n'est rejoué, et donc vérifié, qu'avec un moteur qui connaît ces règles).
export const REPLAY_FORMAT = 'wrr-replay', REPLAY_VERSION = 2, PATH_EVERY = 6;
export const DEFAULT_RULES = { d: 1, m: 0, mode: 'arcade' };

// Migration de forme : le format 1 (v0.6) n'avait pas de mode de jeu ; c'était toujours l'Arcade.
export function migrateReplay(o) {
  if (!o || typeof o !== 'object' || o.format !== REPLAY_FORMAT || o.v !== 1 || !o.course || !o.course.rules) return o;
  return { ...o, v: 2, course: { ...o.course, rules: { ...o.course.rules, mode: 'arcade' } } };
}

// Les commandes sont quantifiées au centième : la partie jouée et son rejeu reçoivent
// exactement les mêmes valeurs.
export const quantize = v => Math.round(clamp(v, -1, 1) * 100) + 0;      // « + 0 » : jamais de zéro négatif
export const fromQ = q => q / 100;

export class Recorder {
  constructor(runs = []) { this.runs = runs; this.steps = runs.reduce((n, r) => n + r[0], 0); }
  push(thrQ, steerQ) {
    const last = this.runs[this.runs.length - 1];
    if (last && last[1] === thrQ && last[2] === steerQ) last[0]++; else this.runs.push([1, thrQ, steerQ]);
    this.steps++;
  }
}

// Codage compact : par plage, un nombre de pas (varint) puis gaz et direction sur un octet chacun.
export function encodeInputs(runs) {
  const bytes = [];
  for (const [n, t, s] of runs) { let c = n; while (c >= 128) { bytes.push((c & 127) | 128); c = Math.floor(c / 128); } bytes.push(c, t + 100, s + 100); }
  let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
export function decodeInputs(str) {
  const bin = atob(str), runs = []; let i = 0;
  while (i < bin.length) {
    let n = 0, mul = 1, b;
    do { if (i >= bin.length) throw new Error('journal tronqué'); b = bin.charCodeAt(i++); n += (b & 127) * mul; mul *= 128; } while (b & 128);
    if (i + 1 >= bin.length) throw new Error('journal tronqué');
    const t = bin.charCodeAt(i++) - 100, s = bin.charCodeAt(i++) - 100;
    if (n < 1 || Math.abs(t) > 100 || Math.abs(s) > 100) throw new Error('commande hors limites');
    runs.push([n, t, s]);
  }
  return runs;
}

export const courseKey = c => `${c.level}:${c.seed}:${c.rules.d}:${c.rules.m}:r${keyRules(c.level)}` + (c.rules.mode && c.rules.mode !== 'arcade' ? ':' + c.rules.mode : '');   // clé inchangée pour l'Arcade
export const sameCourse = (a, b) => !!a && !!b && courseKey(a) === courseKey(b);
export function simFromHeader(h) { return createSim(h.course.seed, h.course.level, { boat: h.boat, upgrades: h.upgrades }, { ...h.course.rules, rv: h.sim }); }

// Empreinte de l'état : sert à vérifier qu'un rejeu aboutit exactement à la même partie.
export function stateHash(sim) {
  let h = 2166136261;
  const add = v => { const n = Math.round(v * 1000) | 0; h ^= n & 0xffff; h = Math.imul(h, 16777619); h ^= n >>> 16; h = Math.imul(h, 16777619); };
  const b = sim.boat; add(b.x); add(b.z); add(b.h); add(b.hull); add(sim.saved); add(sim.step); add(sim.bonus);
  for (const s of sim.survivors) { add(s.x); add(s.z); add(s.state.length * 7 + s.state.charCodeAt(0)); }
  if (sim.mode !== 'arcade') { add(sim.timeLeft); add(sim.sector); add(sim.gone); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function makeReplay(sim, recorder, course, date) {
  const r = computeResult(sim);
  return {
    format: REPLAY_FORMAT, v: REPLAY_VERSION, sim: sim.rv, game: VERSION, date: date.toISOString().slice(0, 16),
    course: { mode: course.mode, level: course.level, seed: course.seed, rules: { d: course.rules.d, m: course.rules.m, mode: sim.mode }, boat: course.boat || null },
    boat: sim.spec.id, upgrades: { ...NO_UPGRADES, ...sim.loadout.upgrades }, steps: recorder.steps, inputs: encodeInputs(recorder.runs),
    result: { score: r.score, saved: r.saved, stars: r.stars, time: Math.round(r.time * 10) / 10, hull: r.hull, sunk: r.sunk, failed: !!r.failed, sector: r.sector || 0 }, hash: stateHash(sim),
  };
}

// Contrôle de forme et de compatibilité d'un replay (importé ou stocké). Ne rejoue rien.
export function validateReplay(o) {
  const bad = (reason, extra) => ({ ok: false, reason, ...extra });
  if (!o || typeof o !== 'object' || o.format !== REPLAY_FORMAT) return bad("Ce fichier n'est pas un replay Rapid Rescue.");
  o = migrateReplay(o);
  if (o.v !== REPLAY_VERSION) return bad(`Format de replay ${o.v} non pris en charge (formats lus : 1 et ${REPLAY_VERSION}).`);
  // Incompatibilité réelle : des règles que ce moteur ne sait pas rejouer. Le résultat enregistré reste lisible, jamais « vérifié ».
  if (!RULES_SUPPORTED.includes(o.sim)) return bad(`Replay enregistré avec les règles n° ${o.sim}, que cette version ne sait pas rejouer (règles prises en charge : ${RULES_SUPPORTED.join(', ')}). Son résultat ne peut pas être vérifié.`, { rulesMismatch: true, stored: o.result });
  if (!o.course || !o.course.rules || !MODES[o.course.rules.mode]) return bad('Mode de jeu inconnu.');
  const c = o.course;
  if (!c || !LEVELS[c.level] || !Number.isInteger(c.seed) || c.seed < 0 || c.seed > 99999 || !c.rules || ![0, 1, 2].includes(c.rules.d) || !Number.isInteger(c.rules.m) || c.rules.m < 0 || c.rules.m > 7) return bad('Parcours invalide.');
  if (!BOATS[o.boat]) return bad('Bateau inconnu.');
  for (const k in UPGRADES) { const l = o.upgrades && o.upgrades[k]; if (!Number.isInteger(l) || l < 0 || l > UPGRADES[k].max) return bad('Améliorations invalides.'); }
  if (!Number.isInteger(o.steps) || o.steps < 1 || o.steps > 60 * 60 * 30 || typeof o.inputs !== 'string' || o.inputs.length > 400000) return bad('Journal de commandes invalide.');
  try { if (decodeInputs(o.inputs).reduce((n, r) => n + r[0], 0) !== o.steps) return bad('Journal de commandes incohérent.'); } catch (e) { return bad('Journal de commandes illisible.'); }
  return { ok: true };
}

// Rejoue un replay pas à pas. onStep(sim) est appelé après chaque pas ; renvoyer false arrête.
export function playReplay(replay, onStep, maxSteps = Infinity) {
  replay = migrateReplay(replay);
  const sim = simFromHeader(replay), runs = decodeInputs(replay.inputs), inp = { thr: 0, steer: 0 };
  let done = 0;
  outer: for (const [n, t, s] of runs) {
    inp.thr = fromQ(t); inp.steer = fromQ(s);
    for (let i = 0; i < n; i++) {
      if (done >= maxSteps) break outer;
      stepSim(sim, inp, SIM_DT); done++;
      if (onStep && onStep(sim) === false) break outer;
    }
  }
  return sim;
}

// Rejoue entièrement un replay et en tire le résumé : chronologie des sauvetages et des
// collisions, trajectoire (pour la carte et les fantômes), résultat, vérification.
export function analyzeReplay(replay) {
  const v = validateReplay(replay); if (!v.ok) return v;
  replay = migrateReplay(replay);
  const events = [], path = [];
  const sim = playReplay(replay, s => {
    if ((s.step - 1) % PATH_EVERY === 0) path.push(Math.round(s.boat.x * 100) / 100, Math.round(s.boat.z * 100) / 100, Math.round(s.boat.h * 1000) / 1000);
    for (const e of s.events) if (e.type !== 'bump' && e.type !== 'geyser' && e.type !== 'full') events.push({ step: s.step, t: s.step * SIM_DT, type: e.type, n: e.n, item: e.item, damage: e.damage ? Math.round(e.damage) : undefined, hit: e.hit, ok: e.ok, towed: e.towed, reason: e.reason, x: Math.round(s.boat.x), z: Math.round(s.boat.z) });
  });
  const hash = stateHash(sim), r = computeResult(sim), verified = hash === replay.hash && r.score === replay.result.score;
  return { ok: true, verified, reason: verified ? null : "Le rejeu n'aboutit pas au résultat enregistré : replay modifié ou règles différentes.", hash, result: r, events, path, steps: sim.step,
           rescues: events.filter(e => e.type === 'pickup' || e.type === 'unload' || e.type === 'lost' || e.type === 'gone'),
           collisions: events.filter(e => e.type === 'hit' || e.type === 'shock' || (e.type === 'bolt' && e.hit)), course: replay.course, track: sim.track, zones: sim.world.zones };
}

// Position du fantôme à un pas donné (interpolée entre deux échantillons de trajectoire).
export function ghostAt(path, step, out = {}) {
  const f = (step - 1) / PATH_EVERY, n = path.length / 3; if (n === 0 || f < 0) return null; if (f >= n - 1) return null;
  const i = Math.floor(f), k = f - i, a = i * 3, b = a + 3;
  out.x = path[a] + (path[b] - path[a]) * k; out.z = path[a + 1] + (path[b + 1] - path[a + 1]) * k;
  out.h = path[a + 2] + Math.atan2(Math.sin(path[b + 2] - path[a + 2]), Math.cos(path[b + 2] - path[a + 2])) * k;
  return out;
}
// Écart de temps avec le fantôme à progression égale (positif = le joueur est en retard).
export function ghostDelta(path, step, boatZ) {
  const n = path.length / 3; let lo = 0, hi = n - 1;
  if (n < 2 || path[(n - 1) * 3 + 1] > boatZ) return null;          // le fantôme n'est jamais allé aussi loin
  while (lo < hi) { const mid = (lo + hi) >> 1; if (path[mid * 3 + 1] <= boatZ) hi = mid; else lo = mid + 1; }
  return (step - (lo * PATH_EVERY + 1)) * SIM_DT;
}
