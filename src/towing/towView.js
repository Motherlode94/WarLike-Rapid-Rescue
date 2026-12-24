// Cordes de remorquage : une ligne continue du bateau à chaque bouée, avec une flèche
// (affaissement) qui dépend de la tension.
import * as THREE from '../three.js';
import { CFG } from '../core/config.js';

const SUB = 6;

export function createTowView(scene) {
  const max = (CFG.TOTAL + 1) * SUB + 1;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff3d0 }));
  line.frustumCulled = false; line.renderOrder = 5; scene.add(line);
  const stern = new THREE.Vector3();
  return {
    update(sim, boatView) {
      const pos = geo.attributes.position; let n = 0;
      if (!sim.chain.length) { geo.setDrawRange(0, 0); return; }
      boatView.group.localToWorld(stern.set(0, 0.75, 3.0));
      let px = stern.x, py = stern.y, pz = stern.z;
      pos.setXYZ(n++, px, py, pz);
      for (const s of sim.chain) {
        const ex = s.x, ey = 0.22, ez = s.z, d = Math.hypot(ex - px, ez - pz);
        const sag = 0.1 + Math.max(0, CFG.SEG - d) * 0.45;         // corde détendue = plus de flèche
        for (let i = 1; i <= SUB; i++) {
          const k = i / SUB;
          pos.setXYZ(n++, px + (ex - px) * k, Math.max(0.04, py + (ey - py) * k - Math.sin(k * Math.PI) * sag), pz + (ez - pz) * k);
        }
        px = ex; py = ey; pz = ez;
      }
      pos.needsUpdate = true; geo.setDrawRange(0, n);
    },
  };
}
