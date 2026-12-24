// Médailles, objectifs secondaires, parcours du jour, missions quotidiennes, objectifs
// hebdomadaires, carnet de collection et historique. Fonctions pures.
// Aucune série de connexions : manquer une journée ne fait rien perdre.
import { makeRng } from '../core/rng.js';
import { LEVELS, LEVEL_ORDER, MAIN_LEVELS } from '../world/levels.js';

export const PAR_TIME = { canyon: 110, city: 120, storm: 115, noel: 120, port: 125, wreck: 125 };
// Le parcours du jour et les missions tirent parmi ces niveaux : la liste ne change pas quand un niveau s'ajoute,
// pour ne pas modifier le parcours d'un jour déjà commencé.
const DAILY_LEVELS = ['canyon', 'city', 'storm'], DAILY_V9 = '2027-01-01';   // à partir de cette date, les niveaux de la v0.9 entrent dans le tirage
export const MEDALS = {
  rescue: { name: 'Sauvetage intégral', desc: 'Sauver les 14 naufragés' },
  clean: { name: 'Sans collision', desc: 'Réussir la mission sans aucun choc' },
  time: { name: 'Chronomètre', desc: 'Réussir la mission dans le temps imparti' },
  secure: { name: 'Remorquage sûr', desc: 'Réussir sans perdre une seule bouée (3 remorqués au moins)' },
  side: { name: 'Mission complète', desc: 'Remplir les trois objectifs secondaires' },
};
export const MEDAL_ORDER = ['rescue', 'clean', 'time', 'secure', 'side'];
// Médailles propres aux modes de jeu (une fois chacune).
export const MODE_MEDALS = {
  time: [['time_win', 'Dans les temps', 'Réussir un contre-la-montre', r => r.success], ['time_20', 'Large avance', 'Finir avec au moins 20 s au chrono', r => r.success && r.timeLeft >= 20]],
  survival: [['surv_win', 'Insubmersible', 'Réussir une survie', r => r.success], ['surv_50', 'À peine mouillé', 'Finir une survie avec au moins 50 % de coque', r => r.success && r.hull >= 50]],
  full: [['full_win', 'Personne à l\'eau', 'Réussir un sauvetage intégral', r => r.success], ['full_clean', 'Sans une rayure', 'Sauvetage intégral sans collision', (r, sim) => r.success && sim.stats.hits === 0]],
  free: [['free_all', 'Tour complet', 'Sauver tout le monde en exploration libre', r => r.saved >= r.total]],
  urgent: [['urg_win', 'Premier arrivé', 'Réussir une intervention d\'urgence', r => r.success], ['urg_all', 'Tous à temps', 'Intervention sans aucune personne emportée', r => r.success && r.gone === 0]],
  endless: [['end_3', 'Endurance', 'Atteindre le secteur 3', r => r.sector >= 3], ['end_30', 'Trente vies', 'Sauver 30 personnes en une partie', r => r.saved >= 30]],
};
export const MEDAL_COINS = 60, SECONDARY_COINS = 30, DAILY_COINS = 60, WEEKLY_COINS = 200, DAILY_COURSE_COINS = 80;

export const SECONDARY = {
  canyon: [['Finir avec au moins 80 % de coque', c => !c.r.sunk && c.sim.state === 'done' && c.r.hull >= 80], ['Sauver au moins 12 personnes', c => c.r.saved >= 12], ['Arriver en moins de 2 minutes', c => c.sim.state === 'done' && c.r.time <= 120 && c.r.saved > 0]],
  city: [['Sauver les deux chiens', c => c.r.dogs >= 2], ['Sauver les trois habitants des toits', c => c.roofs >= 3], ['Ne recevoir aucune décharge électrique', c => c.sim.state === 'done' && c.sim.stats.shocks === 0]],
  port: [['Sauver les deux dockers réfugiés sur les ouvrages', c => c.roofs >= 2], ['Libérer puis sauver le grutier', c => c.sim.survivors.some(s => s.keyed && s.state === 'saved')], ['Ne recevoir aucun conteneur de grue', c => c.sim.state === 'done' && !c.sim.craneHits]],
  wreck: [['Ramener les six passagers des canots', c => c.sim.survivors.filter(s => s.raft && s.state === 'saved').length >= 6], ['Retrouver les trois passagers isolés dans la brume', c => (c.sim.found || 0) >= 3], ['Répondre aux deux appels de détresse', c => (c.sim.alerts || 0) >= 2]],
  noel: [['Récupérer les six cadeaux', c => c.r.gifts >= 6], ['Valider les six portes en sucre d\'orge', c => c.sim.stats.gates >= 6], ['Finir avec au moins 70 % de coque', c => !c.r.sunk && c.sim.state === 'done' && c.r.hull >= 70]],
  storm: [['Valider les six portes de slalom', c => c.sim.stats.gates >= 6], ['Franchir trois vagues de face', c => c.sim.stats.waves >= 3], ['Réussir deux sauts', c => c.sim.stats.jumps >= 2]],
};

// Les vingt mécaniques du carnet, par type de « chose » rencontrée.
export const DISCOVERIES = {
  pillars: 'Piles de pont', roof: 'Naufragés sur les toits', gate: 'Écluses', whirl: 'Tourbillons', geyser: 'Conduites éclatées', spark: 'Câbles électriques',
  car: 'Voitures à la dérive', repair: 'Trousses de réparation', turbo: 'Turbo', dog: 'Chiens à sauver', slalom: 'Portes de slalom', gust: 'Rafales', bolt: 'Foudre',
  ramp: 'Tremplins et récifs', shark: 'Requins', fog: 'Bancs de brume', dinghy: 'Banc supplémentaire', drift: 'Radeaux à la dérive', urgent: 'Appels de détresse', wave: 'Vagues géantes',
};

export function evaluateRun(sim, r, levelId) {
  const roofs = sim.survivors.filter(s => s.hold && s.state === 'saved').length, ctx = { sim, r, roofs };
  const secondary = (SECONDARY[levelId] || []).map(([, test]) => !!test(ctx)), st = sim.stats;
  const medals = [];
  if (SECONDARY[levelId]) {
    if (r.saved >= r.total) medals.push('rescue');
    if (r.success && st.hits === 0) medals.push('clean');
    if (r.success && r.time <= PAR_TIME[levelId]) medals.push('time');
    if (r.success && st.lost === 0 && st.towed >= 3) medals.push('secure');
  }
  return { medals, secondary, roofs };
}

// ---------- Dates : jour et semaine en temps universel, identiques pour tous ----------
export const dateKey = (d = new Date()) => d.toISOString().slice(0, 10);
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-S${String(w).padStart(2, '0')}`;
}
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// Parcours du jour : même niveau et même graine pour tout le monde, à date donnée.
export function dailyCourse(key = dateKey()) {
  const h = hash('rapid-rescue:' + key);
  return { key, levelId: (key >= DAILY_V9 ? MAIN_LEVELS : DAILY_LEVELS)[h % (key >= DAILY_V9 ? MAIN_LEVELS : DAILY_LEVELS).length], seed: 1000 + (h >>> 3) % 90000 };
}

const DAILY_POOL = [
  r => ({ id: 'save', n: [15, 20, 25][Math.floor(r() * 3)] }), r => ({ id: 'stars', n: 2 + Math.floor(r() * 2) }), () => ({ id: 'clean', n: 1 }),
  () => ({ id: 'animal', n: 1 }), () => ({ id: 'daily', n: 1 }), r => ({ id: 'level', n: 1, level: DAILY_LEVELS[Math.floor(r() * 3)] }),
  r => ({ id: 'tow', n: [6, 8, 10][Math.floor(r() * 3)] }), () => ({ id: 'medal', n: 1 }),
];
const WEEKLY_POOL = [() => ({ id: 'save', n: 100 }), () => ({ id: 'stars', n: 12 }), () => ({ id: 'medal', n: 3 }), () => ({ id: 'daily', n: 3 }), () => ({ id: 'tow', n: 40 })];
function pick(pool, n, r) { const idx = pool.map((_, i) => i); const out = []; while (out.length < n) out.push(pool[idx.splice(Math.floor(r() * idx.length), 1)[0]](r)); return out.map(m => ({ ...m, p: 0, done: false })); }
export const makeDailyMissions = key => pick(DAILY_POOL, 3, makeRng(hash('missions:' + key)));
export const makeWeeklyObjectives = key => pick(WEEKLY_POOL, 2, makeRng(hash('semaine:' + key)));

export function missionLabel(m) {
  const n = m.n;
  return { save: `Sauver ${n} personnes`, stars: `Gagner ${n} étoiles`, clean: 'Réussir une mission sans collision', animal: 'Sauver un animal',
    daily: n > 1 ? `Terminer ${n} parcours du jour` : 'Terminer le parcours du jour', level: `Réussir « ${m.level ? LEVELS[m.level].name : ''} »`,
    tow: `Remorquer ${n} personnes`, medal: n > 1 ? `Obtenir ${n} nouvelles médailles` : 'Obtenir une nouvelle médaille' }[m.id];
}

export function defaultChallenges() {
  return { medals: Object.fromEntries(LEVEL_ORDER.map(id => [id, []])), secondary: Object.fromEntries(LEVEL_ORDER.map(id => [id, [false, false, false]])),
           modeMedals: {}, modeStats: {}, missions: { day: '', daily: [], week: '', weekly: [] }, daily: { key: '', best: 0, stars: 0, done: false }, history: [], records: {}, seen: [] };
}

// Renouvelle missions et objectifs quand le jour ou la semaine change. Rien n'est retiré au joueur.
export function refreshChallenges(save, now = new Date()) {
  const c = save.challenges, dk = dateKey(now), wk = weekKey(now);
  if (c.missions.day !== dk) { c.missions.day = dk; c.missions.daily = makeDailyMissions(dk); }
  if (c.missions.week !== wk) { c.missions.week = wk; c.missions.weekly = makeWeeklyObjectives(wk); }
  if (c.daily.key !== dk) c.daily = { key: dk, best: 0, stars: 0, done: false };
  return c;
}

// Enregistre une partie terminée : médailles, objectifs, missions, parcours du jour, carnet,
// historique. Renvoie les lignes de récompense à ajouter à celles de la partie.
export function recordRun(save, { mode, levelId, boat, sim, r, now = new Date() }) {
  const c = refreshChallenges(save, now), lines = [], ev = evaluateRun(sim, r, levelId), fresh = [];
  const finished = sim.state === 'done';
  const gm = sim.mode || 'arcade', std = sim.rules.d === 1 && sim.rules.m === 0;
  // Statistiques et médailles du mode de jeu
  const ms = c.modeStats[gm] = c.modeStats[gm] || { runs: 0, wins: 0, saved: 0, best: {} };
  ms.runs++; if (r.success) ms.wins++; ms.saved += r.saved; if (r.score > (ms.best[levelId] || 0)) ms.best[levelId] = r.score;
  if (gm === 'endless') ms.sector = Math.max(ms.sector || 0, r.sector); if (gm === 'time' && r.success) ms.timeLeft = Math.max(ms.timeLeft || 0, r.timeLeft);
  for (const [id, name, , test] of MODE_MEDALS[gm] || []) {
    const got = c.modeMedals[gm] = c.modeMedals[gm] || [];
    if (!got.includes(id) && test(r, sim)) { got.push(id); fresh.push(id); lines.push({ label: `Médaille : ${name}`, coins: MEDAL_COINS }); }
  }
  if (gm === 'arcade' && std && c.medals[levelId] && (mode === levelId || mode === 'daily')) {      // médailles de niveau : Arcade, règles normales, parcours officiel
    c.secondary[levelId] = c.secondary[levelId].map((had, i) => { if (!had && ev.secondary[i]) { lines.push({ label: `Objectif : ${SECONDARY[levelId][i][0]}`, coins: SECONDARY_COINS }); return true; } return had; });
    if (c.secondary[levelId].every(Boolean)) ev.medals.push('side');
    for (const m of ev.medals) if (!c.medals[levelId].includes(m)) { c.medals[levelId].push(m); fresh.push(m); lines.push({ label: `Médaille : ${MEDALS[m].name}`, coins: MEDAL_COINS }); }
  }
  if (mode === 'daily' && finished) {
    if (!c.daily.done && r.saved > 0) { c.daily.done = true; lines.push({ label: 'Parcours du jour terminé', coins: DAILY_COURSE_COINS }); }
    c.daily.best = Math.max(c.daily.best, r.score); c.daily.stars = Math.max(c.daily.stars, r.stars);
  }
  const gain = { save: r.saved, stars: r.sunk || gm === 'free' ? 0 : r.stars, clean: r.success && gm !== 'free' && sim.stats.hits === 0 ? 1 : 0, animal: r.dogs, daily: mode === 'daily' && finished && r.saved > 0 ? 1 : 0,
                 tow: sim.stats.towed, medal: fresh.length };
  const advance = (list, coins, word) => { for (const m of list) {
    if (m.done) continue;
    m.p = Math.min(m.n, m.p + (m.id === 'level' ? (r.success && levelId === m.level ? 1 : 0) : gain[m.id] || 0));
    if (m.p >= m.n) { m.done = true; lines.push({ label: `${word} : ${missionLabel(m)}`, coins }); }
  } };
  advance(c.missions.daily, DAILY_COINS, 'Mission du jour'); advance(c.missions.weekly, WEEKLY_COINS, 'Objectif de la semaine');
  for (const k in sim.seen) if (!c.seen.includes(k)) c.seen.push(k);
  const key = mode === 'daily' ? 'daily' : mode === 'random' ? 'random' : mode === 'custom' ? 'custom' : levelId;
  c.records[key] = c.records[key] || {}; const isRecord = r.score > (c.records[key][boat] || 0); if (isRecord) c.records[key][boat] = r.score;
  c.history.unshift({ d: now.toISOString().slice(0, 16), gm, mode: key, level: levelId, boat, score: r.score, saved: r.saved, stars: r.stars, time: Math.round(r.time), sunk: r.sunk });
  c.history.length = Math.min(c.history.length, 30);
  return { lines, newMedals: fresh, secondary: ev.secondary, isBoatRecord: isRecord };
}

export function medalCount(save) { return LEVEL_ORDER.reduce((n, id) => n + save.challenges.medals[id].length, 0); }
