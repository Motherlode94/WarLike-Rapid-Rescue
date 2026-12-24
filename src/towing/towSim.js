// Remorquage : chaque bouée a sa propre inertie et est retenue par une corde
// (contrainte de distance unilatérale). La vitesse est déduite du déplacement,
// ce qui produit le balancement dans les virages.
import { CFG } from '../core/config.js';

export function stepTow(chain, anchor, track, circles, dt, events) {
  const SEG = CFG.SEG;
  for (let i = 0; i < chain.length; i++) {
    const s = chain[i], x0 = s.x, z0 = s.z;
    if (s.air > 0) s.air -= dt;
    const damp = Math.exp(-1.5 * dt);
    let x = s.x + s.vx * damp * dt, z = s.z + s.vz * damp * dt;

    const prev = i ? chain[i - 1] : anchor;
    let dx = x - prev.x, dz = z - prev.z, d = Math.hypot(dx, dz);
    if (d > SEG) {                                   // corde tendue : rappel vers le maillon précédent
      const mv = Math.min(d - SEG, 45 * dt);
      x -= dx / d * mv; z -= dz / d * mv;
    } else if (d < 1.6 && d > 1e-3) {                // espacement minimal entre survivants
      const mv = Math.min(1.6 - d, 6 * dt);
      x += dx / d * mv; z += dz / d * mv;
    }
    const c = track.cx(z), w = Math.max(1, track.hw(z) - 1);
    if (x > c + w) x = c + w; else if (x < c - w) x = c - w;

    let vx = (x - x0) / dt, vz = (z - z0) / dt;
    const sp = Math.hypot(vx, vz);
    if (sp > 40) { vx *= 40 / sp; vz *= 40 / sp; }

    let lost = false;
    for (const o of circles) {
      if (o.low && s.air > 0) continue;
      const ox = x - o.x, oz = z - o.z, min = o.r + CFG.BUOY_R;
      if (Math.abs(ox) > min || Math.abs(oz) > min) continue;
      const od = Math.hypot(ox, oz);
      if (od >= min) continue;
      const nx = od > 1e-4 ? ox / od : 0, nz = od > 1e-4 ? oz / od : 1;
      const vn = vx * nx + vz * nz;
      if (-vn > 6) {                                 // choc violent : le survivant lâche sa bouée
        x = o.x + nx * (o.r + 2.4); z = o.z + nz * (o.r + 2.4);
        const c2 = track.cx(z), w2 = Math.max(1, track.hw(z) - 2);
        x = Math.max(c2 - w2, Math.min(c2 + w2, x));
        lost = true;
      } else {                                       // choc léger : la bouée glisse contre l'obstacle
        x = o.x + nx * min; z = o.z + nz * min;
        if (vn < 0) { vx -= 1.3 * vn * nx; vz -= 1.3 * vn * nz; }
      }
      break;
    }
    s.x = x; s.z = z;
    if (lost) {
      s.vx = s.vz = 0; s.state = 'water'; s.cd = 2.5;
      chain.splice(i, 1); i--;
      events.push({ type: 'lost', id: s.id, x, z });
    } else { s.vx = vx; s.vz = vz; }
  }
}
