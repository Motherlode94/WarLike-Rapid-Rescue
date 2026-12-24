// Obstacles : rochers de formes variées, troncs flottants, îlots avec végétation.
import * as THREE from '../three.js';
import { makeRng } from '../core/rng.js';
import { mergeStatic } from '../rendering/merge.js';

const hash3 = (x, y, z, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s) * 43758.5453; return v - Math.floor(v); };

// Géométrie de rocher : polyèdre dont chaque sommet est déplacé de façon cohérente.
function rockGeo(i) {
  const base = i % 3 === 0 ? new THREE.DodecahedronGeometry(1, 0) : i % 3 === 1 ? new THREE.IcosahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1, 1);
  const p = base.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const f = 0.9 + hash3(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), i * 7.3) * 0.26;
    p.setXYZ(k, x * f, y * f, z * f);
  }
  base.computeVertexNormals(); return base;
}

export function buildProps(world, track, theme = 'canyon') {
  const root = new THREE.Group(), chunks = new Map(), r = makeRng(track.seed * 53 + 9);
  let group = root;                                    // tronçon courant : les obstacles sont regroupés par tranche de 160 unités
  const geos = [0, 1, 2, 3, 4, 5].map(rockGeo);
  const rockMats = (theme === 'snow' ? [0xdcecf7, 0xbfe0f2, 0xeef6fb] : [0x7d6c60, 0x8a7566, 0x6e6259]).map(c => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 1 }));
  const logMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, flatShading: true, roughness: 1 });
  const cutMat = new THREE.MeshStandardMaterial({ color: 0xc9a06a, flatShading: true, roughness: 1 });
  const sandMat = new THREE.MeshStandardMaterial({ color: theme === 'snow' ? 0xf2f6fa : 0xe2c48d, flatShading: true, roughness: 1 });
  const grassMat = new THREE.MeshStandardMaterial({ color: theme === 'snow' ? 0xffffff : 0x6fa03c, flatShading: true, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8a3a, flatShading: true, roughness: 1 });
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  for (const o of world.obstacles) {
    const ck = Math.floor(-o.z / 160); if (!chunks.has(ck)) { const g = new THREE.Group(); root.add(g); chunks.set(ck, g); } group = chunks.get(ck);
    if (o.kind === 'rock' && (theme === 'city' || theme === 'port')) {       // épaves : voitures et conteneurs à demi immergés
      const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.set((r() - 0.5) * 0.25, o.yaw, (r() - 0.5) * 0.3); group.add(g);
      const col = new THREE.MeshStandardMaterial({ color: [0xb23a48, 0x2f6690, 0xe0b040, 0x5b7a5a, 0xd9d9d9, 0x444b54][o.variant], flatShading: true, roughness: 0.6 });
      if (o.variant % 3 === 2 || theme === 'port') add(new THREE.BoxGeometry(o.r * 1.9, o.r * 1.1, o.r * 1.15), col, 0, o.r * 0.25, 0, g);
      else { add(new THREE.BoxGeometry(o.r * 1.8, o.r * 0.55, o.r * 0.95), col, 0, 0.1, 0, g); add(new THREE.BoxGeometry(o.r * 1.0, o.r * 0.45, o.r * 0.85), cutMat, -o.r * 0.1, 0.1 + o.r * 0.45, 0, g); }
    } else if (o.kind === 'rock') {
      // Le rocher affiché n'est jamais plus petit que son cercle de collision (pas de choc contre du vide).
      const m = add(geos[o.variant], rockMats[o.variant % 3], o.x, o.r * (o.sy * 0.25 - 0.05), o.z);
      m.scale.set(o.r * Math.max(1.06, o.sx), o.r * o.sy, o.r * Math.max(1.06, o.sz)); m.rotation.y = o.yaw;
      if (o.r > 1.8 && o.variant % 2) {              // petit rocher satellite
        const m2 = add(geos[(o.variant + 2) % 6], rockMats[(o.variant + 1) % 3], o.x + Math.cos(o.yaw) * o.r * 0.7, 0.05, o.z + Math.sin(o.yaw) * o.r * 0.7);
        m2.scale.setScalar(o.r * 0.4);
      }
    } else if (o.kind === 'log') {
      const g = new THREE.Group(); g.position.set(o.x, 0.12, o.z); g.rotation.y = o.yaw; group.add(g);
      const trunk = add(new THREE.CylinderGeometry(0.5, 0.58, o.len, 7), logMat, 0, 0, 0, g); trunk.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) { const c = add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 7), cutMat, s * o.len / 2, 0, 0, g); c.rotation.z = Math.PI / 2; }
      const br = add(new THREE.CylinderGeometry(0.1, 0.16, 1.2, 5), logMat, o.len * 0.2, 0.55, 0.1, g); br.rotation.z = -0.5;
    } else if (theme === 'sea') {                      // haute mer : morceau de coque retourné, pas d'îlot arboré
      const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.set(0.12, o.yaw, 0.2); group.add(g);
      const hull = new THREE.MeshStandardMaterial({ color: 0x1c2f3d, flatShading: true, roughness: 0.7 }), keel = new THREE.MeshStandardMaterial({ color: 0xb3262e, flatShading: true, roughness: 0.8 });
      const h = add(new THREE.SphereGeometry(o.r * 1.02, 9, 6, 0, 6.283, 0, 1.5708), keel, 0, -0.15, 0, g); h.scale.y = 0.55;
      add(new THREE.BoxGeometry(o.r * 1.5, 0.25, 0.3), hull, 0, o.r * 0.55, 0, g);
    } else if (theme === 'port') {                     // port : duc-d'Albe (massif d'amarrage en béton)
      const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = o.yaw; group.add(g);
      const conc = new THREE.MeshStandardMaterial({ color: 0x8d9399, flatShading: true, roughness: 1 }), yel = new THREE.MeshStandardMaterial({ color: 0xffc928, flatShading: true, roughness: 0.8 });
      add(new THREE.CylinderGeometry(o.r * 0.95, o.r * 1.02, 1.5, 10), conc, 0, 0.35, 0, g); add(new THREE.CylinderGeometry(o.r * 0.98, o.r * 0.98, 0.18, 10), yel, 0, 1.0, 0, g);
      for (const a of [0.4, 2.5, 4.6]) add(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 6), yel, Math.cos(a) * o.r * 0.5, 1.35, Math.sin(a) * o.r * 0.5, g);
    } else {                                          // îlot
      const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = o.yaw; group.add(g);
      add(new THREE.CylinderGeometry(o.r * 0.72, o.r * 1.02, 1.0, 11), sandMat, 0, 0.2, 0, g);
      add(new THREE.CylinderGeometry(o.r * 0.5, o.r * 0.68, 0.3, 9), grassMat, 0, 0.8, 0, g);
      const nT = 1 + (o.variant % 2);
      for (let i = 0; i < nT; i++) {
        const a = i * 2.4 + 0.5, d = o.r * 0.25 * i, hgt = 2 + r() * 1.6;
        const t = add(new THREE.CylinderGeometry(0.12, 0.2, hgt, 5), logMat, Math.cos(a) * d, 0.9 + hgt / 2, Math.sin(a) * d, g); t.rotation.z = (r() - 0.5) * 0.25;
        const c = add(new THREE.IcosahedronGeometry(1.1 + r() * 0.5, 0), leafMat, Math.cos(a) * d, 0.9 + hgt + 0.6, Math.sin(a) * d, g); c.scale.y = 0.8;
      }
      const b = add(new THREE.IcosahedronGeometry(0.55, 0), grassMat, -o.r * 0.3, 1.1, o.r * 0.2, g); b.scale.y = 0.7;
      const rk = add(geos[o.variant], rockMats[0], o.r * 0.45, 0.8, -o.r * 0.3, g); rk.scale.setScalar(0.5);
    }
  }
  for (const g of chunks.values()) mergeStatic(g, { disposeGeometry: false });     // un appel de dessin par tronçon
  for (const g of geos) g.dispose();
  return root;
}
