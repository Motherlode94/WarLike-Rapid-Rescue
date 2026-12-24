// Collisions du bateau avec les parois et les obstacles circulaires.
// Les chocs de biais font glisser le bateau, les chocs frontaux le renvoient.
import { CFG } from '../core/config.js';

function hit(b, impact, events, scale) {
  if (impact > 4.5 && b.hitCd <= 0) {
    const dmg = (impact - 3.5) * scale / b.spec.hull;
    b.hull = Math.max(0, b.hull - dmg); b.hitCd = 0.5;
    events.push({ type: 'hit', force: impact, damage: dmg, x: b.x, z: b.z });
  } else if (impact > 1.5 && b.hitCd <= 0) {
    b.hitCd = 0.25; events.push({ type: 'bump', force: impact, x: b.x, z: b.z });
  }
}

export function collideBoat(b, track, circles, events) {
  b.pen = 0;                                             // diagnostic : plus forte pénétration corrigée pendant ce pas
  if (b.z > track.zMax) { b.z = track.zMax; if (b.vz > 0) b.vz *= -0.2; }
  if (b.z < track.zMin) { b.z = track.zMin; if (b.vz < 0) b.vz *= -0.2; }

  const c = track.cx(b.z), w = Math.max(1, track.hw(b.z) - 1.6), off = b.x - c;
  if (Math.abs(off) > w) {
    const sgn = Math.sign(off), lat = b.vx * sgn, depth = Math.abs(off) - w;
    b.x = c + sgn * w; b.fixN = (b.fixN || 0) + 1; b.fixSum = (b.fixSum || 0) + depth; if (depth > b.pen) b.pen = depth;
    if (lat > 0) {
      hit(b, lat, events, 1.0);
      b.vx = -lat * 0.25 * sgn;
      const k = 1 - Math.min(0.35, lat * 0.03); b.vx *= k; b.vz *= k;
    }
  }
  for (const o of circles) {
    if (o.low && (b.air > 0 || b.spec.hover)) continue;                    // en plein saut, le bateau passe au-dessus des récifs
    const dx = b.x - o.x, dz = b.z - o.z, min = o.r + b.spec.radius;
    if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
    const dist = Math.hypot(dx, dz);
    if (dist >= min || dist < 1e-4) continue;
    const nx = dx / dist, nz = dz / dist;
    b.x = o.x + nx * min; b.z = o.z + nz * min; b.fixN = (b.fixN || 0) + 1; b.fixSum = (b.fixSum || 0) + (min - dist); if (min - dist > b.pen) b.pen = min - dist;
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      hit(b, -vn, events, 1.25);
      b.vx -= 1.35 * vn * nx; b.vz -= 1.35 * vn * nz;
      b.vx *= 0.9; b.vz *= 0.9;
    }
  }
}
