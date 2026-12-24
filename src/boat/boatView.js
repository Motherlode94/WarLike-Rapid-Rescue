// Modèle du bateau de secours (semi-rigide) et animation : flottabilité visuelle,
// inclinaison en virage, cabrage à l'accélération, moteur hors-bord animé.
import * as THREE from '../three.js';
import { waveHeight } from '../water/water.js';
import { clamp } from '../core/config.js';

// Places des survivants, en coordonnées locales du bateau (l'avant est vers -z).
export const SEATS_LOCAL = [[-0.52, 0.62, -0.7], [0.52, 0.62, -0.7], [0, 0.62, -1.9], [-0.6, 0.62, 0.15], [0.6, 0.62, 0.15]];
export const DECK_Y = 0.5;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, ...o });

function hullShape(sx, len, bow) {
  const s = new THREE.Shape();
  s.moveTo(-sx, -len); s.lineTo(sx, -len); s.lineTo(sx * 1.04, 0.2); s.quadraticCurveTo(sx * 0.9, bow * 0.75, 0, bow);
  s.quadraticCurveTo(-sx * 0.9, bow * 0.75, -sx * 1.04, 0.2); s.closePath(); return s;
}

export function createBoatView(scene) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; scene.add(g);
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };

  // Coque en V
  const hullGeo = new THREE.ExtrudeGeometry(hullShape(1.0, 2.9, 3.1), { depth: 0.8, bevelEnabled: false, curveSegments: 6 });
  hullGeo.rotateX(-Math.PI / 2); hullGeo.translate(0, -0.3, 0);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) if (hp.getY(i) < 0) hp.setX(i, hp.getX(i) * 0.55);     // carène resserrée
  hullGeo.computeVertexNormals();
  add(hullGeo, std(0x1c2f3d));
  // Pont
  const deckGeo = new THREE.ExtrudeGeometry(hullShape(0.92, 2.8, 2.8), { depth: 0.06, bevelEnabled: false, curveSegments: 6 });
  deckGeo.rotateX(-Math.PI / 2); deckGeo.translate(0, DECK_Y - 0.06, 0);
  add(deckGeo, std(0xd9dde0));
  // Boudins gonflables
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 0.55, 2.95), new THREE.Vector3(-1.2, 0.55, 1.0), new THREE.Vector3(-1.15, 0.57, -1.0),
    new THREE.Vector3(-0.75, 0.62, -2.5), new THREE.Vector3(0, 0.68, -3.25), new THREE.Vector3(0.75, 0.62, -2.5),
    new THREE.Vector3(1.15, 0.57, -1.0), new THREE.Vector3(1.2, 0.55, 1.0), new THREE.Vector3(1.12, 0.55, 2.95),
  ]);
  add(new THREE.TubeGeometry(curve, 40, 0.34, 8, false), std(0xff6a00, { roughness: 0.55 }));
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.34, 8, 6), std(0xff6a00), s * 1.12, 0.55, 2.95);
  // Bande réfléchissante et tableau arrière
  add(new THREE.BoxGeometry(2.0, 0.7, 0.14), std(0x1c2f3d), 0, 0.42, 2.95);
  // Console de pilotage, pare-brise, toit
  add(new THREE.BoxGeometry(1.15, 0.85, 0.8), std(0xf4f4f0), 0, DECK_Y + 0.42, 1.25);
  const wind = add(new THREE.BoxGeometry(1.1, 0.55, 0.05), std(0x16384a, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.75 }), 0, DECK_Y + 1.1, 0.92);
  wind.rotation.x = 0.3;
  for (const sx of [-0.62, 0.62]) for (const sz of [0.75, 1.85]) add(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 5), std(0xbfc5c9), sx, DECK_Y + 0.78, sz);
  add(new THREE.BoxGeometry(1.5, 0.07, 1.4), std(0xf4f4f0), 0, DECK_Y + 1.57, 1.3);
  add(new THREE.BoxGeometry(1.5, 0.08, 0.2), std(0xff6a00), 0, DECK_Y + 1.58, 0.62);
  // Gyrophare, radar, antenne, bouée couronne
  const beacon = add(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5500 }), 0, DECK_Y + 1.72, 1.0);
  const radar = add(new THREE.BoxGeometry(0.7, 0.08, 0.14), std(0xffffff), 0, DECK_Y + 1.74, 1.6);
  add(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 4), std(0x222222), 0.6, DECK_Y + 2.2, 1.85);
  const ring = add(new THREE.TorusGeometry(0.24, 0.07, 6, 12), std(0xe63946), 0.62, DECK_Y + 0.5, 1.25); ring.rotation.y = Math.PI / 2;
  // Banc avant
  add(new THREE.BoxGeometry(1.5, 0.12, 0.4), std(0xff6a00), 0, DECK_Y + 0.12, -0.45);
  // Moteur hors-bord
  const motor = new THREE.Group(); motor.position.set(0, 0.55, 3.15); g.add(motor);
  const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; motor.add(m); return m; };
  mk(new THREE.BoxGeometry(0.5, 0.55, 0.62), std(0x22282d), 0, 0.42, 0.18);
  mk(new THREE.BoxGeometry(0.42, 0.1, 0.5), std(0xff6a00), 0, 0.72, 0.18);
  mk(new THREE.BoxGeometry(0.16, 1.0, 0.22), std(0x2c3338), 0, -0.3, 0.22);
  const prop = new THREE.Group(); prop.position.set(0, -0.72, 0.4); motor.add(prop);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.03), std(0x9aa3a8)); b.position.x = 0.14; const piv = new THREE.Group(); piv.rotation.z = i * 2.094; piv.add(b); prop.add(piv); }

  // Flamme du turbo
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.85 }));
  flame.rotation.x = Math.PI / 2; flame.position.set(0, 0.5, 4.3); flame.visible = false; g.add(flame);

  const view = {
    group: g,
    update(boat, t, dt, running) {
      const fx = -Math.sin(boat.h), fz = -Math.cos(boat.h), rx = Math.cos(boat.h), rz = -Math.sin(boat.h);
      const sr = clamp(boat.vf / 24, -0.4, 1);
      // flottabilité : la coque suit la surface en trois points
      const hf = waveHeight(boat.x + fx * 2.5, boat.z + fz * 2.5, t), hb = waveHeight(boat.x - fx * 2.5, boat.z - fz * 2.5, t);
      const hl = waveHeight(boat.x - rx * 1.2, boat.z - rz * 1.2, t), hr = waveHeight(boat.x + rx * 1.2, boat.z + rz * 1.2, t);
      const sink = boat.hull <= 0 ? Math.min(1.6, (view._sink = (view._sink || 0) + dt * 0.5)) : (view._sink = 0);
      const ak = boat.air > 0 ? 1 - boat.air / boat.airT : 0, jump = boat.air > 0 ? 4 * 2.4 * ak * (1 - ak) : 0;      // parabole du saut
      const lift = boat.lift > 0 ? Math.sin(boat.lift * Math.PI) * 0.9 : 0;                                        // franchissement d'une vague
      g.position.set(boat.x, (hf + hb + hl + hr) * 0.25 + Math.abs(sr) * 0.06 - sink + jump + lift, boat.z);
      g.rotation.set((hf - hb) / 5 + sr * 0.075 + (boat.thr - sr) * 0.03 - sink * 0.25 + (boat.air > 0 ? (0.5 - ak) * 0.7 : 0) + lift * 0.25, boat.h, (hr - hl) / 2.4 + boat.st * 0.2 * Math.abs(sr) + sink * 0.3);
      motor.rotation.y = -boat.st * 0.5;
      prop.rotation.z += (running ? 6 + Math.abs(boat.thr) * 40 : 0) * dt;
      radar.rotation.y = t * 2.5;
      flame.visible = boat.boost > 0; if (flame.visible) flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
      beacon.material.emissiveIntensity = Math.sin(t * 9) > 0 ? 2.2 : 0.15;
    },
    seatWorld(i, out) { return g.localToWorld(out.set(SEATS_LOCAL[i][0], SEATS_LOCAL[i][1], SEATS_LOCAL[i][2])); },
  };
  return view;
}
