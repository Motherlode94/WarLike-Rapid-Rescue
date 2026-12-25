// Modes de jeu. Un mode n'est pas un autre moteur : c'est un jeu de règles appliqué à la
// même simulation (objectif, minuteries, conditions de victoire et d'échec, score).
// Le mode Arcade ne passe par aucun de ces crochets : son déroulement reste celui des
// règles n° 1, ce qui garde valides les replays et les codes existants. Fonctions pures.
import { CFG, OBJECTIVE } from '../core/config.js';
import { makeRng } from '../core/rng.js';

export const MODE_ORDER = ['arcade', 'time', 'survival', 'full', 'free', 'urgent', 'endless'];
export const MODES = {
  arcade: { name: 'Arcade', goal: `Sauver au moins ${OBJECTIVE} personnes et rejoindre l'arrivée.`, win: 'Arriver avec l\'objectif atteint.', lose: 'Bateau coulé.', reward: 'Récompenses normales, médailles de niveau.' },
  time: { name: 'Contre-la-montre', goal: 'Rejoindre l\'arrivée avant la fin du chrono. Chaque personne récupérée ajoute 5 s, le poste de secours 10 s.', win: 'Arriver à temps avec au moins 6 personnes sauvées.', lose: 'Chrono à zéro ou bateau coulé.', reward: 'Prime selon le temps restant.' },
  survival: { name: 'Survie', goal: 'La coque prend l\'eau en permanence. Chaque personne récupérée colmate 6 %.', win: 'Atteindre l\'arrivée avec au moins 5 personnes sauvées.', lose: 'Coque à zéro.', reward: 'Prime de survie selon la coque restante.' },
  full: { name: 'Sauvetage intégral', goal: 'Personne ne doit rester à l\'eau : sauver tout le monde.', win: 'Arriver avec tous les naufragés sauvés.', lose: 'Arriver en laissant quelqu\'un, un naufragé emporté, ou bateau coulé.', reward: 'Forte prime, uniquement en cas de réussite.' },
  free: { name: 'Exploration libre', goal: 'Naviguer sans chrono ni dégâts. La partie se termine quand tout le monde est sauvé ou depuis le menu de pause.', win: 'Aucune condition : c\'est un mode d\'entraînement.', lose: 'Aucune.', reward: 'Récompenses réduites, uniquement par personne réellement sauvée ; pas de médaille de niveau.' },
  urgent: { name: 'Intervention d\'urgence', goal: 'Huit personnes en détresse, chacune avec un compte à rebours dès votre approche.', win: 'Arriver avec au moins 6 personnes sauvées.', lose: 'Trois personnes emportées, ou bateau coulé.', reward: 'Prime de réussite, doublée si personne n\'est emporté.' },
  endless: { name: 'Sauvetage infini', goal: 'À chaque arrivée, un nouveau secteur commence : plus de courant, des chocs plus durs.', win: 'Pas de fin : aller le plus loin possible.', lose: 'Bateau coulé.', reward: 'Par personne sauvée et par secteur terminé.' },
};
const TIME_START = 80, TIME_PICKUP = 5, TIME_MID = 10, LEAK = 0.6, PATCH = 6, URGENT_KEEP = 8, URGENT_TIMER = 22, URGENT_MAX_GONE = 3;

// Prépare une simulation pour son mode (appelé une fois, à la création).
export function setupMode(sim) {
  const m = sim.mode; sim.objective = OBJECTIVE; sim.sector = 0; sim.gone = 0; sim.timeLeft = 0; sim.failReason = null; sim.curMul = 1;
  if (m === 'time') { sim.timeLeft = TIME_START; sim.objective = 6; }
  else if (m === 'survival') sim.objective = 5;
  else if (m === 'full') sim.objective = sim.survivors.length;
  else if (m === 'free') { sim.spec.hull = 1e9; sim.objective = sim.survivors.length; }
  else if (m === 'urgent') {
    const step = sim.survivors.length / URGENT_KEEP, keep = new Set(Array.from({ length: URGENT_KEEP }, (_, i) => Math.floor(i * step)));
    const before = sim.survivors;
    sim.survivors = sim.survivors.filter((s, i) => keep.has(i)); sim.survivors.forEach((s, i) => { s.id = i; s.urgent = s.timer = URGENT_TIMER; s.locked = false; });
    // Les objets du niveau qui désignent un naufragé suivent la nouvelle numérotation ; une personne non retenue donne -1.
    for (const th of sim.world.things) {
      if (th.survivor !== undefined) th.survivor = sim.survivors.indexOf(before[th.survivor]);
      if (th.survivors) th.survivors = th.survivors.map(i => sim.survivors.indexOf(before[i])).filter(i => i >= 0);
      if (th.type === 'key') th.taken = true;              // pas de sauvetage en deux étapes sous compte à rebours
    }
    // Règles n° 2 : au Port, une grue sur deux est à l'arrêt en Intervention d'urgence.
    if (sim.rv >= 2) { let k = 0; sim.world.things = sim.world.things.filter(th => !(th.type === 'bolt' && th.crane) || k++ % 2 === 0); }
    sim.objective = 6;
  } else if (m === 'endless') sim.objective = 0;
  if (m !== 'arcade') { const base = sim.track.current; sim.track.current = z => base(z) * sim.curMul; }      // le courant peut évoluer (secteurs)
}

function fail(sim, reason) { sim.state = 'failed'; sim.failReason = reason; sim.events.push({ type: 'failed', reason }); }

// Appelé à chaque pas, après les mécaniques et avant les zones (jamais en Arcade).
export function stepMode(sim, dt) {
  const m = sim.mode, b = sim.boat;
  for (const e of sim.events) {
    if (e.type === 'pickup') { if (m === 'time') sim.timeLeft += TIME_PICKUP; else if (m === 'survival') b.hull = Math.min(100, b.hull + PATCH); }
    else if (e.type === 'gone') sim.gone++;
  }
  if (m === 'time') { sim.timeLeft -= dt; if (sim.timeLeft <= 0) { sim.timeLeft = 0; fail(sim, 'Chrono écoulé'); } }
  else if (m === 'survival') { b.hull -= LEAK * dt; if (b.hull <= 0) { b.hull = 0; sim.state = 'sunk'; sim.events.push({ type: 'sunk' }); } }
  else if (m === 'full') { if (sim.gone > 0) fail(sim, 'Un naufragé a été emporté'); }
  else if (m === 'urgent') { if (sim.gone >= URGENT_MAX_GONE) fail(sim, 'Trop de personnes emportées'); }
  else if (m === 'free') { if (sim.saved >= sim.survivors.length && sim.state === 'play') { sim.state = 'finishing'; sim.finishT = 1.8; } }
}

// Crochets des zones : renvoie true si le mode a pris en charge l'arrivée (la partie ne se termine pas normalement).
export function onZone(sim, zone, unloaded) {
  const m = sim.mode;
  if (m === 'time' && !zone.final && !zone.timeGiven) { zone.timeGiven = true; sim.timeLeft += TIME_MID; }
  if (!zone.final) return false;
  if (m === 'free') return true;                                            // l'arrivée ne fait que débarquer
  if (m === 'full' && sim.saved < sim.survivors.length) { fail(sim, 'Des naufragés sont restés à l\'eau'); return true; }
  if (m === 'endless') { nextSector(sim); return true; }
  return false;
}

// Sauvetage infini : nouveau secteur. Le bateau repart du début, les naufragés et les objets
// réapparaissent (disposition tirée de la graine et du numéro de secteur), la difficulté monte.
function nextSector(sim) {
  const b = sim.boat, t = sim.track, r = makeRng(sim.seed * 97 + (sim.sector + 1) * 7919);
  sim.sector++; sim.curMul = 1 + 0.12 * sim.sector; sim.spec.hull = sim.baseHull / (1 + 0.1 * sim.sector);
  b.hull = Math.min(100, b.hull + 25); b.x = t.cx(0); b.z = 0; b.prevZ = 0; b.h = Math.atan(t.dcx(0)); b.vx = b.vz = b.vf = b.vl = 0; b.boost = 0; b.air = 0;
  for (const s of sim.survivors) {
    s.z = s.oz + (r() - 0.5) * 16; s.x = s.hold ? s.ox : t.cx(s.z) + (r() * 2 - 1) * (t.hw(s.z) - 4); if (s.hold) s.z = s.oz;
    if (!s.hold) for (let k = 0; k < 8 && sim.colliders.some(o => Math.hypot(o.x - s.x, o.z - s.z) < o.r + 2.5); k++) s.x = t.cx(s.z) + (r() * 2 - 1) * (t.hw(s.z) - 4);
    s.off = s.x - t.cx(s.z); s.state = 'water'; s.cd = 0; s.anim = 1; s.seat = -1; s.prog = 0; s.timer = s.urgent; s.started = false; s.zone = null; s.vx = s.vz = 0;
  }
  for (const z of sim.world.zones) { z.count = 0; z.repaired = false; }
  for (const th of sim.world.things) { if ('taken' in th) th.taken = false; if (th.type === 'slalom') th.state = 0; }
  sim.waves.length = 0; sim.seats.fill(null); sim.chain.length = 0;
  sim.events.push({ type: 'sector', n: sim.sector });
}

// Résultat d'une partie selon son mode : réussite, étoiles, score, objectif.
export function modeResult(sim, base) {
  const m = sim.mode, total = sim.survivors.length, saved = sim.saved, ended = sim.state === 'done', sunk = sim.state === 'sunk', failed = sim.state === 'failed';
  const r = { ...base, mode: m, total, objective: sim.objective, failed, reason: sim.failReason, sector: sim.sector, gone: sim.gone, timeLeft: Math.max(0, Math.round(sim.timeLeft * 10) / 10) };
  const hull = Math.max(0, Math.round(sim.boat.hull)), star = (a, b, c) => (c ? 3 : b ? 2 : a ? 1 : 0);
  if (m === 'time') { r.success = ended && saved >= 6; r.stars = r.success ? star(true, r.timeLeft >= 12, r.timeLeft >= 25) : 0; r.score = saved * 100 + (r.success ? Math.round(r.timeLeft * 20) + hull : 0) + base.bonus; }
  else if (m === 'survival') { r.success = ended && saved >= 5; r.stars = r.success ? star(true, hull >= 35, hull >= 60) : 0; r.score = saved * 100 + (r.success ? hull * 6 : 0) + base.bonus; }
  else if (m === 'full') { r.success = ended && saved >= total; r.stars = r.success ? star(true, sim.time <= 150, sim.time <= 125 && sim.stats.hits === 0) : 0; r.score = saved * 100 + (r.success ? 600 + hull + Math.max(0, Math.round((260 - sim.time) * 2)) : 0) + base.bonus; }
  else if (m === 'free') { r.success = saved > 0; r.stars = 0; r.score = saved * 50 + base.bonus; r.sunk = false; }
  else if (m === 'urgent') { r.success = ended && saved >= 6; r.stars = r.success ? star(true, sim.gone <= 1, sim.gone === 0 && saved >= total) : 0; r.score = saved * 150 + (r.success ? hull + 300 - sim.gone * 100 : 0) + base.bonus; }
  else if (m === 'endless') { r.success = sim.sector >= 1; r.stars = star(sim.sector >= 1, sim.sector >= 2, sim.sector >= 4); r.score = saved * 100 + sim.sector * 400 + base.bonus; }
  if (sunk && m !== 'endless') { r.success = false; r.stars = 0; }
  return r;
}
export const TIME_RULES = { TIME_START, TIME_PICKUP, TIME_MID, LEAK, PATCH, URGENT_KEEP, URGENT_TIMER, URGENT_MAX_GONE };
export { CFG };
