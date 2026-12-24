// Effets d'eau : sillage dynamique, éclaboussures, écume autour des obstacles,
// ombre portée simplifiée du bateau.
import * as THREE from '../three.js';
import { mergeSameMaterial } from '../rendering/merge.js';

function blobTexture(noisy) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  if (noisy) {
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(0,0,0,${0.25 + Math.random() * 0.5})`; x.beginPath(); x.arc(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 3.5, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.userData.shared = true; return t;
}

export function createFx(scene) {
  const blob = blobTexture(false), foamTex = blobTexture(true);
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);

  // Ombre du bateau sur l'eau
  const shadow = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: blob, color: 0x06202c, transparent: true, opacity: 0.38, depthWrite: false }));
  shadow.scale.set(4.6, 1, 8.5); shadow.renderOrder = 2; scene.add(shadow);

  // Sillage
  let puffs = [], puffI = 0, puffT = 0;
  // Éclaboussures
  let splashN = 0, splashI = 0, points = null, pos = null, vel = null, life = null;
  // Écume autour des obstacles
  const foamGroup = new THREE.Group(); scene.add(foamGroup);
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false });
  let foamOn = true;

  const fx = {
    setQuality(q) {
      for (const p of puffs) { scene.remove(p.m); p.m.material.dispose(); }
      puffs = [];
      for (let i = 0; i < q.wake; i++) {
        const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0, depthWrite: false }));
        m.visible = false; m.renderOrder = 3; scene.add(m); puffs.push({ m, life: 0, vx: 0, vz: 0, max: 1 });
      }
      if (points) { scene.remove(points); points.geometry.dispose(); points.material.dispose(); points = null; }
      splashN = q.splash;
      if (splashN) {
        pos = new Float32Array(splashN * 3).fill(-999); vel = new Float32Array(splashN * 3); life = new Float32Array(splashN);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.34, map: blob, transparent: true, opacity: 0.9, depthWrite: false }));
        points.frustumCulled = false; points.renderOrder = 4; scene.add(points);
      }
      foamOn = q.foam; foamGroup.visible = foamOn;
    },
    setObstacles(obstacles) {
      while (foamGroup.children.length) { const c = foamGroup.children.pop(); c.geometry.dispose(); }
      const rings = [];
      for (const o of obstacles) {
        if (o.kind === 'log') continue;
        const m = new THREE.Mesh(new THREE.RingGeometry(o.r * 0.85, o.r + 1.1, 18), foamMat);
        m.rotation.x = -Math.PI / 2; m.rotation.z = o.x; m.position.set(o.x, 0.14, o.z); foamGroup.add(m); rings.push(m);
      }
      const merged = mergeSameMaterial(foamGroup, rings, foamMat); if (merged) merged.renderOrder = 2;      // toute l'écume en un appel de dessin
    },
    splash(x, z, n, power) {
      if (!points) return;
      for (let i = 0; i < n; i++) {
        const k = splashI++ % splashN, a = Math.random() * 6.283, s = Math.random() * power;
        pos[k * 3] = x; pos[k * 3 + 1] = 0.2; pos[k * 3 + 2] = z;
        vel[k * 3] = Math.cos(a) * s; vel[k * 3 + 1] = 2 + Math.random() * power; vel[k * 3 + 2] = Math.sin(a) * s;
        life[k] = 1;
      }
    },
    update(boat, t, dt, active) {
      const fx_ = -Math.sin(boat.h), fz = -Math.cos(boat.h), rx = Math.cos(boat.h), rz = -Math.sin(boat.h);
      shadow.position.set(boat.x + 0.6, 0.13, boat.z + 0.4); shadow.rotation.y = boat.h;
      if (boat.air > 0) active = false;                    // pas de sillage en l'air
      const sp = Math.abs(boat.vf);
      // sillage en V : deux traînées qui s'écartent de la poupe
      puffT -= dt;
      if (active && sp > 2.5 && puffT <= 0 && puffs.length) {
        puffT = 0.05;
        for (let side = -1; side <= 1; side += 2) {
          const p = puffs[puffI++ % puffs.length];
          p.life = p.max = 0.9 + sp * 0.03; p.m.visible = true;
          const st = boat.spec ? boat.spec.stern : 3;
          p.m.position.set(boat.x - fx_ * st + rx * side * 0.7, 0.14, boat.z - fz * st + rz * side * 0.7);
          p.vx = rx * side * (0.8 + sp * 0.07); p.vz = rz * side * (0.8 + sp * 0.07); p.s0 = 0.8 + sp * 0.04;
        }
      }
      for (const p of puffs) {
        if (p.life <= 0) continue;
        p.life -= dt; const k = 1 - p.life / p.max;
        p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt;
        p.m.scale.setScalar(p.s0 * (1 + k * 2.6)); p.m.material.opacity = Math.max(0, 1 - k) * 0.5;
        if (p.life <= 0) p.m.visible = false;
      }
      // éclaboussures dans les virages serrés
      if (active && points && sp > 9 && Math.abs(boat.st) > 0.55) {
        const side = boat.st > 0 ? 1 : -1;        // gerbe côté extérieur du virage
        fx.splash(boat.x + rx * side * 1.3 - fx_ * 0.5, boat.z + rz * side * 1.3 - fz * 0.5, 2, 2.2 + sp * 0.12);
      }
      if (points) {
        for (let k = 0; k < splashN; k++) {
          if (life[k] <= 0) continue;
          life[k] -= dt * 1.3; vel[k * 3 + 1] -= 14 * dt;
          pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] += vel[k * 3 + 1] * dt; pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
          if (life[k] <= 0 || pos[k * 3 + 1] < -0.1) { life[k] = 0; pos[k * 3 + 1] = -999; }
        }
        points.geometry.attributes.position.needsUpdate = true;
      }
      if (foamOn) {
        foamMat.opacity = 0.55 + Math.sin(t * 2.2) * 0.15;
      }
    },
    reset() { for (const p of puffs) { p.life = 0; p.m.visible = false; } if (life) { life.fill(0); pos.fill(-999); } },
  };
  return fx;
}
