// Canyon : parois stratifiées au relief irrégulier, végétation sur les berges et le
// plateau (instanciée), mesas lointaines.
import * as THREE from '../three.js';
import { makeRng, noise1 } from '../core/rng.js';

const STRATA = [[0.14, 0.09, 0.07], [0.42, 0.17, 0.10], [0.66, 0.25, 0.11], [0.74, 0.34, 0.15], [0.82, 0.48, 0.24], [0.76, 0.58, 0.36]];

export function buildCanyon(track, quality) {
  const group = new THREE.Group();
  const r = makeRng(track.seed * 101 + 5), L = track.L;
  const pos = [], col = [], idx = [], anchors = [];
  const zs = []; for (let z = 48; z >= -L - 112; z -= 4) zs.push(z);

  for (const s of [-1, 1]) {
    const base = pos.length / 3, sd = s > 0 ? 3 : 11;
    const n = (z, k, f) => noise1(z * f + k * 31.7, sd + k);
    zs.forEach((z, i) => {
      const c = track.cx(z), w = track.hw(z);
      const prof = [
        [w - 0.3, -5],
        [w + 0.5 + n(z, 1, 0.11) * 1.5, 0.9 + n(z, 2, 0.09) * 1.3],
        [w + 2.0 + n(z, 3, 0.07) * 3.2, 5 + n(z, 4, 0.05) * 4.5],
        [w + 3.4 + n(z, 5, 0.045) * 5.5, 12 + n(z, 6, 0.04) * 6.5],
        [w + 7.5 + n(z, 7, 0.03) * 9, 19 + n(z, 8, 0.025) * 13],
        [w + 260, 22 + n(z, 9, 0.02) * 14],
      ];
      prof.forEach((p, k) => {
        const jx = k > 0 && k < 5 ? (r() - 0.5) * 0.9 : 0, jy = k > 0 && k < 5 ? (r() - 0.5) * 0.8 : 0;
        pos.push(c + s * (p[0] + jx), p[1] + jy, z);
        const v = 0.82 + n(z, 20 + k, 0.06) * 0.3 + r() * 0.08, st = STRATA[k];
        col.push(st[0] * v, st[1] * v, st[2] * v);
      });
      if (i > 0) {
        const a = base + (i - 1) * 6, b = base + i * 6;
        for (let k = 0; k < 5; k++) idx.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
      }
      // points d'ancrage de la végétation
      if (z < 30 && z > -L - 100) {
        if (r() < 0.5 * quality.veg) anchors.push({ kind: 'bush', x: c + s * (prof[1][0] + 0.6), y: prof[1][1] + 0.3, z: z + r() * 3 });
        if (r() < 0.12 * quality.veg) anchors.push({ kind: 'bush', x: c + s * (prof[2][0] + 0.9), y: prof[2][1] - 0.1, z });
        if (r() < 0.6 * quality.veg) {
          const t = 0.01 + r() * 0.16, x0 = prof[4][0], y0 = prof[4][1];
          anchors.push({ kind: r() < 0.6 ? 'pine' : 'tree', x: c + s * (x0 + (prof[5][0] - x0) * t), y: y0 + (prof[5][1] - y0) * t, z: z + r() * 3 });
        }
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const walls = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide }));
  walls.receiveShadow = true; group.add(walls);

  // Végétation instanciée
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), color = new THREE.Color();
  const inst = (geo, list, baseColor, place) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), list.length);
    list.forEach((a, i) => {
      place(a); q.setFromAxisAngle(up, a.yaw); m4.compose(p3, q, sc); im.setMatrixAt(i, m4);
      color.set(baseColor).offsetHSL((a.tint - 0.5) * 0.06, 0, (a.tint - 0.5) * 0.12); im.setColorAt(i, color);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  };
  for (const a of anchors) { a.yaw = r() * 6.283; a.tint = r(); a.size = 0.75 + r() * 0.7; }
  const bushes = anchors.filter(a => a.kind === 'bush'), pines = anchors.filter(a => a.kind === 'pine'), trees = anchors.filter(a => a.kind === 'tree');
  inst(new THREE.IcosahedronGeometry(0.8, 0), bushes, 0x6f8f3a, a => { p3.set(a.x, a.y, a.z); sc.set(a.size, a.size * 0.75, a.size); });
  inst(new THREE.CylinderGeometry(0.16, 0.26, 2, 5), [...pines, ...trees], 0x6b4a2f, a => { p3.set(a.x, a.y + a.size, a.z); sc.set(a.size, a.size, a.size); });
  inst(new THREE.ConeGeometry(1.25, 3.6, 6), pines, 0x2f6b3c, a => { p3.set(a.x, a.y + a.size * 3.4, a.z); sc.set(a.size, a.size, a.size); });
  inst(new THREE.IcosahedronGeometry(1.5, 0), trees, 0x4f8a35, a => { p3.set(a.x, a.y + a.size * 3, a.z); sc.set(a.size, a.size * 0.85, a.size); });

  // Décors distants : mesas, peu de polygones, estompées par le brouillard
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0xc98a58, flatShading: true, roughness: 1 });
  const nMesa = Math.round(6 + 10 * quality.veg);
  for (let i = 0; i < nMesa; i++) {
    const z = 20 - r() * (L + 150), side = r() < 0.5 ? -1 : 1, rad = 26 + r() * 40, h = 26 + r() * 46;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * (0.55 + r() * 0.2), rad, h, 7), mesaMat);
    m.position.set(track.cx(z) + side * (130 + r() * 190), 22 + h / 2, z); m.rotation.y = r() * 3; group.add(m);
  }
  return group;
}
