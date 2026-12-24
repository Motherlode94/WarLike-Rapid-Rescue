// Objectifs, score et étoiles.
import { CFG, OBJECTIVE } from '../core/config.js';
import { modeResult } from './modes.js';

export function computeResult(sim) {
  const saved = sim.saved, sunk = sim.state === 'sunk';
  const success = !sunk && saved >= OBJECTIVE;
  const stars = sunk ? 0 : saved >= CFG.TOTAL ? 3 : saved >= OBJECTIVE + 2 ? 2 : saved >= OBJECTIVE ? 1 : 0;
  const timeBonus = !sunk && saved > 0 ? Math.max(0, Math.round((260 - sim.time) * 2)) : 0;
  const bonus = sim.bonus || 0;
  const score = sunk ? saved * 50 + bonus : saved * 100 + Math.round(sim.boat.hull) + timeBonus + bonus;
  const base = { mode: 'arcade', saved, total: CFG.TOTAL, objective: OBJECTIVE, success, sunk, stars, score, bonus, dogs: sim.dogs || 0, gifts: sim.gifts || 0,
           time: sim.time, hull: Math.round(sim.boat.hull) };
  return sim.mode && sim.mode !== 'arcade' ? modeResult(sim, base) : base;
}

// Progression le long du parcours, de 0 (départ) à 1 (zone d'arrivée).
export function progress(sim) {
  const t = sim.track;
  return Math.max(0, Math.min(1, -sim.boat.z / -(t.endZ + CFG.ZONE_R_END)));
}
