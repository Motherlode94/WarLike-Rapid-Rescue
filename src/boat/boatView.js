// Modèles 3D des six bateaux, cosmétiques, et animation : flottabilité visuelle,
// gîte en virage, cabrage, moteurs et hélices, saut, vague, flamme du turbo.
import * as THREE from '../three.js';
import { waveHeight } from '../water/water.js';
import { clamp } from '../core/config.js';
import { COSMETICS, DEFAULT_COSMETICS } from './cosmetics.js';
import { mergeStatic } from '../rendering/merge.js';

export const DECK_Y = 0.5;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, ...o });

// Gabarit de chaque modèle. Longueurs depuis le centre : arrière (stern) et avant (bow).
const MODELS = {
  zodiac:  { w: 1.0,  stern: 2.9, bow: 3.1, tubes: true, cabin: { w: 1.15, h: 0.85, d: 0.8, z: 1.25, open: true }, motors: 1, radar: true,
             seats: [[-0.52, -0.7], [0.52, -0.7], [0, -1.9], [-0.6, 0.15], [0.6, 0.15], [-0.55, 2.2], [0.55, 2.2], [0, -1.3]] },
  vedette: { w: 1.25, stern: 3.4, bow: 3.6, stripe: true, cabin: { w: 1.8, h: 1.25, d: 2.1, z: 0.7 }, motors: 1, radar: true, rail: true,
             seats: [[-0.6, -1.3], [0.6, -1.3], [-0.6, 2.6], [0.6, 2.6], [0, -2.3], [0, 2.6], [-0.6, -2.2], [0.6, -2.2]] },
  rapide:  { w: 0.95, stern: 3.2, bow: 4.4, stripe: true, cabin: { w: 1.25, h: 0.5, d: 1.1, z: 0.7, low: true }, motors: 2, spoiler: true,
             seats: [[-0.42, 1.9], [0.42, 1.9], [0, -1.2], [0, -2.2], [-0.42, -0.4], [0.42, -0.4], [0, 2.6], [0, -3]] },
  patrol:  { w: 1.45, stern: 4.0, bow: 4.2, stripe: true, cabin: { w: 2.1, h: 1.5, d: 2.5, z: 0.4 }, mast: true, rail: true, radar: true,
             seats: [[-0.75, -1.8], [0.75, -1.8], [-0.75, 2.7], [0.75, 2.7], [-0.75, 3.5], [0.75, 3.5], [0, -2.8], [0, 3.1]] },
  lourd:   { w: 1.75, stern: 4.2, bow: 3.6, stripe: true, blunt: true, cabin: { w: 2.5, h: 1.7, d: 2.0, z: -1.5 }, crane: true, rail: true, radar: true,
             seats: [[-0.95, 0.6], [0.95, 0.6], [-0.95, 1.7], [0.95, 1.7], [-0.95, 2.8], [0.95, 2.8], [0, 1.2], [0, 2.4], [0, 3.4]] },
  hover:   { w: 1.6,  stern: 3.2, bow: 3.0, skirt: true, blunt: true, cabin: { w: 1.7, h: 1.0, d: 1.6, z: -0.9 }, fan: true,
             seats: [[-0.95, 0.5], [0.95, 0.5], [0, 0.6], [-0.95, -0.4], [0.95, -0.4], [-0.95, 1.4], [0.95, 1.4], [0, 1.4]] },
};

function hullShape(sx, stern, bow, blunt) {
  const s = new THREE.Shape();
  s.moveTo(-sx, -stern); s.lineTo(sx, -stern); s.lineTo(sx * 1.04, bow * 0.1);
  if (blunt) { s.quadraticCurveTo(sx * 1.02, bow * 0.9, sx * 0.55, bow); s.lineTo(-sx * 0.55, bow); s.quadraticCurveTo(-sx * 1.02, bow * 0.9, -sx * 1.04, bow * 0.1); }
  else { s.quadraticCurveTo(sx * 0.9, bow * 0.75, 0, bow); s.quadraticCurveTo(-sx * 0.9, bow * 0.75, -sx * 1.04, bow * 0.1); }
  s.closePath(); return s;
}

function stickerTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  if (kind === 'cross') { x.fillStyle = '#fff'; x.fillRect(4, 4, 56, 56); x.fillStyle = '#e63946'; x.fillRect(26, 10, 12, 44); x.fillRect(10, 26, 44, 12); }
  else if (kind === 'star') { x.fillStyle = '#ffd23f'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 29, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); }
  else if (kind === 'flame') { for (const [c, k] of [['#e63946', 1], ['#ff9f1c', 0.7], ['#ffe14d', 0.4]]) { x.fillStyle = c; x.beginPath(); x.moveTo(2, 32); for (let i = 0; i <= 6; i++) x.lineTo(8 + i * 9 * k + (i % 2 ? 6 : 0), 32 + (i % 2 ? -1 : 1) * (22 - i * 3) * k); x.lineTo(2, 32); x.fill(); } }
  else if (kind === 'teeth') { x.fillStyle = '#c1121f'; x.fillRect(0, 16, 64, 32); x.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(i * 11, 16); x.lineTo(i * 11 + 5.5, 30); x.lineTo(i * 11 + 11, 16); x.fill(); x.beginPath(); x.moveTo(i * 11, 48); x.lineTo(i * 11 + 5.5, 34); x.lineTo(i * 11 + 11, 48); x.fill(); } }
  else if (kind === 'flake') { x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a); x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + c * 27, 32 + s * 27); x.stroke(); for (const d of [-0.6, 0.6]) { x.beginPath(); x.moveTo(32 + c * 17, 32 + s * 17); x.lineTo(32 + c * 17 + Math.cos(a + d) * 9, 32 + s * 17 + Math.sin(a + d) * 9); x.stroke(); } } }
  else if (kind === 'n94') { x.fillStyle = '#fff'; x.font = 'bold 46px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#0d1b24'; x.strokeText('94', 32, 34); x.fillText('94', 32, 34); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Construit le modèle d'un bateau. Renvoie le groupe et les éléments animés.
function buildModel(id, cos) {
  const M = MODELS[id] || MODELS.zodiac, g = new THREE.Group(), anim = { motors: [], props: [], spin: [], flag: null };
  const paint = COSMETICS.paint.items[cos.paint].color, hullCol = COSMETICS.hull.items[cos.hull].color;
  const accent = std(paint, { roughness: 0.55 }), white = std(0xf4f4f0), dark = std(0x22282d), glass = std(0x16384a, { roughness: 0.15, metalness: 0.3 }), metal = std(0xbfc5c9);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const { w, stern, bow } = M;

  // Coque et pont
  const hullGeo = new THREE.ExtrudeGeometry(hullShape(w, stern, bow, M.blunt), { depth: M.skirt ? 0.5 : 0.8, bevelEnabled: false, curveSegments: 6 });
  hullGeo.rotateX(-Math.PI / 2); hullGeo.translate(0, M.skirt ? 0.0 : -0.3, 0);
  if (!M.skirt) { const hp = hullGeo.attributes.position; for (let i = 0; i < hp.count; i++) if (hp.getY(i) < 0) hp.setX(i, hp.getX(i) * (M.blunt ? 0.8 : 0.55)); hullGeo.computeVertexNormals(); }
  add(hullGeo, std(hullCol));
  const deckGeo = new THREE.ExtrudeGeometry(hullShape(w * 0.92, stern - 0.1, bow - 0.3, M.blunt), { depth: 0.06, bevelEnabled: false, curveSegments: 6 });
  deckGeo.rotateX(-Math.PI / 2); deckGeo.translate(0, DECK_Y - 0.06, 0); add(deckGeo, std(0xd9dde0));

  if (M.tubes) {                                          // boudins gonflables
    const y = 0.55, c = new THREE.CatmullRomCurve3([[-1.12, y, stern], [-1.2, y, 1], [-1.15, y + 0.02, -1], [-0.75, y + 0.07, -2.5], [0, y + 0.13, -bow - 0.15],
      [0.75, y + 0.07, -2.5], [1.15, y + 0.02, -1], [1.2, y, 1], [1.12, y, stern]].map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(c, 40, 0.34, 8, false), accent);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.34, 8, 6), accent, s * 1.12, y, stern);
    add(new THREE.BoxGeometry(1.5, 0.12, 0.4), accent, 0, DECK_Y + 0.12, -0.45);
  }
  if (M.stripe) {                                         // liston et pavois peints
    const sg = new THREE.ExtrudeGeometry(hullShape(w * 1.03, stern + 0.02, bow + 0.05, M.blunt), { depth: 0.2, bevelEnabled: false, curveSegments: 6 });
    sg.rotateX(-Math.PI / 2); sg.translate(0, 0.42, 0); add(sg, accent);
  }
  if (M.skirt) {                                          // jupe de l'aéroglisseur
    const sk = new THREE.ExtrudeGeometry(hullShape(w * 1.14, stern + 0.25, bow + 0.3, true), { depth: 0.5, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 2, curveSegments: 6 });
    sk.rotateX(-Math.PI / 2); sk.translate(0, -0.42, 0); add(sk, std(0x1b1f24, { roughness: 0.9 }));
    const st = new THREE.ExtrudeGeometry(hullShape(w * 1.05, stern + 0.1, bow + 0.12, true), { depth: 0.16, bevelEnabled: false, curveSegments: 6 });
    st.rotateX(-Math.PI / 2); st.translate(0, 0.38, 0); add(st, accent);
  }
  if (!M.tubes) add(new THREE.BoxGeometry(w * 1.9, 0.6, 0.14), std(hullCol), 0, 0.4, stern);

  // Cabine / console
  const C = M.cabin, cy = DECK_Y + C.h / 2;
  add(new THREE.BoxGeometry(C.w, C.h, C.d), white, 0, cy, C.z);
  if (C.open) {
    const wind = add(new THREE.BoxGeometry(C.w * 0.96, 0.55, 0.05), std(0x16384a, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.75 }), 0, DECK_Y + 1.1, C.z - 0.33); wind.rotation.x = 0.3;
    for (const sx of [-0.62, 0.62]) for (const sz of [C.z - 0.5, C.z + 0.6]) add(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 5), metal, sx, DECK_Y + 0.78, sz);
    add(new THREE.BoxGeometry(1.5, 0.07, 1.4), white, 0, DECK_Y + 1.57, C.z + 0.05); add(new THREE.BoxGeometry(1.5, 0.08, 0.2), accent, 0, DECK_Y + 1.58, C.z - 0.63);
  } else if (C.low) {
    const wind = add(new THREE.BoxGeometry(C.w * 1.02, 0.5, 0.06), glass, 0, cy + 0.42, C.z - C.d / 2 + 0.05); wind.rotation.x = 0.7;
  } else {
    add(new THREE.BoxGeometry(C.w * 1.02, C.h * 0.34, C.d * 0.94), glass, 0, cy + C.h * 0.18, C.z - 0.02);
    add(new THREE.BoxGeometry(C.w * 1.08, 0.1, C.d * 1.08), accent, 0, DECK_Y + C.h + 0.05, C.z);
  }
  const roofY = C.open ? DECK_Y + 1.62 : DECK_Y + C.h + 0.1;

  // Gyrophare (couleur selon l'équipement)
  const beaconCol = cos.gear === 'blue' ? 0x2a7de1 : 0xff7a1a;
  anim.beacon = add(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8), new THREE.MeshStandardMaterial({ color: beaconCol, emissive: beaconCol }), 0, roofY + 0.1, C.z - (C.open ? 0.25 : C.d * 0.3)); anim.beacon.userData.dyn = true;
  if (M.radar) { anim.radar = add(new THREE.BoxGeometry(0.7, 0.08, 0.14), white, 0, roofY + 0.12, C.z + (C.open ? 0.35 : C.d * 0.2)); anim.radar.userData.dyn = true; }
  if (M.mast) { add(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), metal, 0, roofY + 1.2, C.z + 0.6); add(new THREE.BoxGeometry(1.4, 0.06, 0.06), metal, 0, roofY + 1.9, C.z + 0.6); add(new THREE.SphereGeometry(0.22, 8, 6), white, 0, roofY + 2.5, C.z + 0.6); }
  if (M.rail) for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.04, 0.04, stern + bow * 0.5), metal, s * w * 0.95, DECK_Y + 0.62, (stern - bow * 0.5) / 2); for (let z = -bow * 0.5; z <= stern; z += 1.4) add(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 4), metal, s * w * 0.95, DECK_Y + 0.31, z); }
  if (M.spoiler) { add(new THREE.BoxGeometry(w * 1.9, 0.07, 0.5), accent, 0, DECK_Y + 0.75, stern - 0.4); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.5, 0.4), dark, s * w * 0.8, DECK_Y + 0.5, stern - 0.4); }
  if (M.crane) { add(new THREE.CylinderGeometry(0.16, 0.2, 2.2, 6), accent, 0, DECK_Y + 1.1, stern - 0.6); const arm = add(new THREE.BoxGeometry(0.16, 0.16, 2.6), accent, 0, DECK_Y + 2.1, stern - 1.7); arm.rotation.x = 0.25; add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), dark, 0, DECK_Y + 1.35, stern - 2.9); }
  if (M.fan) {                                            // hélice carénée de l'aéroglisseur
    const z = stern - 0.7, y = DECK_Y + 1.25;
    const duct = add(new THREE.TorusGeometry(1.05, 0.16, 8, 20), accent, 0, y, z);
    const hub = new THREE.Group(); hub.position.set(0, y, z); hub.userData.dyn = true; g.add(hub);
    for (let i = 0; i < 4; i++) { const piv = new THREE.Group(); piv.rotation.z = i * Math.PI / 2; const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.04), metal); b.position.x = 0.5; piv.add(b); hub.add(piv); }
    anim.spin.push(hub); duct.castShadow = true;
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 1.1, 0.12), dark, s * 0.75, DECK_Y + 0.55, z);
    anim.rudders = [-1, 1].map(s => { const r = add(new THREE.BoxGeometry(0.05, 1.5, 0.7), white, s * 0.45, y, z + 0.6); r.userData.dyn = true; return r; });
  }
  for (let i = 0; i < (M.motors || 0); i++) {             // moteurs hors-bord
    const mg = new THREE.Group(); mg.position.set(M.motors === 2 ? (i ? 0.45 : -0.45) : 0, 0.55, stern + 0.2); mg.userData.dyn = true; g.add(mg); anim.motors.push(mg);
    add(new THREE.BoxGeometry(0.5, 0.55, 0.62), dark, 0, 0.42, 0.18, mg); add(new THREE.BoxGeometry(0.42, 0.1, 0.5), accent, 0, 0.72, 0.18, mg); add(new THREE.BoxGeometry(0.16, 1.0, 0.22), dark, 0, -0.3, 0.22, mg);
    const prop = new THREE.Group(); prop.position.set(0, -0.72, 0.4); mg.add(prop); anim.props.push(prop);
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.03), std(0x9aa3a8)); b.position.x = 0.14; const piv = new THREE.Group(); piv.rotation.z = k * 2.094; piv.add(b); prop.add(piv); }
  }

  // Cosmétiques : autocollant sur les flancs de la cabine, équipements
  if (cos.sticker !== 'none') {
    const mat = new THREE.MeshBasicMaterial({ map: stickerTexture(cos.sticker), transparent: true }), size = Math.min(C.h, C.d) * 0.8;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); p.position.set(s * (C.w / 2 + 0.02), cy - (C.open || C.low ? 0 : C.h * 0.2), C.z); p.rotation.y = s * Math.PI / 2; g.add(p); }
  }
  if (cos.gear === 'flag') { add(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 4), metal, w * 0.7, DECK_Y + 0.9, stern - 0.2); anim.flag = add(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: paint, side: THREE.DoubleSide }), w * 0.7, DECK_Y + 1.5, stern + 0.25); anim.flag.rotation.y = Math.PI / 2; }
  if (cos.gear === 'spot') { add(new THREE.BoxGeometry(0.3, 0.26, 0.3), dark, 0, roofY + 0.18, C.z - (C.open ? 0.6 : C.d * 0.45)); add(new THREE.CircleGeometry(0.12, 12), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }), 0, roofY + 0.18, C.z - (C.open ? 0.6 : C.d * 0.45) - 0.16).rotation.y = Math.PI; }
  if (cos.gear === 'tree') { const tx = w * 0.7, tz = stern - 0.2; add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 5), std(0x6b4423), tx, DECK_Y + 0.15, tz); [0.34, 0.26, 0.17].forEach((rad, i) => add(new THREE.ConeGeometry(rad, 0.42, 7), std(0x1f7a3a), tx, DECK_Y + 0.5 + i * 0.27, tz)); add(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffe14d }), tx, DECK_Y + 1.3, tz); [[0.2, 0.45, 0xff3b30], [-0.16, 0.7, 0x4da3ff], [0.1, 0.95, 0xffe14d], [-0.2, 0.42, 0xffe14d], [0.14, 0.68, 0xff3b30]].forEach(([dx, dy, c]) => add(new THREE.SphereGeometry(0.045, 5, 4), new THREE.MeshBasicMaterial({ color: c }), tx + dx, DECK_Y + dy, tz + (dx > 0 ? 0.12 : -0.12))); }
  if (cos.gear === 'ring') for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(0.24, 0.07, 6, 12), std(0xe63946), s * (C.w / 2 + 0.06), cy, C.z + (C.open ? 0 : C.d * 0.3)); r.rotation.y = Math.PI / 2; }

  // Flamme du turbo
  anim.flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.8, 8), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.85 }));
  anim.flame.rotation.x = Math.PI / 2; anim.flame.position.set(0, 0.5, stern + 1.3); anim.flame.visible = false; g.add(anim.flame);
  if (anim.flag) anim.flag.userData.dyn = true;
  mergeStatic(g);                                       // coque, pont, cabine, rambardes : un seul appel de dessin
  return { g, anim, M };
}

export function createBoatView(scene) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; scene.add(g);
  let model = null, key = '';
  const v3 = new THREE.Vector3();

  const view = {
    group: g, sternZ: 3, bowZ: -2.55, id: 'zodiac',
    // Change de bateau ou d'apparence (reconstruit le modèle uniquement si nécessaire).
    setModel(id, cosmetics = DEFAULT_COSMETICS) {
      const cos = { ...DEFAULT_COSMETICS, ...cosmetics }, k = id + JSON.stringify(cos);
      if (k === key) return;
      key = k;
      if (model) { model.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); g.remove(model.g); }
      model = buildModel(id, cos); g.add(model.g);
      view.id = id; view.sternZ = model.M.stern; view.bowZ = -model.M.bow + 0.5;
    },
    update(boat, t, dt, running) {
      const fx = -Math.sin(boat.h), fz = -Math.cos(boat.h), rx = Math.cos(boat.h), rz = -Math.sin(boat.h), a = model.anim, hover = boat.spec && boat.spec.hover;
      const sr = clamp(boat.vf / 24, -0.4, 1), L = model.M.bow * 0.8, W = model.M.w * 1.2;
      // flottabilité : la coque suit la surface en quatre points ; un bateau stable roule moins
      const hf = waveHeight(boat.x + fx * L, boat.z + fz * L, t), hb = waveHeight(boat.x - fx * L, boat.z - fz * L, t);
      const hl = waveHeight(boat.x - rx * W, boat.z - rz * W, t), hr = waveHeight(boat.x + rx * W, boat.z + rz * W, t);
      const calm = boat.spec ? 1.4 - boat.spec.stab : 1;
      const sink = boat.hull <= 0 ? Math.min(1.8, (view._sink = (view._sink || 0) + dt * 0.5)) : (view._sink = 0);
      const ak = boat.air > 0 ? 1 - boat.air / boat.airT : 0, jump = boat.air > 0 ? 4 * 2.4 * ak * (1 - ak) : 0;      // parabole du saut
      const lift = boat.lift > 0 ? Math.sin(boat.lift * Math.PI) * 0.9 * calm : 0;                                 // franchissement d'une vague
      g.position.set(boat.x, (hf + hb + hl + hr) * 0.25 + Math.abs(sr) * 0.06 + (hover ? 0.28 + Math.sin(t * 9) * 0.015 : 0) - sink + jump + lift, boat.z);
      g.rotation.set((hf - hb) / (2 * L) * calm + sr * 0.075 + (boat.thr - sr) * 0.03 - sink * 0.25 + (boat.air > 0 ? (0.5 - ak) * 0.7 : 0) + lift * 0.25, boat.h,
                     (hr - hl) / (2 * W) * calm + boat.st * 0.2 * Math.abs(sr) * (hover ? -0.6 : 1) + sink * 0.3);
      for (const m of a.motors) m.rotation.y = -boat.st * 0.5;
      const rpm = (running ? 6 + Math.abs(boat.thr) * 40 : 2) * dt;
      for (const p of a.props) p.rotation.z += rpm;
      for (const s of a.spin) s.rotation.z += rpm * 1.3;
      if (a.rudders) for (const r of a.rudders) r.rotation.y = -boat.st * 0.5;
      if (a.radar) a.radar.rotation.y = t * 2.5;
      if (a.flag) a.flag.rotation.y = Math.PI / 2 + Math.sin(t * 6) * 0.25;
      a.beacon.material.emissiveIntensity = Math.sin(t * 9) > 0 ? 2.2 : 0.15;
      a.flame.visible = boat.boost > 0; if (a.flame.visible) a.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
    },
    seatWorld(i, out) { const s = model.M.seats[Math.min(i, model.M.seats.length - 1)]; return g.localToWorld(out.set(s[0], DECK_Y + 0.12, s[1])); },
    sternWorld(out) { return g.localToWorld(out.set(0, 0.75, view.sternZ)); },
  };
  view.setModel('zodiac');
  return view;
}
