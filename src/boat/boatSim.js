// Pilotage et physique du bateau : accélération progressive, inertie,
// dérive latérale dans les virages, marche arrière.
import { clamp } from '../core/config.js';

export function makeBoat(track) {
  return { x: track.cx(0), z: 0, h: Math.atan(track.dcx(0)), vx: 0, vz: 0, vf: 0, vl: 0,
           thr: 0, st: 0, hull: 100, hitCd: 0 };
}

// input : { thr: -1..1, steer: -1..1 } (steer > 0 = gauche)
export function stepBoat(b, input, track, dt) {
  b.thr += (input.thr - b.thr) * Math.min(1, 5 * dt);        // réponse progressive des gaz
  b.st += (input.steer - b.st) * Math.min(1, 7 * dt);
  const fx = -Math.sin(b.h), fz = -Math.cos(b.h), rx = Math.cos(b.h), rz = -Math.sin(b.h);
  let vf = b.vx * fx + b.vz * fz, vl = b.vx * rx + b.vz * rz;

  if (b.thr > 0) vf += 15.5 * b.thr * dt;
  else if (b.thr < 0) vf += (vf > 1 ? 18 : 9) * b.thr * dt;   // frein puis marche arrière
  vf -= vf * 0.62 * dt;                                       // traînée longitudinale
  vl -= vl * 2.4 * dt;                                        // adhérence latérale : le bateau dérape

  let tf = clamp(vf / 8, -1, 1);
  if (Math.abs(tf) < 0.3 && Math.abs(b.thr) > 0.1) tf = 0.3 * Math.sign(b.thr);   // pivoter à l'arrêt
  b.h += b.st * 1.75 * tf * dt;

  b.vx = fx * vf + rx * vl; b.vz = fz * vf + rz * vl;
  b.vf = vf; b.vl = vl;

  const cur = track.current(b.z), d = track.dcx(b.z), n = Math.hypot(d, 1);
  b.x += (b.vx - d / n * cur) * dt;
  b.z += (b.vz - 1 / n * cur) * dt;
  if (b.hitCd > 0) b.hitCd -= dt;
}
