// Codes de parcours : un texte court qui décrit un parcours (niveau, graine, difficulté,
// modificateurs, version des règles, bateau imposé éventuel). Fonctions pures, sans serveur.
import { SIM_VERSION } from '../core/config.js';
import { LEVEL_ORDER } from '../world/levels.js';
import { BOAT_ORDER } from '../boat/boats.js';

export const DIFFICULTIES = ['Facile', 'Normale', 'Difficile'];
export const MODIFIERS = [[1, 'Courant fort'], [2, 'Coque fragile'], [4, 'Brume épaisse']];
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const check = p => { const h = fnv('rapid-rescue-code:' + p); return ALPHA[h & 31] + ALPHA[(h >>> 5) & 31]; };

export function encodeCourse(c) {
  const boat = c.boat ? BOAT_ORDER.indexOf(c.boat) + 1 : 0;
  let n = ((((SIM_VERSION * 4 + LEVEL_ORDER.indexOf(c.level)) * 3 + c.rules.d) * 8 + c.rules.m) * 7 + boat) * 100000 + c.seed, p = '';
  do { p = ALPHA[n % 32] + p; n = Math.floor(n / 32); } while (n > 0);
  p = p.padStart(7, '0');
  return `RR-${p}-${check(p)}`;
}

// Renvoie { ok: true, course } ou { ok: false, reason }. Toute donnée hors limites est refusée.
export function decodeCourse(text) {
  const bad = reason => ({ ok: false, reason });
  if (typeof text !== 'string') return bad('Code vide.');
  const m = /^RR-?([0-9A-Z]{7,9})-?([0-9A-Z]{2})$/.exec(text.trim().toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/\s+/g, ''));
  if (!m) return bad('Ce texte ne ressemble pas à un code de parcours (forme attendue : RR-XXXXXXX-XX).');
  const [, p, chk] = m;
  if (check(p) !== chk) return bad('Code erroné : vérifiez la saisie.');
  let n = 0; for (const ch of p) n = n * 32 + ALPHA.indexOf(ch);
  const seed = n % 100000; n = Math.floor(n / 100000);
  const boat = n % 7; n = Math.floor(n / 7); const mods = n % 8; n = Math.floor(n / 8); const d = n % 3; n = Math.floor(n / 3); const level = n % 4, rules = Math.floor(n / 4);
  if (rules !== SIM_VERSION) return bad(`Ce code a été créé avec les règles n° ${rules} ; cette version du jeu utilise les règles n° ${SIM_VERSION}.`);
  if (level >= LEVEL_ORDER.length) return bad('Niveau inconnu.');
  return { ok: true, course: { mode: 'custom', level: LEVEL_ORDER[level], seed, rules: { d, m: mods }, boat: boat ? BOAT_ORDER[boat - 1] : null } };
}
