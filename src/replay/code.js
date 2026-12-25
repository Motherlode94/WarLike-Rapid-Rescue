// Codes de parcours : un texte court qui décrit un parcours (niveau, graine, difficulté,
// modificateurs, version des règles, bateau imposé éventuel). Fonctions pures, sans serveur.
import { SIM_VERSION, RULES_SUPPORTED } from '../core/config.js';
import { LEVEL_ORDER } from '../world/levels.js';
import { MODE_ORDER } from '../missions/modes.js';
import { BOAT_ORDER } from '../boat/boats.js';

export const DIFFICULTIES = ['Facile', 'Normale', 'Difficile'];
export const MODIFIERS = [[1, 'Courant fort'], [2, 'Coque fragile'], [4, 'Brume épaisse']];
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const check = p => { const h = fnv('rapid-rescue-code:' + p); return ALPHA[h & 31] + ALPHA[(h >>> 5) & 31]; };

// Deux formes de code. « RR- » (v0.6) ne contient pas de mode : c'est toujours l'Arcade, et
// c'est encore la forme émise pour l'Arcade, de sorte que les anciens codes restent valables
// et que les nouveaux codes Arcade restent lisibles par la v0.6. « R2- » ajoute le mode.
export function encodeCourse(c) {
  const boat = c.boat ? BOAT_ORDER.indexOf(c.boat) + 1 : 0, mode = MODE_ORDER.indexOf(c.rules.mode || 'arcade'), v2 = mode > 0, lv = LEVEL_ORDER.indexOf(c.level);
  if (lv >= 4) {                                           // « R3- » (v0.9) : seize niveaux possibles ; n'est émis que pour les niveaux que les formes précédentes ne savent pas coder
    let n = (((((SIM_VERSION * 8 + mode) * 16 + lv) * 3 + c.rules.d) * 8 + c.rules.m) * 7 + boat) * 100000 + c.seed, p = '';
    do { p = ALPHA[n % 32] + p; n = Math.floor(n / 32); } while (n > 0);
    p = p.padStart(8, '0'); return `R3-${p}-${check(p)}`;
  }
  let n = ((((((v2 ? SIM_VERSION * 8 + mode : SIM_VERSION) * 4 + LEVEL_ORDER.indexOf(c.level)) * 3 + c.rules.d) * 8 + c.rules.m) * 7 + boat)) * 100000 + c.seed, p = '';
  do { p = ALPHA[n % 32] + p; n = Math.floor(n / 32); } while (n > 0);
  p = p.padStart(v2 ? 8 : 7, '0');
  return `${v2 ? 'R2' : 'RR'}-${p}-${check(p)}`;
}

// Renvoie { ok: true, course } ou { ok: false, reason }. Toute donnée hors limites est refusée.
export function decodeCourse(text) {
  const bad = reason => ({ ok: false, reason });
  if (typeof text !== 'string') return bad('Code vide.');
  const m = /^(RR|R2|R3)-?([0-9A-Z]{7,9})-?([0-9A-Z]{2})$/.exec(text.trim().toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/\s+/g, ''));
  if (!m) return bad('Ce texte ne ressemble pas à un code de parcours (forme attendue : RR-XXXXXXX-XX).');
  const [, kind, p, chk] = m;
  if (check(p) !== chk) return bad('Code erroné : vérifiez la saisie.');
  let n = 0; for (const ch of p) n = n * 32 + ALPHA.indexOf(ch);
  const seed = n % 100000; n = Math.floor(n / 100000);
  const boat = n % 7; n = Math.floor(n / 7); const mods = n % 8; n = Math.floor(n / 8); const d = n % 3; n = Math.floor(n / 3); const lvN = kind === 'R3' ? 16 : 4, level = n % lvN; n = Math.floor(n / lvN);
  let mode = 0, rules = n; if (kind !== 'RR') { mode = n % 8; rules = Math.floor(n / 8); if (mode >= MODE_ORDER.length) return bad('Mode de jeu inconnu.'); }
  if (kind === 'RR' && check(p) === chk && p.length !== 7) return bad('Code erroné : vérifiez la saisie.');
  if (!RULES_SUPPORTED.includes(rules)) return bad(`Ce code a été créé avec les règles n° ${rules} ; cette version du jeu utilise les règles n° ${SIM_VERSION}.`);
  if (level >= LEVEL_ORDER.length || (kind === 'R3' && level < 4)) return bad('Niveau inconnu.');
  return { ok: true, course: { mode: 'custom', level: LEVEL_ORDER[level], seed, rules: { d, m: mods, mode: MODE_ORDER[mode] }, boat: boat ? BOAT_ORDER[boat - 1] : null } };
}
