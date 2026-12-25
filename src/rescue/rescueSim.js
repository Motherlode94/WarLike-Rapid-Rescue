// Naufragés : récupération à bord ou sur une bouée, débarquement dans les zones sûres.
import { CFG } from '../core/config.js';
import { onZone } from '../missions/modes.js';

export function makeSurvivors(world) {
  return world.survivors.map((s, i) => ({
    id: i, x: s.x, z: s.z, ox: s.x, oz: s.z, vx: 0, vz: 0, look: s.look, phase: s.phase,
    state: 'water', cd: 0, anim: 1, seat: -1, fromX: s.x, fromZ: s.z, zone: null, slot: -1,
    hold: !!s.hold, prog: 0, drift: !!s.drift, off: s.off || 0, urgent: s.urgent || 0, timer: s.urgent || 0, air: 0,
    raft: s.raft || 0, hidden: !!s.hidden, locked: !!s.locked, keyed: !!s.locked,
  }));
}

export const HOLD_R = 9.5, HOLD_SPEED = 10;             // sauvetage sur un bâtiment, règles n° 2
export function stepPickup(sim, dt) {
  const b = sim.boat; if (sim.fullCd > 0) sim.fullCd -= dt;
  for (const s of sim.survivors) {
    if (s.anim < 1) s.anim = Math.min(1, s.anim + dt / 0.55);
    if (s.state !== 'water') continue;
    const dist = Math.hypot(s.x - b.x, s.z - b.z);
    if (dist < 16) { if (s.drift) sim.seen.drift = 1; if (s.urgent) sim.seen.urgent = 1; }
    if (s.drift && s.z > -sim.track.L + 40) {              // radeau emporté par le courant
      s.z -= sim.track.current(s.z) * 0.7 * dt; s.x = sim.track.cx(s.z) + s.off;
    }
    if (s.urgent) {                                        // appel de détresse : le compte à rebours démarre à l'approche
      if (!s.started && dist < 80) { s.started = true; sim.events.push({ type: 'sos', id: s.id, time: s.urgent }); }
      if (s.started) { s.timer -= dt; if (s.timer <= 0) { s.state = 'gone'; sim.events.push({ type: 'gone', id: s.id }); continue; } }
    }
    if (s.hidden && dist < 30) { s.hidden = false; sim.found = (sim.found || 0) + 1; sim.events.push({ type: 'found', id: s.id }); }   // recherche : repéré à l'approche
    if (s.locked) continue;                                // sauvetage en deux étapes : la bouée de commande n'a pas été actionnée
    if (s.cd > 0) { s.cd -= dt; continue; }
    if (s.hold) {                                          // sur un toit : il faut s'arrêter à proximité
      if (sim.rv >= 2) {                                   // règles n° 2 : zone large, il suffit de ralentir ; la progression ne se perd qu'en s'éloignant
        if (dist < HOLD_R && Math.abs(b.vf) < HOLD_SPEED) s.prog += dt / 0.7; else if (dist > HOLD_R + 3) s.prog = Math.max(0, s.prog - dt * 0.5);
      } else if (dist < 6.6 && Math.abs(b.vf) < 5) s.prog += dt / 1.1; else s.prog = Math.max(0, s.prog - dt * 0.8);
      if (s.prog < 1) continue;
    } else if (dist > CFG.PICKUP_R) continue;
    const seat = s.raft ? -1 : sim.seats.indexOf(null);    // les passagers d'un canot restent dans leur canot : toujours en remorque
    if (seat < 0 && sim.chain.length >= b.spec.tow) {       // plus de place à bord ni de bouée disponible
      if (!(sim.fullCd > 0)) { sim.fullCd = 4; sim.events.push({ type: 'full' }); }
      continue;
    }
    s.fromX = s.x; s.fromZ = s.z;
    if (s.alert) { s.alert = false; sim.bonus += 150; sim.alerts = (sim.alerts || 0) + 1; }      // objectif dynamique tenu
    if (seat >= 0) {
      s.state = 'aboard'; s.seat = seat; s.anim = 0; sim.seats[seat] = s;
      sim.events.push({ type: 'pickup', id: s.id, towed: false });
    } else {
      s.state = 'towed'; s.vx = b.vx * 0.5; s.vz = b.vz * 0.5; sim.chain.push(s); sim.stats.towed++;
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
    const handled = sim.mode !== 'arcade' && sim.state === 'play' && onZone(sim, zone);      // le mode peut changer l'effet d'une zone
    if (handled) break;
    if (zone.final && sim.state === 'play') { sim.state = 'finishing'; sim.finishT = 1.8; }
  }
}
