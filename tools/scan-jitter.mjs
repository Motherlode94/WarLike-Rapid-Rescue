// RR.FIX — Balayage des à-coups : joue chaque niveau au pilote automatique avec chaque bateau et relève, pas à pas,
// les signes d'un mouvement saccadé : corrections de position répétées, inversions rapides de la dérive latérale,
// sauts de cap. Usage : node tools/scan-jitter.mjs   (écrit docs/jitter-scan.json)
import { writeFileSync } from 'node:fs';
import { createSim, stepSim } from '../src/core/sim.js';
import { botInput } from '../tests/bot.mjs';
import { LEVELS, LEVEL_ORDER } from '../src/world/levels.js';
import { BOAT_ORDER, boatStats } from '../src/boat/boats.js';
import { SIM_DT } from '../src/core/clock.js';
const rows = [], spots = [];
for (const lv of LEVEL_ORDER) for (const boat of BOAT_ORDER) {
  const sim = createSim(LEVELS[lv].seed, lv, { boat, upgrades: {} }), mem = {}, b = sim.boat;
  let fix0 = 0, run = 0, longest = 0, flips = 0, lastSign = 0, sinceFlip = 99, burst = 0, bursts = 0, jumpH = 0, ph = b.h, steps = 0, contact = 0, where = null;
  while (sim.state === 'play' && steps < 60 * 300) {
    stepSim(sim, botInput(sim, mem), SIM_DT); steps++;
    const fixed = (b.fixN || 0) > fix0; fix0 = b.fixN || 0;
    if (fixed) { contact++; run++; if (run > longest) { longest = run; where = Math.round(-b.z); } } else run = 0;
    const sg = Math.abs(b.vl) > 0.6 ? Math.sign(b.vl) : 0;                // dérive latérale franche
    if (sg && lastSign && sg !== lastSign) { if (sinceFlip < 12) { burst++; if (burst === 3) { bursts++; spots.push({ level: lv, boat, z: Math.round(-b.z), t: +sim.time.toFixed(1), contact: fixed }); } } else burst = 1; flips++; sinceFlip = 0; }
    if (sg) lastSign = sg; sinceFlip++;
    let dh = Math.abs(b.h - ph); if (dh > Math.PI) dh = 2 * Math.PI - dh; if (dh > 0.12) jumpH++; ph = b.h;
  }
  rows.push({ level: lv, boat, state: sim.state, steps, contactSteps: contact, longestContact: longest, longestAt: where, lateralFlips: flips, oscillationBursts: bursts, headingJumps: jumpH, hits: sim.stats.hits, bumps: sim.stats.bumps });
}
writeFileSync(new URL('../docs/jitter-scan.json', import.meta.url), JSON.stringify({ note: 'pilote automatique, pas fixe 1/60 s ; contactSteps = pas avec correction de position ; oscillationBursts = au moins trois inversions de dérive latérale à moins de 0,2 s d\'intervalle', rows, spots }, null, 1));
for (const r of rows) if (r.oscillationBursts || r.headingJumps || r.longestContact > 40) console.log(r.level, r.boat, 'contact', r.contactSteps, 'plus long', r.longestContact, '@', r.longestAt, 'salves', r.oscillationBursts, 'sauts de cap', r.headingJumps);
console.log('total', rows.length, 'parties ; salves', rows.reduce((a, r) => a + r.oscillationBursts, 0), '; sauts de cap', rows.reduce((a, r) => a + r.headingJumps, 0), '; pas en contact', rows.reduce((a, r) => a + r.contactSteps, 0), 'sur', rows.reduce((a, r) => a + r.steps, 0));
const by = {}; for (const s of spots) { const k = s.level + ' z~' + Math.round(s.z / 20) * 20; by[k] = (by[k] || 0) + 1; } console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e.join(' ×')).join(' | '));
