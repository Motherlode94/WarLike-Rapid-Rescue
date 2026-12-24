// Naufragés : personnages humanoïdes variés (peau, vêtements, cheveux, chapeau) et
// animations selon l'état — appel au secours, récupération, assis à bord, remorqué
// sur une bouée, débarquement puis joie sur le ponton.
import * as THREE from '../three.js';
import { dockSlot } from '../world/worldgen.js';
import { waveHeight } from '../water/water.js';
import { mergeStatic } from '../rendering/merge.js';

const SKIN = [0xf6d3b3, 0xe8b88a, 0xc98f5e, 0x9a6540, 0x6b4428];
const SHIRT = [0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xffffff, 0x8e5bd6, 0xffd166, 0x3a86ff];
const PANTS = [0x2b3a55, 0x4a4e69, 0x6b705c, 0x333333];
const HAIR = [0x2b1b12, 0x5a3825, 0xb8860b, 0x8d8d8d, 0x111111];
const mats = new Map();
const mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8 })); return mats.get(c); };
const GEO = {
  torso: new THREE.BoxGeometry(0.46, 0.58, 0.28), head: new THREE.SphereGeometry(0.2, 10, 8),
  hair: new THREE.SphereGeometry(0.215, 10, 6, 0, 6.283, 0, 1.5), hat: new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10),
  hatTop: new THREE.CylinderGeometry(0.17, 0.19, 0.14, 10), arm: new THREE.BoxGeometry(0.13, 0.52, 0.13),
  leg: new THREE.BoxGeometry(0.17, 0.6, 0.17), ring: new THREE.TorusGeometry(0.62, 0.2, 8, 16),
  mark: new THREE.ConeGeometry(0.42, 0.85, 4), pulse: new THREE.RingGeometry(0.85, 1.0, 24), hand: new THREE.SphereGeometry(0.08, 6, 5),
};
for (const k in GEO) GEO[k].userData.shared = true;      // géométries partagées : jamais libérées par une fusion
const markMat = new THREE.MeshBasicMaterial({ color: 0xffe14d, fog: false });
const sosMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, fog: false });
const ease = t => t * t * (3 - 2 * t);

function buildHuman(look, santa = false) {
  const g = new THREE.Group();          // origine au bassin
  const part = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const skin = mat(SKIN[look.skin]), shirt = mat(SHIRT[look.shirt]), pants = mat(PANTS[look.pants]);
  // Corps (torse, tête, cheveux ou chapeau) fusionné en un seul maillage ; chaque bras (manche et main) aussi.
  const body = new THREE.Group(); g.add(body);
  part(GEO.torso, shirt, 0, 0.3, 0, body); part(GEO.head, skin, 0, 0.8, 0, body);
  if (santa) { part(new THREE.CylinderGeometry(0.235, 0.235, 0.09, 10), mat(0xffffff), 0, 0.93, 0, body); part(new THREE.ConeGeometry(0.21, 0.4, 10), mat(0xd62839), 0, 1.16, 0, body).rotation.x = -0.25; part(new THREE.SphereGeometry(0.07, 6, 5), mat(0xffffff), 0, 1.33, 0.07, body); }
  else if (look.hat) { part(GEO.hat, mat(0xe9d8a6), 0, 0.93, 0, body); part(GEO.hatTop, mat(0xe9d8a6), 0, 1.0, 0, body); }
  else part(GEO.hair, mat(HAIR[look.hair]), 0, 0.82, -0.01, body);
  mergeStatic(body);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.3, 0.55, 0); part(GEO.arm, shirt, 0, -0.24, 0, a); part(GEO.hand, skin, 0, -0.52, 0, a); mergeStatic(a); g.add(a); arms.push(a);
    const l = new THREE.Group(); l.position.set(s * 0.12, 0, 0); part(GEO.leg, pants, 0, -0.3, 0, l); g.add(l); legs.push(l);
  }
  g.scale.setScalar(look.scale);
  return { g, arms, legs };
}

export function createSurvivorViews(scene, sim) {
  const root = new THREE.Group(); scene.add(root);
  const v3 = new THREE.Vector3();
  const views = sim.survivors.map((s, i) => {
    const h = buildHuman(s.look, sim.level.theme === 'snow' && i % 2 === 0); root.add(h.g);
    const ring = new THREE.Mesh(GEO.ring, mat(i % 2 ? 0xe63946 : 0xff7a1a)); ring.rotation.x = Math.PI / 2; ring.castShadow = true; root.add(ring);
    const mark = new THREE.Mesh(GEO.mark, s.urgent ? sosMat : markMat); mark.rotation.x = Math.PI; root.add(mark);
    const pulse = new THREE.Mesh(GEO.pulse, new THREE.MeshBasicMaterial({ color: s.urgent ? 0xff3b30 : 0xffe14d, transparent: true, opacity: 0.6, depthWrite: false }));
    pulse.rotation.x = -Math.PI / 2; pulse.renderOrder = 2; root.add(pulse);
    return { ...h, ring, mark, pulse, yaw: s.phase };
  });

  return {
    root,
    update(boat, boatView, t, dt, cull = 1e9) {
      for (let i = 0; i < views.length; i++) {
        const s = sim.survivors[i], v = views[i], g = v.g, w = Math.sin(t * 7 + s.phase), k = ease(s.anim);
        const [aL, aR] = v.arms, [lL, lR] = v.legs;
        const inWater = s.state === 'water';
        // Masquage par la distance : au-delà du brouillard, un naufragé ne coûte plus aucun appel de dessin.
        const far = Math.abs(s.z - boat.z) > cull && s.state !== 'aboard';
        g.visible = s.state !== 'gone' && !far;
        if (far) { v.mark.visible = v.pulse.visible = v.ring.visible = false; continue; }
        v.mark.visible = inWater && !s.hidden; v.pulse.visible = inWater && !s.hold && !s.hidden; v.ring.visible = s.state === 'towed';
        if (!g.visible) continue;
        aL.rotation.set(0, 0, 0); aR.rotation.set(0, 0, 0); lL.rotation.set(0, 0, 0); lR.rotation.set(0, 0, 0);
        g.rotation.set(0, 0, 0);

        if (inWater) {                                   // nage sur place et appelle au secours
          const wy = waveHeight(s.x, s.z, t);
          // dans l'eau, debout sur un toit, ou assis sur un radeau
          g.position.set(s.x, s.hold ? 2.05 : s.drift ? wy + 0.42 : wy - 0.42 + Math.sin(t * 2.4 + s.phase) * 0.06, s.z);
          v.yaw += Math.atan2(Math.sin(Math.atan2(boat.x - s.x, boat.z - s.z) - v.yaw), Math.cos(Math.atan2(boat.x - s.x, boat.z - s.z) - v.yaw)) * Math.min(1, 3 * dt);
          g.rotation.y = v.yaw;
          aL.rotation.z = -2.6 + w * 0.45; aR.rotation.z = 2.6 + Math.sin(t * 7 + s.phase + 1.4) * 0.45;   // bras levés qui s'agitent
          if (s.drift) lL.rotation.x = lR.rotation.x = 1.45; else if (!s.hold) { lL.rotation.x = w * 0.5; lR.rotation.x = -w * 0.5; }
          const blink = s.urgent && s.started ? Math.sin(t * (6 + (s.urgent - s.timer))) > -0.2 : true;        // la balise clignote de plus en plus vite
          v.mark.visible = blink; v.mark.scale.setScalar(s.urgent ? 1.5 : 1);
          v.mark.position.set(s.x, (s.hold ? 5 : 2.9) + Math.sin(t * 4 + s.phase) * 0.25, s.z); v.mark.rotation.y = t * 2;
          const pk = (t * 0.8 + s.phase) % 1; v.pulse.position.set(s.x, 0.14, s.z); v.pulse.scale.setScalar(1 + pk * 2.2); v.pulse.material.opacity = (1 - pk) * 0.7;
        } else if (s.state === 'aboard') {               // hissé à bord puis assis
          boatView.seatWorld(s.seat, v3);
          const x = s.fromX + (v3.x - s.fromX) * k, z = s.fromZ + (v3.z - s.fromZ) * k;
          g.position.set(x, -0.4 + (v3.y + 0.4) * k + Math.sin(k * Math.PI) * 1.1, z);
          g.rotation.y = boat.h;                         // assis face à l'avant
          const sit = k;
          lL.rotation.x = lR.rotation.x = 1.45 * sit;
          aL.rotation.z = -0.25 - (1 - k) * 2; aR.rotation.z = 0.25 + (1 - k) * 2;
          aL.rotation.x = aR.rotation.x = 0.5 * sit;
        } else if (s.state === 'towed') {                // accroché à sa bouée, battements de jambes
          const wy = waveHeight(s.x, s.z, t);
          const sp = Math.hypot(s.vx, s.vz), yaw = sp > 0.5 ? Math.atan2(s.vx, s.vz) : v.yaw; v.yaw = yaw;
          g.position.set(s.x, wy - 0.38, s.z); g.rotation.y = yaw; g.rotation.x = Math.min(0.5, sp * 0.03);
          aL.rotation.z = -1.75; aR.rotation.z = 1.75;
          lL.rotation.x = 0.9 + Math.sin(t * 12 + s.phase) * 0.4; lR.rotation.x = 0.9 - Math.sin(t * 12 + s.phase) * 0.4;
          v.ring.position.set(s.x, wy + 0.12, s.z); v.ring.rotation.z = Math.sin(t * 2 + s.phase) * 0.08;
        } else {                                         // débarqué : saute sur le ponton et fait la fête
          const p = dockSlot(s.zone, s.slot), y1 = 1.5;
          g.position.set(s.fromX + (p.x - s.fromX) * k, 0.3 + (y1 - 0.3) * k + Math.sin(k * Math.PI) * 2.2 + (k >= 1 ? Math.abs(Math.sin(t * 6 + s.phase)) * 0.18 : 0), s.fromZ + (p.z - s.fromZ) * k);
          g.rotation.y = s.zone.dock.along === 'z' ? -Math.PI / 2 : 0;
          aL.rotation.z = -2.7 + w * 0.3; aR.rotation.z = 2.7 - w * 0.3;
        }
      }
    },
    dispose() { for (const v of views) v.pulse.material.dispose(); root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); scene.remove(root); },
  };
}
