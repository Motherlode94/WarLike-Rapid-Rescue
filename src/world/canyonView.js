// Berges du parcours selon le thème : canyon (parois stratifiées, mesas), ville inondée
// (quais et immeubles instanciés), archipel tropical (collines basses et palmiers).
import * as THREE from '../three.js';
import { makeRng, noise1 } from '../core/rng.js';

const THEMES = {
  canyon: { strata: [[0.14, 0.09, 0.07], [0.42, 0.17, 0.10], [0.66, 0.25, 0.11], [0.74, 0.34, 0.15], [0.82, 0.48, 0.24], [0.76, 0.58, 0.36]], hs: 1, out: 1, veg: 1, pine: 0.6, mesa: 0xc98a58 },
  tropic: { strata: [[0.10, 0.10, 0.08], [0.62, 0.56, 0.38], [0.50, 0.50, 0.30], [0.20, 0.36, 0.18], [0.16, 0.32, 0.15], [0.14, 0.28, 0.14]], hs: 0.3, out: 1.6, veg: 1.8, pine: 0, mesa: 0x2f4a36 },
  snow: { strata: [[0.16, 0.20, 0.26], [0.46, 0.54, 0.62], [0.72, 0.80, 0.88], [0.90, 0.94, 0.98], [0.96, 0.98, 1.0], [0.93, 0.96, 1.0]], hs: 0.8, out: 1.2, veg: 1.3, pine: 1, mesa: 0xdfe9f2, noBush: true },
  port: { strata: [[0.10, 0.10, 0.10], [0.36, 0.36, 0.36], [0.44, 0.42, 0.40], [0.50, 0.38, 0.30], [0.42, 0.34, 0.30], [0.30, 0.28, 0.27]], quay: true, veg: 0, pine: 0, mesa: 0 },
  sea: { strata: [[0.05, 0.07, 0.09], [0.12, 0.15, 0.18], [0.16, 0.19, 0.22], [0.14, 0.17, 0.20], [0.12, 0.15, 0.18], [0.10, 0.13, 0.16]], hs: 0.16, out: 2.2, veg: 0, pine: 0, mesa: 0, noBush: true },
  city: { strata: [[0.10, 0.10, 0.10], [0.42, 0.43, 0.44], [0.46, 0.47, 0.48], [0.36, 0.37, 0.38], [0.40, 0.41, 0.42], [0.30, 0.31, 0.32]], quay: true, veg: 0.25, pine: 0, mesa: 0 },
};

function windowTexture() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 128);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { x.fillStyle = Math.random() < 0.18 ? '#ffe9a8' : '#3c4a58'; x.fillRect(4 + c * 15, 5 + r * 15, 10, 10); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCanyon(track, quality, themeName = 'canyon') {
  const group = new THREE.Group(), th = THEMES[themeName] || THEMES.canyon, STRATA = th.strata, hs = th.hs || 1, out = th.out || 1;
  const r = makeRng(track.seed * 101 + 5), L = track.L;
  const pos = [], col = [], idx = [], anchors = [];
  const zs = []; for (let z = 48; z >= -L - 112; z -= 4) zs.push(z);

  for (const s of [-1, 1]) {
    const base = pos.length / 3, sd = s > 0 ? 3 : 11;
    const n = (z, k, f) => noise1(z * f + k * 31.7, sd + k);
    zs.forEach((z, i) => {
      const c = track.cx(z), w = track.hw(z);
      // La berge visible est calée sur la limite de collision : la coque touche là où l'on voit la paroi.
      const prof = th.quay ? [[w - 0.75, -5], [w - 0.25, 1.5], [w + 0.45, 1.75], [w + 3, 1.75], [w + 3.2, 1.95], [w + 260, 1.95]] : [
        [w - 1.1, -5],
        [w - 0.1 + n(z, 1, 0.11) * 0.9, 0.9 + n(z, 2, 0.09) * 1.3],
        [w + (2.0 + n(z, 3, 0.07) * 3.2) * out, (5 + n(z, 4, 0.05) * 4.5) * hs],
        [w + (3.4 + n(z, 5, 0.045) * 5.5) * out, (12 + n(z, 6, 0.04) * 6.5) * hs],
        [w + (7.5 + n(z, 7, 0.03) * 9) * out, (19 + n(z, 8, 0.025) * 13) * hs],
        [w + 260, (22 + n(z, 9, 0.02) * 14) * hs],
      ];
      prof.forEach((p, k) => {
        const jit = th.quay ? 0 : 1, jx = k > 0 && k < 5 ? (r() - 0.5) * 0.9 * jit : 0, jy = k > 0 && k < 5 ? (r() - 0.5) * 0.8 * jit : 0;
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
        const vq = quality.veg * th.veg;
        if (!th.quay && !th.noBush && r() < 0.5 * vq) anchors.push({ kind: 'bush', x: c + s * (prof[1][0] + 0.6), y: prof[1][1] + 0.3, z: z + r() * 3 });
        if (!th.quay && !th.noBush && r() < 0.12 * vq) anchors.push({ kind: 'bush', x: c + s * (prof[2][0] + 0.9), y: prof[2][1] - 0.1, z });
        if (r() < 0.6 * vq) {
          const t = th.quay ? 0.003 : 0.01 + r() * 0.16, x0 = prof[4][0], y0 = prof[4][1];
          anchors.push({ kind: r() < th.pine ? 'pine' : 'tree', x: c + s * (x0 + (prof[5][0] - x0) * t), y: y0 + (prof[5][1] - y0) * t, z: z + r() * 3 });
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
  const palm = themeName === 'tropic';
  inst(new THREE.IcosahedronGeometry(1.5, 0), trees, palm ? 0x2f7d3a : 0x4f8a35, a => { p3.set(a.x, a.y + a.size * (palm ? 2.3 : 3), a.z); sc.set(a.size * (palm ? 1.5 : 1), a.size * (palm ? 0.4 : 0.85), a.size * (palm ? 1.5 : 1)); });

  // Décors distants : mesas, peu de polygones, estompées par le brouillard
  // Ville : immeubles instanciés le long des quais
  if (th.quay) {
    const list = [];
    for (const s of [-1, 1]) for (let z = 40; z > -L - 105;) {
      const depth = 9 + r() * 9, zm = z - depth / 2; let edge = 0;
      for (let zz = z; zz >= z - depth; zz -= 2) edge = Math.max(edge, s * track.cx(zz) + track.hw(zz));
      const wd = 9 + r() * 8, h = 7 + r() * r() * 30;
      list.push({ x: s * (edge + 4.5 + wd / 2), y: 1.95 + h / 2, z: zm, sx: wd, sy: h, sz: depth, tint: r() });
      z -= depth + 0.8 + r() * 2.5;
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: windowTexture(), roughness: 0.9 }), list.length);
    const pal = [0xb9b2a6, 0x9aa3ad, 0xc9b79c, 0x8f9a8e, 0xb58d7a, 0xa7a7b5];
    list.forEach((b, i) => { p3.set(b.x, b.y, b.z); sc.set(b.sx, b.sy, b.sz); q.identity(); m4.compose(p3, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, color.set(pal[Math.floor(b.tint * pal.length)])); });
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; group.add(im);
  }
  const mesaMat = new THREE.MeshStandardMaterial({ color: th.mesa || 0x888888, flatShading: true, roughness: 1 });
  const nMesa = th.mesa ? Math.round(6 + 10 * quality.veg) : 0;
  for (let i = 0; i < nMesa; i++) {
    const z = 20 - r() * (L + 150), side = r() < 0.5 ? -1 : 1, rad = 26 + r() * 40, h = 26 + r() * 46;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * (0.55 + r() * 0.2), rad, h, 7), mesaMat);
    m.position.set(track.cx(z) + side * (130 + r() * 190), 22 * hs + h / 2 * (hs < 1 ? 0.5 : 1), z); if (hs < 1) m.scale.y = 0.5; m.rotation.y = r() * 3; group.add(m);
  }
  return group;
}
