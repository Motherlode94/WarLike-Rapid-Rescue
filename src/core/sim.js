// Simulation complète d'une partie, sans aucune dépendance au rendu ni au DOM.
// main.js l'anime ; tests/ la pilote directement.
import { CFG, SIM_VERSION, RULES_SUPPORTED } from './config.js';
import { makeTrack } from '../world/track.js';
import { generateWorld } from '../world/worldgen.js';
import { makeBoat, stepBoat } from '../boat/boatSim.js';
import { collideBoat } from '../physics/collide.js';
import { stepTow } from '../towing/towSim.js';
import { makeSurvivors, stepPickup, stepZones } from '../rescue/rescueSim.js';
import { LEVELS } from '../world/levels.js';
import { boatStats } from '../boat/boats.js';
import { stepThings } from '../world/thingsSim.js';
import { setupMode, stepMode, MODES } from '../missions/modes.js';

// Règles d'un parcours : difficulté (0 facile, 1 normale, 2 difficile) et modificateurs
// (1 courant fort, 2 coque fragile, 4 brume épaisse, cette dernière purement visuelle).
const DAMAGE = [0.7, 1, 1.4], CURRENT = [0.85, 1, 1.2];

export function createSim(seed = CFG.CLASSIC_SEED, levelId = 'canyon', loadout = null, rules = null) {
  const level = LEVELS[levelId] || LEVELS.canyon, spec = boatStats(loadout && loadout.boat, loadout && loadout.upgrades);
  rules = { d: 1, m: 0, mode: 'arcade', ...rules }; if (!MODES[rules.mode]) rules.mode = 'arcade';
  const rv = RULES_SUPPORTED.includes(rules.rv) ? rules.rv : SIM_VERSION; delete rules.rv;      // version des règles : celle du replay rejoué, sinon la version courante
  spec.hull /= DAMAGE[rules.d] * (rules.m & 2 ? 2 : 1);
  const track = makeTrack(seed, level.track || null), world = generateWorld(track, seed, level);
  const curMul = CURRENT[rules.d] * (rules.m & 1 ? 1.5 : 1);
  if (curMul !== 1) { const base = track.current; track.current = z => base(z) * curMul; }
  const sim = { rv,
    seed, level, spec, rules, mode: rules.mode, baseHull: spec.hull, step: 0, loadout: { boat: spec.id, upgrades: { ...(loadout && loadout.upgrades) } }, track, world, fullCd: 0, stats: { hits: 0, bumps: 0, lost: 0, towed: 0, gates: 0, waves: 0, jumps: 0, shocks: 0 }, seen: {}, time: 0, state: 'play', finishT: 0, saved: 0, events: [],
    colliders: world.circles.concat(world.dyn), bonus: 0, combo: 0, dogs: 0, gifts: 0, waves: [], waveT: 6,
    boat: makeBoat(track, spec), survivors: makeSurvivors(world), chain: [], seats: new Array(spec.seats).fill(null),
  };
  setupMode(sim);
  return sim;
}

const IDLE = { thr: 0, steer: 0 };

// États : 'play' -> 'finishing' (débarquement final) -> 'done', ou 'sunk'.
export function stepSim(sim, input, dt) {
  sim.events.length = 0;
  if (sim.state === 'done' || sim.state === 'sunk' || sim.state === 'failed') return;
  const b = sim.boat, finishing = sim.state === 'finishing';
  sim.step++;
  if (!finishing) sim.time += dt;

  stepBoat(b, finishing ? IDLE : input, sim.track, dt);
  if (finishing) { b.vx *= 1 - Math.min(1, 2 * dt); b.vz *= 1 - Math.min(1, 2 * dt); }
  if (!finishing) stepThings(sim, dt);
  collideBoat(b, sim.track, sim.colliders, sim.events);
  if (b.hull <= 0) { sim.state = 'sunk'; sim.events.push({ type: 'sunk' }); return; }

  stepPickup(sim, dt);
  const fx = -Math.sin(b.h), fz = -Math.cos(b.h);
  stepTow(sim.chain, { x: b.x - fx * sim.spec.stern, z: b.z - fz * sim.spec.stern }, sim.track, sim.colliders, dt, sim.events);
  if (sim.mode !== 'arcade' && sim.state === 'play') stepMode(sim, dt);          // règles propres au mode (jamais en Arcade)
  if (sim.state === 'play' || sim.state === 'finishing') stepZones(sim);
  for (const e of sim.events) { if (e.type === 'hit') sim.stats.hits++; else if (e.type === 'bump') sim.stats.bumps++; else if (e.type === 'lost') sim.stats.lost++; else if (e.type === 'shock' || (e.type === 'bolt' && e.hit)) { sim.stats.hits++; if (e.type === 'shock') sim.stats.shocks++; } }

  if (sim.state === 'finishing') {
    sim.finishT -= dt;
    if (sim.finishT <= 0) { sim.state = 'done'; sim.events.push({ type: 'done' }); }
  }
}

export function counts(sim) {
  let aboard = 0, water = 0; const seats = sim.seats.length;
  for (const s of sim.survivors) { if (s.state === 'aboard') aboard++; else if (s.state === 'water') water++; }
  return { aboard, towed: sim.chain.length, water, saved: sim.saved, seats };
}
