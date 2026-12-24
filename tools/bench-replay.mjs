// RR.21 — Mesure locale du coût du rejeu autoritaire (aucun serveur, aucun déploiement).
// Mesure du temps PROCESSEUR (process.cpuUsage), pas d'un temps de réponse.
// Usage : node tools/bench-replay.mjs            tableau complet (écrit docs/replay-cost.json)
//         node tools/bench-replay.mjs --cold N   un seul rejeu à froid du scénario N (processus neuf)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/world/levels.js';
import { DEFAULT_RULES, playReplay, validateReplay, stateHash, decodeInputs, simFromHeader } from '../src/replay/record.js';
import { computeResult } from '../src/missions/mission.js';
import { recordBotRun } from './gen-reference.mjs';

const course = (level, extra = {}) => ({ mode: level, level, seed: LEVELS[level].seed, rules: { ...DEFAULT_RULES }, boat: null, ...extra });
export const SCENARIOS = [
  ['Canyon, pneumatique', course('canyon'), 'zodiac', {}],
  ['Ville, pneumatique', course('city'), 'zodiac', {}],
  ['Tempête, pneumatique', course('storm'), 'zodiac', {}],
  ['Ville, sauvetage lourd amélioré (8 places, 16 bouées)', course('city'), 'lourd', { seats: 2, tow: 3 }],
  ['Tempête, aéroglisseur', course('storm'), 'hover', {}],
  ['Tempête difficile, courant fort, bateau rapide', course('storm', { mode: 'custom', seed: 4242, rules: { d: 2, m: 1 } }), 'rapide', {}],
];
const cpuMs = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
// Ce que ferait le serveur : valider la forme, rejouer, comparer l'empreinte et recalculer le score.
function verify(replay) { if (!validateReplay(replay).ok) return false; const sim = playReplay(replay); return stateHash(sim) === replay.hash && computeResult(sim).score === replay.result.score; }

if (process.argv[2] === '--cold') {
  const [, c, boat, up] = SCENARIOS[+process.argv[3]], { replay } = recordBotRun(c, boat, up), text = JSON.stringify(replay);
  // processus neuf pour le rejeu : on relance un enfant qui ne fait QUE lire et vérifier
  process.stdout.write(text);
} else if (process.argv[2] === '--verify-once') {
  let text = ''; process.stdin.setEncoding('utf8'); for await (const ch of process.stdin) text += ch;
  const t0 = cpuMs(), replay = JSON.parse(text), ok = verify(replay), t1 = cpuMs();
  process.stdout.write(JSON.stringify({ ok, coldMs: t1 - t0 }));
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const self = fileURLToPath(import.meta.url), rows = [];
  for (let i = 0; i < SCENARIOS.length; i++) {
    const [name, c, boat, up] = SCENARIOS[i], { replay, sim, rec } = recordBotRun(c, boat, up), text = JSON.stringify(replay);
    const cold = []; for (let k = 0; k < 5; k++) cold.push(JSON.parse(execFileSync(process.execPath, [self, '--verify-once'], { input: text }).toString()).coldMs);
    const warm = []; for (let k = 0; k < 30; k++) { const t0 = cpuMs(); verify(replay); warm.push(cpuMs() - t0); }
    const parse = []; for (let k = 0; k < 200; k++) { const t0 = performance.now(); validateReplay(JSON.parse(text)); parse.push(performance.now() - t0); }
    const setup = []; for (let k = 0; k < 50; k++) { const t0 = performance.now(); simFromHeader(replay); setup.push(performance.now() - t0); }
    const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], peakTow = Math.max(sim.stats.towed, 0);
    rows.push({ scenario: name, level: c.level, boat, steps: replay.steps, seconds: Math.round(replay.steps / 60), commands: rec.runs.length, logBytes: replay.inputs.length, jsonBytes: text.length,
                colliders: sim.colliders.length, things: sim.world.things.length, survivors: sim.survivors.length, towedTotal: peakTow, hits: sim.stats.hits,
                coldMs: +med(cold).toFixed(1), coldMaxMs: +Math.max(...cold).toFixed(1), warmMs: +med(warm).toFixed(2), warmUsPerStep: +(med(warm) / replay.steps * 1000).toFixed(2),
                parseValidateMs: +med(parse).toFixed(3), worldSetupMs: +med(setup).toFixed(3) });
    console.log(`${name} : ${replay.steps} pas, froid ${rows[i].coldMs} ms (max ${rows[i].coldMaxMs}), chaud ${rows[i].warmMs} ms, ${rows[i].warmUsPerStep} µs/pas`);
  }
  // Effet de la durée : même parcours, rejeu tronqué à 25, 50, 75 et 100 % du journal.
  const [, c0] = SCENARIOS[1], full = recordBotRun(c0, 'zodiac', {}).replay, runs = decodeInputs(full.inputs), byLength = [];
  for (const frac of [0.25, 0.5, 0.75, 1]) { const n = Math.floor(full.steps * frac), w = []; for (let k = 0; k < 20; k++) { const t0 = cpuMs(); playReplay(full, null, n); w.push(cpuMs() - t0); } byLength.push({ steps: n, warmMs: +w.sort((a, b) => a - b)[10].toFixed(2) }); }
  const out = { node: process.version, arch: process.arch, cpu: (await import('node:os')).cpus()[0].model, date: new Date().toISOString(), note: 'Temps processeur mesuré avec process.cpuUsage() sous Node. Ce ne sont ni des temps de réponse HTTP, ni des mesures dans un isolat Workers.', rows, byLength, commandsInRuns: runs.length };
  writeFileSync(new URL('../docs/replay-cost.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log('durée :', byLength.map(b => `${b.steps} pas = ${b.warmMs} ms`).join(', '));
}
