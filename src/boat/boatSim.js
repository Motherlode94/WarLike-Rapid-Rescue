// Pilotage et physique du bateau : accélération progressive, inertie,
// dérive latérale dans les virages, marche arrière.
import { clamp } from '../core/config.js';
import { boatStats } from './boats.js';

export function makeBoat(track, spec = boatStats()) {
  return { spec, x: track.cx(0), z: 0, h: Math.atan(track.dcx(0)), vx: 0, vz: 0, vf: 0, vl: 0,
           thr: 0, st: 0, hull: 100, hitCd: 0, boost: 0, air: 0, airT: 1, lift: 0, prevZ: 0 };
}

// input : { thr: -1..1, steer: -1..1 } (steer > 0 = gauche)
export function stepBoat(b, input, track, dt) {
  const s = b.spec;
  b.thr += (input.thr - b.thr) * Math.min(1, 5 * dt);        // réponse progressive des gaz
  b.st += (input.steer - b.st) * Math.min(1, 7 * dt);
  const fx = -Math.sin(b.h), fz = -Math.cos(b.h), rx = Math.cos(b.h), rz = -Math.sin(b.h);
  let vf = b.vx * fx + b.vz * fz, vl = b.vx * rx + b.vz * rz;

  const boost = b.boost > 0 ? 1.45 : 1;                       // turbo : poussée accrue, gaz forcés
  if (b.boost > 0) { b.boost -= dt; b.thr = Math.max(b.thr, 0.8); }
  if (b.air > 0) b.air = Math.max(0, b.air - dt);
  if (b.lift > 0) b.lift = Math.max(0, b.lift - dt * 1.6);
  if (b.thr > 0) vf += s.accel * b.thr * boost * dt;
  else if (b.thr < 0) vf += (vf > 1 ? 18 : s.accel * 0.58) * b.thr * dt;   // frein puis marche arrière
  vf -= vf * (s.accel / s.top) * dt;                          // traînée : fixe la vitesse maximale
  vl -= vl * s.grip * dt;                                        // adhérence latérale : le bateau dérape

  let tf = clamp(vf / 8, -1, 1);
  if (Math.abs(tf) < 0.3 && Math.abs(b.thr) > 0.1) tf = 0.3 * Math.sign(b.thr);   // pivoter à l'arrêt
  b.h += b.st * s.turn * tf * (b.air > 0 ? 0.25 : 1) * dt;      // presque pas de direction en l'air

  b.vx = fx * vf + rx * vl; b.vz = fz * vf + rz * vl;
  b.vf = vf; b.vl = vl;

  b.prevZ = b.z;
  const cur = s.hover ? 0 : track.current(b.z), d = track.dcx(b.z), n = Math.hypot(d, 1);   // l'aéroglisseur ignore le courant
  b.x += (b.vx - d / n * cur) * dt;
  b.z += (b.vz - 1 / n * cur) * dt;
  if (b.hitCd > 0) b.hitCd -= dt;
}
