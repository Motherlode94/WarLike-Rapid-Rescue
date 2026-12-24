// Régénère les parcours de référence (src/replay/reference.js) : une partie complète du
// pilote automatique par niveau, avec le pneumatique d'origine. À relancer chaque fois que
// SIM_VERSION change (un test échoue sinon). Usage : node tools/gen-reference.mjs
import { writeFileSync } from 'node:fs';
import { stepSim } from '../src/core/sim.js';
import { SIM_DT } from '../src/core/clock.js';
import { LEVELS, LEVEL_ORDER } from '../src/world/levels.js';
import { Recorder, quantize, fromQ, makeReplay, simFromHeader, DEFAULT_RULES } from '../src/replay/record.js';
import { botInput } from '../tests/bot.mjs';

export function recordBotRun(course, boat = 'zodiac', upgrades = {}, maxSteps = 60 * 60 * 8) {
  const sim = simFromHeader({ course, boat, upgrades }), rec = new Recorder(), mem = {};
  while (sim.state !== 'done' && sim.state !== 'sunk' && sim.state !== 'failed' && sim.step < maxSteps) {
    const i = botInput(sim, mem), t = quantize(i.thr), s = quantize(i.steer);
    rec.push(t, s); stepSim(sim, { thr: fromQ(t), steer: fromQ(s) }, SIM_DT);
  }
  return { sim, rec, replay: makeReplay(sim, rec, course, new Date('2026-12-24T12:00:00Z')) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = {};
  for (const id of LEVEL_ORDER) {
    const { replay } = recordBotRun({ mode: id, level: id, seed: LEVELS[id].seed, rules: { ...DEFAULT_RULES }, boat: null });
    out[id] = replay; console.log(`${id} : ${replay.steps} pas, ${replay.result.saved} sauvés, ${replay.result.score} points, ${replay.inputs.length} caractères`);
  }
  writeFileSync(new URL('../src/replay/reference.js', import.meta.url),
    `// Parcours de référence, générés par tools/gen-reference.mjs (pilote automatique, pneumatique d'origine).\n// Servent de fantôme « référence » et de banc de mesure de la simulation. Ne pas modifier à la main.\nexport const REFERENCE = ${JSON.stringify(out, null, 1)};\n`);
}
