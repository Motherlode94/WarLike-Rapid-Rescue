// Caméra TPS surélevée, lissée, à distance configurable. Elle reste dans la rivière
// pour ne jamais traverser les parois.
import { clamp } from '../core/config.js';

export const CAMERA_PRESETS = { near: { dist: 11.5, height: 6.5 }, normal: { dist: 15, height: 8.5 }, far: { dist: 20, height: 11.5 } };

export function createFollowCamera(camera) {
  let camH = 0, fovKick = 0;
  return {
    snap(boat) { camH = boat.h; camera.position.set(boat.x + Math.sin(camH) * 15, 9, boat.z + Math.cos(camH) * 15); },
    update(boat, track, preset, baseFov, dt) {
      const p = CAMERA_PRESETS[preset] || CAMERA_PRESETS.normal;
      camH += Math.atan2(Math.sin(boat.h - camH), Math.cos(boat.h - camH)) * (1 - Math.exp(-3.5 * dt));
      const fx = -Math.sin(camH), fz = -Math.cos(camH);
      let tx = boat.x - fx * p.dist; const tz = boat.z - fz * p.dist;
      const c = track.cx(tz), w = Math.max(0.5, track.hw(tz) - 2.2); tx = clamp(tx, c - w, c + w);
      const a = 1 - Math.exp(-6 * dt);
      camera.position.x += (tx - camera.position.x) * a;
      camera.position.y += (p.height - camera.position.y) * a;
      camera.position.z += (tz - camera.position.z) * a;
      camera.lookAt(boat.x + fx * 7, 1.2, boat.z + fz * 7);
      fovKick += (clamp(boat.vf / 24, 0, 1) * 6 - fovKick) * Math.min(1, 3 * dt);   // léger effet de vitesse
      const fov = baseFov + fovKick;
      if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
  };
}
