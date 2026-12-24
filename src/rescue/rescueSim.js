// Naufragés : récupération à bord ou sur une bouée, débarquement dans les zones sûres.
import { CFG } from '../core/config.js';

export function makeSurvivors(world) {
  return world.survivors.map((s, i) => ({
    id: i, x: s.x, z: s.z, vx: 0, vz: 0, look: s.look, phase: s.phase,
    state: 'water', cd: 0, anim: 1, seat: -1, fromX: s.x, fromZ: s.z, zone: null, slot: -1,
  }));
}

export function stepPickup(sim, dt) {
  const b = sim.boat;
  for (const s of sim.survivors) {
    if (s.anim < 1) s.anim = Math.min(1, s.anim + dt / 0.55);
    if (s.state !== 'water') continue;
    if (s.cd > 0) { s.cd -= dt; continue; }
    if (Math.abs(s.x - b.x) > CFG.PICKUP_R || Math.hypot(s.x - b.x, s.z - b.z) > CFG.PICKUP_R) continue;
    const seat = sim.seats.indexOf(null);
    s.fromX = s.x; s.fromZ = s.z;
    if (seat >= 0) {
      s.state = 'aboard'; s.seat = seat; s.anim = 0; sim.seats[seat] = s;
      sim.events.push({ type: 'pickup', id: s.id, towed: false });
    } else {
      s.state = 'towed'; s.vx = b.vx * 0.5; s.vz = b.vz * 0.5; sim.chain.push(s);
      sim.events.push({ type: 'pickup', id: s.id, towed: true });
    }
  }
}

export function stepZones(sim) {
  const b = sim.boat;
  for (const zone of sim.world.zones) {
    if (Math.hypot(b.x - zone.x, b.z - zone.z) > zone.r) continue;
    let n = 0;
    for (const s of sim.survivors) {
      if (s.state !== 'aboard' && s.state !== 'towed') continue;
      s.fromX = s.state === 'aboard' ? b.x : s.x; s.fromZ = s.state === 'aboard' ? b.z : s.z;
      s.state = 'saved'; s.zone = zone; s.slot = zone.count = (zone.count || 0) + 1; s.slot--; s.anim = 0; s.seat = -1;
      n++; sim.saved++;
    }
    if (n) { sim.seats.fill(null); sim.chain.length = 0; sim.events.push({ type: 'unload', n, zone: zone.id }); }
    if (!zone.final && !zone.repaired && b.hull < 100) {
      zone.repaired = true; b.hull = Math.min(100, b.hull + CFG.REPAIR);
      sim.events.push({ type: 'repair' });
    }
    if (zone.final && sim.state === 'play') { sim.state = 'finishing'; sim.finishT = 1.8; }
  }
}
