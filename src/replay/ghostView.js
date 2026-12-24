// Fantôme : silhouette translucide qui suit une trajectoire enregistrée. Purement
// visuel : il n'existe pas dans la simulation, n'a aucune collision ni aucune influence.
import * as THREE from '../three.js';
import { ghostAt } from './record.js';

export function createGhostView(scene) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const mat = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.34, depthWrite: false });
  const s = new THREE.Shape(); s.moveTo(-1.1, -3); s.lineTo(1.1, -3); s.lineTo(1.15, 0.4); s.quadraticCurveTo(1, 2.4, 0, 3.2); s.quadraticCurveTo(-1, 2.4, -1.15, 0.4); s.closePath();
  const hull = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 5 }); hull.rotateX(-Math.PI / 2);
  const a = new THREE.Mesh(hull, mat), b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.3), mat); b.position.set(0, 1.4, 1.1);
  a.renderOrder = b.renderOrder = 7; g.add(a, b);
  const p = {};
  return {
    update(path, step, t) {
      const q = path ? ghostAt(path, step, p) : null; g.visible = !!q;
      if (q) { g.position.set(q.x, 0.05 + Math.sin(t * 2) * 0.04, q.z); g.rotation.y = q.h; }
    },
    hide() { g.visible = false; },
  };
}
