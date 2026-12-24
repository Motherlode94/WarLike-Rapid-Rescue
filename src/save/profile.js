// Profil du joueur : structure, migrations et achats. Fonctions pures (aucun accès au
// stockage : voir save.js), ce qui permet de tester sauvegardes et migrations sous Node.
import { BOATS, UPGRADES, NO_UPGRADES, upgradeCost } from '../boat/boats.js';
import { COSMETICS, DEFAULT_COSMETICS } from '../boat/cosmetics.js';
import { gradeFor } from '../progress/economy.js';

export const SAVE_VERSION = 4;

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    settings: { quality: 'auto', controls: 'joystick', camera: 'normal', volume: 0.7 },
    best: { canyon: 0, city: 0, storm: 0, random: 0 }, stars: { canyon: 0, city: 0, storm: 0, random: 0 }, runs: 0,
    profile: {
      coins: 0, xp: 0, boat: 'zodiac', boats: { zodiac: { ...NO_UPGRADES } },
      cosmetics: { ...DEFAULT_COSMETICS }, owned: { paint: ['orange'], hull: ['navy'], sticker: ['none'], gear: ['none'] },
      totals: { saved: 0, animals: 0, coins: 0 },
    },
  };
}

// Accepte n'importe quelle sauvegarde antérieure (v0.1 à v0.3) ou abîmée et renvoie une
// sauvegarde complète au format courant, sans jamais perdre records ni paramètres.
export function migrate(raw) {
  const s = defaultSave();
  if (!raw || typeof raw !== 'object') return s;
  Object.assign(s.settings, raw.settings); Object.assign(s.best, raw.best); Object.assign(s.stars, raw.stars);
  if (s.best.classic) s.best.canyon = Math.max(s.best.canyon, s.best.classic);          // v0.2 : « classic »
  delete s.best.classic;
  s.runs = raw.runs | 0;
  const p = raw.profile;
  if (p && typeof p === 'object') {
    const q = s.profile;
    q.coins = Math.max(0, Math.floor(+p.coins || 0)); q.xp = Math.max(0, Math.floor(+p.xp || 0));
    for (const id in p.boats || {}) if (BOATS[id]) { q.boats[id] = { ...NO_UPGRADES }; for (const k in UPGRADES) q.boats[id][k] = Math.max(0, Math.min(UPGRADES[k].max, (p.boats[id] && p.boats[id][k]) | 0)); }
    q.boat = q.boats[p.boat] ? p.boat : 'zodiac';
    for (const slot in COSMETICS) {
      const owned = new Set(q.owned[slot]); for (const id of (p.owned && p.owned[slot]) || []) if (COSMETICS[slot].items[id]) owned.add(id);
      q.owned[slot] = [...owned];
      const cur = p.cosmetics && p.cosmetics[slot]; if (owned.has(cur)) q.cosmetics[slot] = cur;
    }
    Object.assign(q.totals, p.totals);
  }
  return s;
}

export const loadout = save => ({ boat: save.profile.boat, upgrades: save.profile.boats[save.profile.boat], cosmetics: save.profile.cosmetics });

// Achats : renvoient { ok, reason }. Aucun achat n'est possible sans les pièces ou le grade requis.
export function buyBoat(save, id) {
  const p = save.profile, b = BOATS[id];
  if (!b) return { ok: false, reason: 'inconnu' };
  if (p.boats[id]) return { ok: false, reason: 'déjà possédé' };
  if (gradeFor(p.xp).index < b.grade) return { ok: false, reason: 'grade insuffisant' };
  if (p.coins < b.price) return { ok: false, reason: 'pièces insuffisantes' };
  p.coins -= b.price; p.boats[id] = { ...NO_UPGRADES }; p.boat = id; return { ok: true };
}
export function selectBoat(save, id) { if (!save.profile.boats[id]) return { ok: false, reason: 'non possédé' }; save.profile.boat = id; return { ok: true }; }
export function buyUpgrade(save, id, key) {
  const p = save.profile, up = p.boats[id];
  if (!up || !UPGRADES[key]) return { ok: false, reason: 'non possédé' };
  if (up[key] >= UPGRADES[key].max) return { ok: false, reason: 'niveau maximal' };
  const cost = upgradeCost(id, key, up[key]);
  if (p.coins < cost) return { ok: false, reason: 'pièces insuffisantes' };
  p.coins -= cost; up[key]++; return { ok: true };
}
export function chooseCosmetic(save, slot, id) {
  const p = save.profile, item = COSMETICS[slot] && COSMETICS[slot].items[id];
  if (!item) return { ok: false, reason: 'inconnu' };
  if (!p.owned[slot].includes(id)) {
    if (p.coins < item.price) return { ok: false, reason: 'pièces insuffisantes' };
    p.coins -= item.price; p.owned[slot].push(id);
  }
  p.cosmetics[slot] = id; return { ok: true };
}
export function applyRewards(save, rw, r) {
  const p = save.profile, before = gradeFor(p.xp).index;
  p.coins += rw.coins; p.xp += rw.xp; p.totals.coins += rw.coins; p.totals.saved += r.saved; p.totals.animals += r.dogs;
  const after = gradeFor(p.xp); return { gradeUp: after.index > before ? after.name : null };
}
