// Mécaniques de niveau : obstacles mobiles, champs de force, pièges à minuterie,
// objets à ramasser, slalom, tremplins, vagues. Fonctions pures.
import { CFG } from '../core/config.js';

const cyc = (T, th) => (T + th.phase) % (th.on + th.off) < th.on;

function hurt(sim, dmg, type, th) {
  const b = sim.boat; dmg /= b.spec.hull; b.hull = Math.max(0, b.hull - dmg);
  sim.events.push({ type, x: th.x, z: th.z, damage: dmg, hit: true });
}
// Fait lâcher prise aux survivants remorqués situés dans un rayon donné.
function knock(sim, x, z, rad) {
  for (let i = sim.chain.length - 1; i >= 0; i--) {
    const s = sim.chain[i];
    if (Math.hypot(s.x - x, s.z - z) > rad) continue;
    s.state = 'water'; s.cd = 2.5; s.vx = s.vz = 0; sim.chain.splice(i, 1);
    sim.events.push({ type: 'lost', id: s.id, x: s.x, z: s.z });
  }
}

export function stepThings(sim, dt) {
  const b = sim.boat, T = sim.time, track = sim.track, ev = sim.events;
  const sway = 1.5 - b.spec.stab;                          // sensibilité aux vagues, remous et rafales (1 pour le pneumatique)
  for (const th of sim.world.things) {
    const dx = b.x - th.x, dz = b.z - th.z, d = Math.hypot(dx, dz);
    // Carnet : une mécanique est « découverte » quand le bateau s'en approche.
    if (!sim.seen[th.type] && (d < 16 || (th.c && Math.hypot(b.x - th.c.x, b.z - th.c.z) < 16) || (th.z0 !== undefined && !th.c && b.z < th.z0 && b.z > th.z1) || (th.xs && Math.abs(b.z - th.z) < 16))) sim.seen[th.type] = 1;
    switch (th.type) {
      case 'gate': {
        const ph = (T + th.phase) % th.cycle;
        th.closed = ph >= th.open; th.warn = !th.closed && ph > th.open - 1.3;
        for (const c of th.dyn) c.x = th.closed ? c.x0 : 1e6;
        break;
      }
      case 'car': {
        const span = th.z0 - th.z1, z = th.z0 - ((T * th.speed + th.phase) % span);
        th.c.z = z; th.c.x = track.cx(z) + th.off + Math.sin(T * 0.7 + th.phase) * 1.2;
        break;
      }
      case 'ship': {
        const span = th.z0 - th.z1, u = (T * th.speed + th.phase) % (2 * span), z = th.z0 - (u < span ? u : 2 * span - u);
        th.cs.forEach((c, k) => { c.z = z + (k - 1.5) * 3.4; c.x = track.cx(c.z) + th.off; }); th.zc = z;
        break;
      }
      case 'key':
        if (!th.taken && d < 3.6) { th.taken = true; if (sim.survivors[th.survivor]) sim.survivors[th.survivor].locked = false; ev.push({ type: 'unlock', id: th.survivor, x: th.x, z: th.z }); }
        break;
      case 'alert':
        if (!th.fired && b.z < th.z) {
          th.fired = true; const s = sim.survivors[th.survivor];
          if (s && s.state === 'water' && !s.urgent) { s.urgent = s.timer = th.time; s.started = true; s.alert = true; ev.push({ type: 'alert', id: s.id, time: th.time }); }
        }
        break;
      case 'shark': {
        const a = T * th.speed + th.phase;
        th.c.x = track.cx(th.z) + Math.sin(a) * th.amp; th.c.z = th.z + Math.sin(a * 2) * 3; th.vx = Math.cos(a);
        break;
      }
      case 'whirl':
        if (d < th.r && d > 0.5 && b.air <= 0 && !b.spec.hover) {   // aspire vers le centre et fait tourner
          const k = (1 - d / th.r) * sway, pull = 9 * k, sw = 7 * k;
          b.vx += (-dx / d * pull - dz / d * sw) * dt; b.vz += (-dz / d * pull + dx / d * sw) * dt;
          b.h += 0.5 * k * dt;
        }
        break;
      case 'geyser': {
        const on = cyc(T, th);
        if (on && !th.active) ev.push({ type: 'geyser', x: th.x, z: th.z, near: d < 60 });
        th.active = on;
        if (on && d < th.r && b.air <= 0) b.vx += th.dir * 30 * (1 - d / th.r * 0.5) * dt;
        break;
      }
      case 'spark':
        th.active = cyc(T, th); if (th.cd > 0) th.cd -= dt;
        if (th.active && d < th.r && th.cd <= 0 && b.air <= 0) { th.cd = 1.2; b.vx *= 0.6; b.vz *= 0.6; hurt(sim, 10, 'shock', th); }
        break;
      case 'bolt': {
        const ph = (T + th.phase) % th.cycle;
        th.warn = ph > th.cycle - 1.8 ? (ph - (th.cycle - 1.8)) / 1.8 : 0;
        if (ph < th.ph) {                                  // l'éclair tombe à la fin du cycle
          th.flash = 0.25;
          const kind = th.crane ? 'crane' : 'bolt';
          if (d < th.r) { hurt(sim, 16, kind, th); if (th.crane) sim.craneHits = (sim.craneHits || 0) + 1; } else ev.push({ type: kind, x: th.x, z: th.z, hit: false, near: d < 70 });
          knock(sim, th.x, th.z, th.r);
        }
        th.ph = ph; if (th.flash > 0) th.flash -= dt;
        break;
      }
      case 'repair': case 'turbo': case 'dinghy': case 'dog': case 'gift':
        if (!th.taken && d < 3.4) {
          th.taken = true;
          if (th.type === 'repair') b.hull = Math.min(100, b.hull + 25);
          else if (th.type === 'turbo') b.boost = 3.2;
          else if (th.type === 'dinghy') sim.seats.push(null, null);
          else if (th.type === 'gift') { sim.gifts++; sim.bonus += 100; }
          else { sim.dogs++; sim.bonus += 150; }
          ev.push({ type: 'item', item: th.type, x: th.x, z: th.z });
        }
        break;
      case 'slalom':
        if (th.state === 0 && b.prevZ > th.z && b.z <= th.z) {
          if (Math.abs(b.x - th.x) < th.half) { th.state = 1; sim.combo++; sim.bonus += 40 * sim.combo; sim.stats.gates++; }
          else { th.state = -1; sim.combo = 0; }
          ev.push({ type: 'slalom', ok: th.state === 1, combo: sim.combo });
        }
        break;
      case 'gust':
        th.inside = b.z < th.z0 && b.z > th.z1;
        if (th.inside && b.air <= 0) b.vx += th.dir * 6.5 * (b.spec.hover ? 2 : sway) * (0.6 + 0.4 * Math.sin(T * 2)) * dt;
        break;
      case 'ramp':
        if (b.air <= 0 && d < 2.9 && b.vf > 11 && Math.abs(Math.atan2(Math.sin(b.h - th.h), Math.cos(b.h - th.h))) < 0.75) {
          b.air = b.airT = 1.15; for (const s of sim.chain) s.air = 1.3;
          sim.stats.jumps++; ev.push({ type: 'jump', x: th.x, z: th.z });
        }
        break;
    }
  }
  if (sim.level.waves) {                                   // vagues géantes qui remontent le chenal
    sim.waveT -= dt;
    if (sim.waveT <= 0 && b.z < -60 && b.z > -track.L + 70) { sim.waves.push({ z: b.z - 115, hit: false }); sim.waveT = 8.5; }
    for (let i = sim.waves.length - 1; i >= 0; i--) {
      const w = sim.waves[i]; w.z += 12 * dt;
      if (!w.hit && w.z >= b.z - 1) {
        w.hit = true;
        if (b.air <= 0) {                                  // prise de face et à bonne vitesse, la vague se franchit
          const align = Math.max(0, Math.cos(b.h)) * Math.min(1, Math.max(0, b.vf) / 14), push = 11 * (1 - 0.75 * align) * sway;
          b.vz += push; b.lift = 1; for (const s of sim.chain) s.vz += 5;
          sim.seen.wave = 1; if (push < 5) sim.stats.waves++;
          ev.push({ type: 'wave', clean: push < 5, x: b.x, z: b.z });
        }
      }
      if (w.z > b.z + 70) sim.waves.splice(i, 1);
    }
  }
}

// Zones momentanément dangereuses, pour le pilote automatique des tests.
export function hazardCircles(sim) {
  const out = [];
  for (const th of sim.world.things) {
    if (th.type === 'spark' && (th.active || (sim.time + th.phase) % (th.on + th.off) > th.on + th.off - 0.8)) out.push(th);
    else if (th.type === 'bolt' && th.warn > 0.2) out.push(th);
    else if (th.type === 'whirl') out.push({ x: th.x, z: th.z, r: th.r * 0.45 });
  }
  return out;
}
