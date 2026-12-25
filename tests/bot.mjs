// Pilote automatique utilisé par les tests de certification : il vise les naufragés
// et les zones sûres en évitant parois et obstacles par lancer de rayons.
import { hazardCircles } from '../src/world/thingsSim.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function botInput(sim, mem) {
  const b = sim.boat, t = sim.track;
  let tz = b.z - 16, tx = t.cx(tz);
  let target = null;
  for (const s of sim.survivors) {
    if (s.state !== 'water' || s.cd > 0) continue;
    if (sim.rv >= 2) { if (s.hold && s.state === 'water' && Math.hypot(s.x - b.x, s.z - b.z) < 9.2 && b.vf > 7.5 && !(mem.stuck > 0)) return { thr: -1, steer: 0 }; }   // règles n° 2 : il suffit de ralentir dans la zone
    else if (s.hold && Math.hypot(s.x - b.x, s.z - b.z) < 6.3 && !(mem.stuck > 0)) return { thr: b.vf > 1.5 ? -1 : b.vf < -1.5 ? 1 : 0, steer: 0 };   // à l'arrêt près du toit
    if (s.z < b.z - 3 && s.z > b.z - 50 && (!target || s.z > target.z)) target = s;
  }
  if (target) { tx = target.hold ? target.x + Math.sign(t.cx(target.z) - target.x) * 4.6 : target.x; tz = target.z; }
  const blockers = sim.colliders.filter(o => !o.low).concat(hazardCircles(sim));
  for (const zn of sim.world.zones) if (zn.z < b.z + 4 && zn.z > b.z - 45 && !target) { tx = zn.x; tz = zn.z; }

  // Tremplins : viser la rampe à pleine vitesse ; si le saut est manqué, viser le passage latéral.
  let rush = false;
  for (const th of sim.world.things) {
    if (th.type !== 'ramp' || b.spec.hover) continue;
    if (b.z > th.z + 1 && b.z < th.z + 55) { tx = th.x; tz = th.z - 2; rush = Math.abs(b.x - th.x) < 4; }
    else if (b.z <= th.z + 1 && b.z > th.reefZ - 3 && b.air <= 0) { tx = th.gapX; tz = th.reefZ - 4; }
  }
  const want = Math.atan2(-(tx - b.x), -(tz - b.z));
  let best = want, bestK = 0, bestCost = Infinity;
  for (let k = -9; k <= 9; k++) {
    const h = want + k * 0.13, fx = -Math.sin(h), fz = -Math.cos(h);
    let cost = Math.abs(k) + Math.abs(k - (mem.k || 0)) * 0.6;
    for (let d = 2; d <= 24; d += 1.5) {
      const x = b.x + fx * d, z = b.z + fz * d;
      if (Math.abs(x - t.cx(z)) > t.hw(z) - 2.6) { cost += 120 / d; break; }
      let blocked = false;
      for (const o of blockers) if (Math.hypot(o.x - x, o.z - z) < o.r + 2.7) { blocked = true; break; }
      if (blocked) { cost += 400 / d; break; }
    }
    if (cost < bestCost) { bestCost = cost; best = h; bestK = k; }
  }
  mem.k = bestK;
  // Dégagement si le bateau reste bloqué : recul bref, puis retour vers l'axe de la rivière.
  mem.t = (mem.t || 0) + 1;
  if (mem.t % 40 === 0) {
    if (!(mem.stuck > 0) && !(mem.cool > 0) && Math.hypot(b.x - (mem.x || 0), b.z - (mem.z || 0)) < 1.2) { mem.stuck = 150; mem.cool = 240; }
    mem.x = b.x; mem.z = b.z;
  }
  if (mem.cool > 0) mem.cool--;
  if (mem.stuck > 0) {
    mem.stuck--;
    const zc = b.z - 10, hc = Math.atan2(-(t.cx(zc) - b.x), 10), d = wrap(hc - b.h);
    if (mem.stuck > 110) return { thr: -1, steer: -Math.sign(d) };
    return { thr: 0.6, steer: Math.max(-1, Math.min(1, d * 3)) };
  }
  // Anticipation de la dérive : si la trajectoire réelle (vitesse + courant) mène à un obstacle, freiner.
  let danger = false;
  { const cur = b.spec.hover ? 0 : t.current(b.z), vx = b.vx - t.dcx(b.z) * cur, vz = b.vz - cur, sp = Math.hypot(vx, vz);
    if (sp > 6) for (let k = 0.25; k <= 1.1 && !danger; k += 0.17) {
      const x = b.x + vx * k, z = b.z + vz * k;
      if (Math.abs(x - t.cx(z)) > t.hw(z) - 1.9) danger = true;
      for (const o of blockers) if (Math.hypot(o.x - x, o.z - z) < o.r + b.spec.radius + 0.5) { danger = true; break; }
    } }
  const dh = wrap(best - b.h);
  // Pilote prudent : vitesse de croisière limitée, davantage encore pour les bateaux qui glissent.
  const cruise = rush ? 99 : (mem.cruise || Math.min(16, b.spec.top * 0.62) * Math.max(0.6, Math.min(1, 0.55 + b.spec.grip / 5)));      // pilote prudent : vitesse de croisière limitée
  const thr = danger && !rush ? -1 : bestCost > 40 ? -0.6 : bestCost > 14 || Math.abs(dh) > 0.7 ? 0.25 : b.vf > cruise ? 0.1 : 1;
  return { thr, steer: Math.max(-1, Math.min(1, dh * 3)) };
}

export function runBot(sim, stepSim, maxTime = 420, dt = 1 / 60) {
  const mem = {}, log = { hits: 0, lost: 0, pickups: 0 };
  let guard = 0;
  while (sim.state !== 'done' && sim.state !== 'sunk' && sim.time < maxTime && guard++ < 1e6) {
    stepSim(sim, botInput(sim, mem), dt);
    for (const e of sim.events) { if (e.type === 'hit') log.hits++; if (e.type === 'lost') log.lost++; if (e.type === 'pickup') log.pickups++; }
  }
  return log;
}
