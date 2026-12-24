// Tracé de la rivière : centre cx(z) et demi-largeur hw(z). Fonctions pures,
// reproduites à l'identique dans le shader de l'eau (voir water/water.js).
import { CFG } from '../core/config.js';
import { makeRng } from '../core/rng.js';

export function makeTrack(seed = CFG.CLASSIC_SEED, params = null) {
  const r = makeRng(seed * 7919 + 13);
  const p = params ? { ...params } : seed === CFG.CLASSIC_SEED
    ? { a1: 22, f1: 0.012, p1: 0, a2: 10, f2: 0.031, p2: 1.3, wb: 13, wa: 4, wf: 0.02, wp: 2 }
    : {
        a1: 15 + r() * 10, f1: 0.009 + r() * 0.005, p1: r() * 6.283,
        a2: 6 + r() * 4, f2: 0.022 + r() * 0.01, p2: r() * 6.283,
        wb: 13 + r() * 1.5, wa: 3 + r(), wf: 0.015 + r() * 0.012, wp: r() * 6.283,
      };
  const L = CFG.LENGTH, midZ = -L * 0.5, endZ = -L - 45;

  const cx = z => p.a1 * Math.sin(z * p.f1 + p.p1) + p.a2 * Math.sin(z * p.f2 + p.p2);
  const dcx = z => p.a1 * p.f1 * Math.cos(z * p.f1 + p.p1) + p.a2 * p.f2 * Math.cos(z * p.f2 + p.p2);
  const hw = z => {
    let w = p.wb + p.wa * Math.sin(z * p.wf + p.wp) + 1.2 * Math.sin(z * 0.071 + p.p2);
    const m = (z - midZ) / 45; w += 8 * Math.exp(-m * m);                 // bassin du poste de secours
    if (z < -L) { const t = Math.min(1, (-L - z) / 50); w += 28 * t * t * (3 - 2 * t); }   // lac d'arrivée
    if (z < -L - 78) w *= Math.max(0.02, 1 - (-L - 78 - z) / 30);
    if (z > 20) w *= Math.max(0.02, 1 - (z - 20) / 26);
    return w;
  };
  // Courant : plus fort dans les passages étroits (rapides), nul dans le lac.
  const current = z => (z < -L ? Math.max(0, 2 * (1 - (-L - z) / 30)) : 2 + Math.max(0, 16 - hw(z)) * 0.45);

  return { seed, p, L, midZ, endZ, zMin: -L - 76, zMax: 14, cx, dcx, hw, current };
}
