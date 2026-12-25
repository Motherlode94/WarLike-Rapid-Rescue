// Équilibrage — relevé au pilote automatique : chaque niveau avec chaque bateau en Arcade, et chaque mode avec le pneumatique.
// Ce n'est pas un essai par des joueurs : le pilote est prudent, ne cherche pas les bonus et se trompe parfois de cible.
// Usage : node tools/balance.mjs   (écrit docs/balance.json)
import { writeFileSync } from 'node:fs';
import { recordBotRun } from './gen-reference.mjs';
import { computeResult } from '../src/missions/mission.js';
import { computeRewards } from '../src/progress/economy.js';
import { LEVELS, LEVEL_ORDER } from '../src/world/levels.js';
import { BOAT_ORDER } from '../src/boat/boats.js';
import { MODE_ORDER } from '../src/missions/modes.js';
const arcade = [], modes = [];
const run = (lv, boat, mode) => { const { sim } = recordBotRun({ mode: mode === 'arcade' ? lv : 'custom', level: lv, seed: LEVELS[lv].seed, rules: { d: 1, m: 0, mode }, boat: null }, boat), r = computeResult(sim);
  return { level: lv, boat, mode, state: sim.state, success: !!r.success, saved: r.saved, total: r.total, stars: r.stars, hull: r.hull, time: Math.round(sim.time), hits: sim.stats.hits, score: r.score, coins: computeRewards(r, sim).coins }; };
for (const lv of LEVEL_ORDER) { for (const boat of BOAT_ORDER) arcade.push(run(lv, boat, 'arcade')); for (const mode of MODE_ORDER) if (mode !== 'arcade' && mode !== 'free') modes.push(run(lv, 'zodiac', mode)); }
const avg = (a, f) => Math.round(a.reduce((s, x) => s + f(x), 0) / a.length * 10) / 10;
const levels = LEVEL_ORDER.map(lv => { const a = arcade.filter(r => r.level === lv); return { level: lv, saved: avg(a, r => r.saved), success: a.filter(r => r.success).length + '/6', hits: avg(a, r => r.hits), hull: avg(a, r => r.hull), time: avg(a, r => r.time), coins: avg(a, r => r.coins), modes: Object.fromEntries(modes.filter(m => m.level === lv).map(m => [m.mode, m.mode === 'endless' ? `${m.saved} sauvés` : m.success ? 'réussi' : 'échec'])) }; });
writeFileSync(new URL('../docs/balance.json', import.meta.url), JSON.stringify({ note: 'pilote automatique, graine de référence de chaque niveau, bateaux sans amélioration', levels, arcade, modes }, null, 1));
for (const l of levels) console.log(l.level.padEnd(7), 'sauvés', l.saved, 'réussite', l.success, 'chocs', l.hits, 'coque', l.hull, 'durée', l.time, 'pièces', l.coins, JSON.stringify(l.modes));
