// Simulation complète d'une partie, sans aucune dépendance au rendu ni au DOM.
// main.js l'anime ; tests/ la pilote directement.
import { CFG } from './config.js';
import { makeTrack } from '../world/track.js';
import { generateWorld } from '../world/worldgen.js';
import { makeBoat, stepBoat } from '../boat/boatSim.js';
import { collideBoat } from '../physics/collide.js';
import { stepTow } from '../towing/towSim.js';
import { makeSurvivors, stepPickup, stepZones } from '../rescue/rescueSim.js';

export function createSim(seed = CFG.CLASSIC_SEED) {
  const track = makeTrack(seed), world = generateWorld(track, seed);
  return {
    seed, track, world, time: 0, state: 'play', finishT: 0, saved: 0, events: [],
    boat: makeBoat(track), survivors: makeSurvivors(world), chain: [], seats: new Array(CFG.SEATS).fill(null),
  };
}

const IDLE = { thr: 0, steer: 0 };

// États : 'play' -> 'finishing' (débarquement final) -> 'done', ou 'sunk'.
export function stepSim(sim, input, dt) {
  sim.events.length = 0;
  if (sim.state === 'done' || sim.state === 'sunk') return;
  const b = sim.boat, finishing = sim.state === 'finishing';
  if (!finishing) sim.time += dt;

  stepBoat(b, finishing ? IDLE : input, sim.track, dt);
  if (finishing) { b.vx *= 1 - Math.min(1, 2 * dt); b.vz *= 1 - Math.min(1, 2 * dt); }
  collideBoat(b, sim.track, sim.world.circles, sim.events);
  if (b.hull <= 0) { sim.state = 'sunk'; sim.events.push({ type: 'sunk' }); return; }

  stepPickup(sim, dt);
  const fx = -Math.sin(b.h), fz = -Math.cos(b.h);
  stepTow(sim.chain, { x: b.x - fx * 3.1, z: b.z - fz * 3.1 }, sim.track, sim.world.circles, dt, sim.events);
  stepZones(sim);

  if (sim.state === 'finishing') {
    sim.finishT -= dt;
    if (sim.finishT <= 0) { sim.state = 'done'; sim.events.push({ type: 'done' }); }
  }
}

export function counts(sim) {
  let aboard = 0, water = 0;
  for (const s of sim.survivors) { if (s.state === 'aboard') aboard++; else if (s.state === 'water') water++; }
  return { aboard, towed: sim.chain.length, water, saved: sim.saved };
}
