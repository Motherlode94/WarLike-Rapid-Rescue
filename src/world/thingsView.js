// Rendu des mécaniques de niveau (voir levels.js et thingsSim.js) : ponts, toits,
// écluses, tourbillons, geysers, câbles, voitures, objets, slalom, rafales, foudre,
// tremplins, requins, vagues, pluie.
import * as THREE from '../three.js';
import { mergeStatic } from '../rendering/merge.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...o });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });

function spiralTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const x = cv.getContext('2d'); x.translate(64, 64); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    x.beginPath();
    for (let a = 0; a < 9; a += 0.1) { const r = 4 + a * 6.2, t = a + arm * 2.094; x.lineWidth = 1 + a * 0.5; a ? x.lineTo(Math.cos(t) * r, Math.sin(t) * r) : x.moveTo(Math.cos(t) * r, Math.sin(t) * r); }
    x.stroke();
  }
  return new THREE.CanvasTexture(cv);
}

function dogMesh() {
  const g = new THREE.Group(), fur = std(0xc68642), dark = std(0x5a3b1c);
  const p = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  p(new THREE.BoxGeometry(0.3, 0.3, 0.6), fur, 0, 0.35, 0); p(new THREE.BoxGeometry(0.26, 0.26, 0.28), fur, 0, 0.62, -0.32);
  p(new THREE.BoxGeometry(0.14, 0.12, 0.16), dark, 0, 0.56, -0.5);
  for (const s of [-1, 1]) { p(new THREE.BoxGeometry(0.08, 0.16, 0.06), dark, s * 0.11, 0.8, -0.28); for (const z of [-0.2, 0.2]) p(new THREE.BoxGeometry(0.09, 0.25, 0.09), fur, s * 0.1, 0.12, z); }
  g.userData.tail = p(new THREE.BoxGeometry(0.06, 0.26, 0.06), fur, 0, 0.55, 0.32);
  return g;
}

export function buildThings(sim, boatView, fx, quality) {
  const group = new THREE.Group(), updaters = [], { track, world } = sim;
  const stat = new THREE.Group(), tgs = []; group.add(stat); let cur = group;      // stat : parties immobiles, fusionnées à la fin
  const add = (geo, mat, x, y, z, parent = cur) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const flat = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; cur.add(m); return m; };
  const concrete = std(0x8d9399), wood = std(0x9c6b3f), steel = std(0x4b5560, { metalness: 0.4 });
  let dogsShown = 0; const snowy = sim.level.theme === 'snow', ice = std(0xcfe8f6, { roughness: 0.25 }), snowMat = std(0xffffff);

  for (const th of world.things) {
    // Un groupe par mécanique : masqué en entier quand il est hors de portée de vue.
    cur = new THREE.Group(); cur.userData = { th, z: th.z !== undefined ? th.z : (th.z0 + th.z1) / 2, span: th.z0 !== undefined && th.z === undefined ? (th.z0 - th.z1) / 2 : 0 }; group.add(cur); tgs.push(cur);
    switch (th.type) {
      case 'pillars': {
        for (const x of th.xs) add(new THREE.CylinderGeometry(1.2, 1.35, 20, 10), concrete, x, 7, th.z, stat);
        add(new THREE.BoxGeometry(th.w * 2 + 30, 1.2, 7), concrete, th.c, 16.5, th.z, stat);
        for (const s of [-1, 1]) add(new THREE.BoxGeometry(th.w * 2 + 30, 0.9, 0.3), steel, th.c, 17.5, th.z + s * 3.3, stat);
        break;
      }
      case 'roof': {
        const g = new THREE.Group(); g.position.set(th.x, 0, th.z); g.rotation.y = th.yaw; stat.add(g);
        if (snowy) {                                      // iceberg : le naufragé attend sur le replat
          add(new THREE.CylinderGeometry(1.9, 2.5, 1.5, 7), ice, 0, 0.55, 0, g); add(new THREE.ConeGeometry(1.0, 2.2, 5), ice, 0.9, 2.2, -0.8, g); add(new THREE.CylinderGeometry(1.85, 1.9, 0.14, 7), snowMat, 0, 1.36, 0, g);
        } else if (sim.level.theme === 'port') {          // ponton de service en béton : le docker attend dessus
          add(new THREE.BoxGeometry(3.8, 1.5, 3.8), concrete, 0, 0.62, 0, g); add(new THREE.BoxGeometry(3.9, 0.12, 3.9), std(0xffc928), 0, 1.3, 0, g); add(new THREE.BoxGeometry(1.7, 0.1, 1.7), std(0x8c8c8c), 0, 1.4, 0, g);
          for (const [dx, dz] of [[-1.6, -1.6], [1.6, 1.6]]) add(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 6), steel, dx, 1.62, dz, g); add(new THREE.BoxGeometry(0.5, 1.6, 0.08), steel, 0, 0.6, 1.95, g);
        } else {
        add(new THREE.BoxGeometry(3.6, 1.2, 3.6), std(0xd8cfc0), 0, 0.2, 0, g);
        for (const s of [-1, 1]) { const m = add(new THREE.BoxGeometry(2.3, 0.18, 4), std(0xa8452f), s * 0.95, 1.1, 0, g); m.rotation.z = -s * 0.5; }
        add(new THREE.BoxGeometry(0.5, 0.9, 0.5), std(0x7a3a2a), 1.0, 1.5, -1.0, g);
        add(new THREE.BoxGeometry(1.6, 0.12, 1.6), std(0x8c8c8c), 0, 1.42, 0, g);                 // palier où attend le naufragé
        }
        const zr = sim.rv >= 2 ? 9.5 : 6.6;                 // zone de sauvetage : large avec les règles n° 2
        const zone = flat(new THREE.RingGeometry(zr - 0.45, zr, 48), glow(0xffe14d, 0.8), th.x, 0.14, th.z);
        const fill = flat(new THREE.CircleGeometry(zr - 0.45, 48), glow(0x3ddc84, 0.38), th.x, 0.13, th.z);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 16, 8, 1, true), glow(0xffe14d, 0.22)); beam.position.set(th.x, 9.5, th.z); beam.renderOrder = 6; cur.add(beam);
        const s = sim.survivors[th.survivor] || { state: 'gone', prog: 0 };   // en intervention d'urgence, la personne peut ne pas faire partie des huit retenues
        updaters.push(t => { const on = s.state === 'water'; zone.visible = beam.visible = on; zone.material.opacity = 0.55 + 0.3 * Math.sin(t * 4); fill.visible = on && s.prog > 0.02; fill.scale.setScalar(Math.max(0.01, Math.min(1, s.prog))); });
        break;
      }
      case 'gate': {
        for (const s of [-1, 1]) {                         // murs en entonnoir, puis montant de porte
          const dx = th.w + 3 - th.half, len = Math.hypot(dx, dx * th.slope);
          const wall = add(new THREE.BoxGeometry(len, 3.4, 1.6), concrete, th.x + s * (th.half + dx / 2), 1.2, th.z + dx * th.slope / 2, stat); wall.rotation.y = -s * Math.atan(th.slope);
          add(new THREE.BoxGeometry(1.6, 5.5, 2), concrete, th.x + s * (th.half + 0.8), 2.2, th.z, stat);
        }
        const leaves = [-1, 1].map(s => add(new THREE.BoxGeometry(th.half, 2.6, 0.5), std(0xd9a441, { metalness: 0.3 }), th.x + s * th.half / 2, 1.1, th.z));
        const lamps = [-1, 1].map(s => add(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3ddc84 }), th.x + s * (th.half + 0.8), 5.3, th.z));
        let k = 0;
        updaters.push((t, dt) => {
          k += ((th.closed ? 1 : 0) - k) * Math.min(1, 8 * dt);
          leaves.forEach((m, i) => { const s = i ? 1 : -1; m.position.x = th.x + s * (th.half / 2 + (1 - k) * th.half); });
          const col = th.closed ? 0xff3b30 : th.warn ? (Math.sin(t * 14) > 0 ? 0xffb020 : 0x553300) : 0x3ddc84;
          lamps.forEach(l => l.material.color.set(col));
        });
        break;
      }
      case 'whirl': {
        const m = flat(new THREE.CircleGeometry(th.r, 40), new THREE.MeshBasicMaterial({ map: spiralTexture(), transparent: true, opacity: 0.75, depthWrite: false }), th.x, 0.15, th.z);
        const core = flat(new THREE.CircleGeometry(1.6, 20), glow(0x06202c, 0.55), th.x, 0.16, th.z);
        updaters.push(t => { m.rotation.z = -t * 1.6; core.scale.setScalar(1 + Math.sin(t * 3) * 0.1); });
        break;
      }
      case 'geyser': {
        const bank = th.x - th.dir * 3;
        const pipe = add(new THREE.CylinderGeometry(0.8, 0.8, 3, 10), steel, bank, 0.9, th.z, stat); pipe.rotation.z = Math.PI / 2;
        const jet = new THREE.Mesh(new THREE.ConeGeometry(2.4, 11, 12, 1, true), glow(0xffffff, 0.55)); jet.position.set(bank + th.dir * 6.5, 0.9, th.z); jet.rotation.z = th.dir * Math.PI / 2; jet.renderOrder = 6; cur.add(jet);
        const warn = flat(new THREE.RingGeometry(th.r - 0.4, th.r, 36), glow(0x8fd3ff, 0.5), th.x, 0.14, th.z);
        updaters.push(t => {
          jet.visible = th.active; if (th.active) { jet.scale.set(0.85 + Math.random() * 0.3, 1, 0.85 + Math.random() * 0.3); fx.splash(th.x + th.dir * (Math.random() * 6), th.z + (Math.random() - 0.5) * 3, 1, 3); }
          warn.material.opacity = th.active ? 0.8 : 0.25 + Math.sin(t * 4) * 0.12;
        });
        break;
      }
      case 'spark': {
        const side = Math.sign(th.x - track.cx(th.z)) || 1, px = track.cx(th.z) + side * (track.hw(th.z) + 1);
        const pole = add(new THREE.CylinderGeometry(0.14, 0.18, 9, 6), wood, px, 4, th.z, stat); pole.rotation.z = side * 0.35;
        const pts = [new THREE.Vector3(px - side * 1.5, 8, th.z), new THREE.Vector3((px + th.x) / 2, 3.2, th.z), new THREE.Vector3(th.x, 0.2, th.z)];
        cur.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(...pts).getPoints(12)), new THREE.LineBasicMaterial({ color: 0x111111 })));
        const ring = flat(new THREE.RingGeometry(th.r - 0.35, th.r, 36), glow(0xffe14d, 0.6), th.x, 0.14, th.z);
        const disc = flat(new THREE.CircleGeometry(th.r, 36), glow(0xfff6a0, 0.3), th.x, 0.135, th.z);
        const zap = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 6), 3)), new THREE.LineBasicMaterial({ color: 0xfff6a0 }));
        zap.frustumCulled = false; cur.add(zap);
        updaters.push(t => {
          const soon = !th.active && (sim.time + th.phase) % (th.on + th.off) > th.on + th.off - 0.8;
          disc.visible = zap.visible = th.active; ring.material.opacity = th.active ? 0.95 : soon ? (Math.sin(t * 20) > 0 ? 0.8 : 0.2) : 0.3;
          ring.material.color.set(th.active ? 0xfff6a0 : soon ? 0xffb020 : 0x9a8f4a);
          if (th.active) { const p = zap.geometry.attributes.position; for (let i = 0; i < 32; i++) { const a = Math.random() * 6.283, rr = Math.random() * th.r; p.setXYZ(i, th.x + Math.cos(a) * rr, 0.2 + Math.random() * 1.2, th.z + Math.sin(a) * rr); } p.needsUpdate = true; }
        });
        break;
      }
      case 'car': {
        const g = new THREE.Group(); cur.add(g);
        const col = std([0xb23a48, 0x2f6690, 0xe0b040, 0x5b7a5a, 0xd9d9d9][th.color], { roughness: 0.5 });
        if (th.box) { add(new THREE.BoxGeometry(2.3, 1.5, 4.4), col, 0, 0.2, 0, g); add(new THREE.BoxGeometry(2.34, 0.12, 4.44), steel, 0, 0.95, 0, g); }
        else if (th.debris) { add(new THREE.BoxGeometry(2.6, 0.22, 1.7), wood, 0, 0.1, 0, g); add(new THREE.BoxGeometry(1.1, 0.9, 1.1), std(0xa8452f), 0.5, 0.5, 0.2, g); add(new THREE.BoxGeometry(0.2, 0.2, 3.2), wood, -0.9, 0.2, 0, g).rotation.y = 0.5; }
        else if (th.ice) { add(new THREE.CylinderGeometry(1.75, 1.9, 0.7, 6), ice, 0, 0.1, 0, g); add(new THREE.CylinderGeometry(1.5, 1.75, 0.14, 6), snowMat, 0, 0.5, 0, g); add(new THREE.ConeGeometry(0.6, 1.1, 4), ice, 0.5, 1.0, -0.3, g); }
        else { add(new THREE.BoxGeometry(1.7, 0.7, 3.6), col, 0, 0.1, 0, g); add(new THREE.BoxGeometry(1.5, 0.6, 1.9), std(0x22303a, { roughness: 0.2 }), 0, 0.7, 0.1, g); }
        updaters.push(t => { g.position.set(th.c.x, Math.sin(t * 1.7 + th.phase) * 0.08, th.c.z); g.rotation.set(Math.sin(t * 1.1 + th.phase) * 0.08 * (th.ice ? 0.4 : 1), th.yaw + t * 0.15, Math.sin(t * 0.9) * (th.ice ? 0.04 : 0.1)); g.visible = th.c.x < 1e5; });
        break;
      }
      case 'repair': case 'turbo': case 'dinghy': case 'dog': case 'gift': {
        const g = new THREE.Group(); g.position.set(th.x, 0, th.z); cur.add(g);
        const beamCol = { repair: 0xff5a5a, turbo: 0xffb020, dinghy: 0x8fd3ff, dog: 0xffffff, gift: 0x3ddc84 }[th.type];
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 10, 1, true), glow(beamCol, 0.22)); beam.position.y = 7; beam.renderOrder = 6; g.add(beam);
        const body = new THREE.Group(); g.add(body);
        if (th.type === 'repair') { add(new THREE.BoxGeometry(1.3, 1.0, 1.3), std(0xf4f4f0), 0, 0.5, 0, body); add(new THREE.BoxGeometry(0.9, 0.3, 1.34), std(0xe63946), 0, 0.5, 0, body); add(new THREE.BoxGeometry(0.3, 0.9, 1.34), std(0xe63946), 0, 0.5, 0, body); }
        else if (th.type === 'turbo') { const c = add(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 10), std(0xff7a1a, { metalness: 0.3 }), 0, 0.6, 0, body); c.rotation.z = 0.5; add(new THREE.ConeGeometry(0.3, 0.6, 8), std(0xffe14d), 0.55, 1.3, 0, body).rotation.z = -1.07; }
        else if (th.type === 'dinghy') { add(new THREE.BoxGeometry(1.6, 0.25, 0.5), std(0xff7a1a), 0, 0.5, 0, body); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.5, 0.5), steel, s * 0.6, 0.25, 0, body); add(new THREE.TorusGeometry(0.9, 0.22, 6, 14), std(0xdddddd), 0, 0.15, 0, body).rotation.x = Math.PI / 2; }
        else if (th.type === 'gift') { const wrap = std([0xd62839, 0x2a7de1, 0x2fa36b][Math.abs(Math.round(th.z)) % 3]), ribbon = std(0xffd23f, { emissive: 0x332200 }); add(new THREE.BoxGeometry(1.2, 1.0, 1.2), wrap, 0, 0.6, 0, body); add(new THREE.BoxGeometry(1.24, 1.02, 0.24), ribbon, 0, 0.6, 0, body); add(new THREE.BoxGeometry(0.24, 1.02, 1.24), ribbon, 0, 0.6, 0, body); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.2, 0.06, 5, 10), ribbon, s * 0.2, 1.22, 0, body).rotation.y = Math.PI / 2; }
        else { add(new THREE.BoxGeometry(1.5, 0.3, 1.5), wood, 0, 0.1, 0, body); const d = dogMesh(); d.position.y = 0.25; body.add(d); body.userData.dog = d; }
        updaters.push(t => {
          g.visible = !th.taken;
          if (th.taken) { if (th.type === 'dog' && !th.shown) { th.shown = true; const d = dogMesh(); d.position.set((dogsShown++ ? 0.4 : -0.4), 0.55, boatView.bowZ); d.userData.onBoat = true; boatView.group.add(d); onBoat.push(d); } return; }
          body.position.y = Math.sin(t * 2 + th.x) * 0.1; if (th.type !== 'dog') body.rotation.y = t * 1.2; else body.userData.dog.userData.tail.rotation.z = Math.sin(t * 14) * 0.6;
        });
        break;
      }
      case 'slalom': {
        const mats = [-1, 1].map(() => std(0xff3b30, { emissive: 0x330000 }));
        if (snowy) [-1, 1].forEach((s, i) => { const x = th.x + s * th.half; for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8), k % 2 ? snowMat : mats[i], x, 0.3 + k * 0.5, th.z); const hook = add(new THREE.TorusGeometry(0.4, 0.16, 6, 10, Math.PI), mats[i], x - s * 0.4, 3.05, th.z); hook.castShadow = true; });
        else [-1, 1].forEach((s, i) => { add(new THREE.ConeGeometry(0.55, 1.6, 8), mats[i], th.x + s * th.half, 0.6, th.z); add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), steel, th.x + s * th.half, 1.8, th.z); add(new THREE.BoxGeometry(0.8, 0.5, 0.05), mats[i], th.x + s * th.half + 0.4, 2.8, th.z); });
        const line = flat(new THREE.PlaneGeometry(th.half * 2, 0.5), glow(0xffffff, 0.45), th.x, 0.14, th.z);
        updaters.push(() => { const c = th.state === 1 ? 0x3ddc84 : th.state === -1 ? 0x555555 : 0xff3b30; mats.forEach(m => m.color.set(c)); line.visible = th.state === 0; });
        break;
      }
      case 'gust': {
        const n = Math.round(14 + 20 * quality.veg), streaks = [];
        const mat = glow(0xffffff, 0.4);
        for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3 + Math.random() * 4, 0.07), mat); m.userData = { z: th.z1 + Math.random() * (th.z0 - th.z1), y: 0.6 + Math.random() * 5, o: Math.random() * 60, v: 14 + Math.random() * 10 }; m.renderOrder = 6; cur.add(m); streaks.push(m); }
        updaters.push(t => { for (const m of streaks) { const u = m.userData, c = track.cx(u.z), span = 60; m.position.set(c + th.dir * (((t * u.v + u.o) % span) - span / 2), u.y, u.z); } });
        break;
      }
      case 'ship': {                                     // cargo : coque, château arrière, conteneurs empilés
        const g = new THREE.Group(); cur.add(g);
        add(new THREE.BoxGeometry(4.2, 2.0, 14.4), std(0x7a1f1f, { roughness: 0.7 }), 0, 0.5, 0, g); add(new THREE.BoxGeometry(4.3, 0.5, 14.5), std(0x22282d), 0, -0.3, 0, g);
        add(new THREE.BoxGeometry(3.6, 2.6, 2.6), std(0xf2f2ee), 0, 2.8, 5.2, g); add(new THREE.CylinderGeometry(0.5, 0.6, 1.4, 8), std(0x2a7de1), 0, 4.7, 5.6, g);
        [0xe0b040, 0x2f6690, 0xb23a48, 0x5b7a5a, 0xd9d9d9, 0xe0b040].forEach((c, i) => add(new THREE.BoxGeometry(1.7, 1.3, 3.2), std(c), (i % 2 ? 0.95 : -0.95), 2.1 + (i > 3 ? 1.3 : 0), -4.6 + (i >> 1) % 2 * 3.5, g));
        mergeStatic(g);
        updaters.push(t => { const z = th.zc === undefined ? th.z0 : th.zc; g.position.set(track.cx(z) + th.off, Math.sin(t * 0.8 + th.phase) * 0.08, z); g.rotation.y = Math.atan(track.dcx(z)); });
        break;
      }
      case 'liner': {                                    // paquebot couché sur le flanc
        const g = new THREE.Group(); g.position.set(th.x + th.side * 1.5, 0, th.z); g.rotation.z = -th.side * 0.42; stat.add(g);
        add(new THREE.BoxGeometry(8, 7, 36), std(0x1c2f3d, { roughness: 0.6 }), 0, 1.2, 0, g); add(new THREE.BoxGeometry(8.1, 1.0, 36.1), std(0xb3262e), 0, -1.6, 0, g);
        add(new THREE.BoxGeometry(6.4, 2.6, 26), std(0xf4f4f0), 0, 6.0, -1, g); add(new THREE.BoxGeometry(5.2, 2.0, 18), std(0xe9ecee), 0, 8.2, -2, g);
        for (const z of [-7, -1, 5]) add(new THREE.CylinderGeometry(1.1, 1.3, 4.2, 10), std(0xd62839), 0, 11.2, z, g);
        for (let k = -6; k <= 6; k++) add(new THREE.BoxGeometry(0.1, 0.7, 1.2), std(0xffe9a8, { emissive: 0x665522 }), -th.side * 3.26, 6.1, k * 1.9 - 1, g);
        break;
      }
      case 'lifeboat': {                                 // canot : suit ses passagers tant qu'ils sont à l'eau, puis reste derrière le bateau avec eux
        const g = new THREE.Group(); cur.add(g);
        add(new THREE.BoxGeometry(1.9, 0.5, 3.4), std(0xff7a1a), 0, 0.05, 0, g); add(new THREE.BoxGeometry(1.5, 0.12, 3.0), std(0xf4f4f0), 0, 0.3, 0, g); add(new THREE.BoxGeometry(1.9, 0.14, 0.3), wood, 0, 0.36, 0, g);
        mergeStatic(g); const ps = th.survivors.map(i => sim.survivors[i]).filter(Boolean);
        // Le canot a sa propre inertie à l'affichage : rappelé vers ses passagers par un ressort amorti, il déborde en virage,
        // s'oriente selon sa route et roule. Aucun effet sur la simulation (ni collision, ni replay).
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), std(0xe9d8a6)); rope.visible = false; cur.add(rope);
        const st = { x: th.x, z: th.z, vx: 0, vz: 0, h: 0, roll: 0, on: false }, stern = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
        updaters.push((t, dt = 0.016) => {
          const live = ps.filter(p => p.state === 'water' || p.state === 'towed'); g.visible = live.length > 0; rope.visible = false; if (!live.length) { st.on = false; return; }
          const tw = live.filter(p => p.state === 'towed'), towed = tw.length > 0, src = towed ? tw : live;      // dès qu'un passager est en remorque, le canot le suit
          const tx = src.reduce((a, p) => a + p.x, 0) / src.length, tz = src.reduce((a, p) => a + p.z, 0) / src.length, k = Math.min(dt, 0.05);
          if (!st.on || !towed || Math.hypot(tx - st.x, tz - st.z) > 12) { st.x = tx; st.z = tz; st.vx = st.vz = 0; st.on = true; }
          else {
            const ax = (tx - st.x) * 26 - st.vx * 5.5, az = (tz - st.z) * 26 - st.vz * 5.5; st.vx += ax * k; st.vz += az * k; st.x += st.vx * k; st.z += st.vz * k;
            const sp = Math.hypot(st.vx, st.vz); if (sp > 1) { let dh = Math.atan2(-st.vx, -st.vz) - st.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); st.h += dh * Math.min(1, k * 4); st.roll += ((ax * Math.cos(st.h) - az * Math.sin(st.h)) * 0.012 - st.roll) * Math.min(1, k * 5); }
            boatView.sternWorld(stern); const dx = st.x - stern.x, dz = st.z - stern.z, len = Math.hypot(dx, dz);
            if (len > 0.5 && len < 40) { rope.visible = true; rope.position.set((st.x + stern.x) / 2, 0.45, (st.z + stern.z) / 2); rope.scale.y = len; rope.quaternion.setFromUnitVectors(UP, stern.set(dx / len, 0, dz / len)); }
          }
          g.position.set(st.x, Math.sin(t * 1.6 + th.x) * 0.06 - 0.1, st.z); g.rotation.set(0, st.h, Math.max(-0.35, Math.min(0.35, st.roll))); cur.userData.z = st.z;
        });
        break;
      }
      case 'key': {                                      // bouée de commande et passerelle où attend la personne coincée
        const g = new THREE.Group(); g.position.set(th.x, 0, th.z); cur.add(g);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 10, 1, true), glow(0xffe14d, 0.25)); beam.position.y = 7; beam.renderOrder = 6; g.add(beam);
        add(new THREE.CylinderGeometry(0.7, 0.9, 1.0, 10), std(0xffc928), 0, 0.3, 0, g); add(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 5), steel, 0, 1.5, 0, g); add(new THREE.SphereGeometry(0.22, 8, 6), std(0xd62839), 0, 2.3, 0, g);
        const sv = sim.survivors[th.survivor] || { x: th.x, z: th.z, state: 'gone' }, cage = new THREE.Group(); cage.position.set(sv.x, 0, sv.z); cur.add(cage);
        for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 5), steel, dx, 1.1, dz, cage);
        add(new THREE.BoxGeometry(1.9, 0.1, 1.9), steel, 0, 2.2, 0, cage); const ring = flat(new THREE.RingGeometry(1.6, 1.9, 28), glow(0xff3b30, 0.8), sv.x, 0.14, sv.z);
        updaters.push(() => { g.visible = !th.taken; cage.visible = ring.visible = !th.taken && sv.state === 'water'; });
        break;
      }
      case 'group': { add(new THREE.BoxGeometry(3.4, 0.25, 2.2), wood, th.x, 0.05, th.z, stat).rotation.y = 0.4; add(new THREE.BoxGeometry(0.9, 0.7, 0.9), std(0x2f6690), th.x + 0.8, 0.45, th.z, stat); break; }
      case 'bolt': if (th.crane) {                       // grue de quai : le conteneur descend pendant l'avertissement, puis tombe
        const bx = th.bank + th.side * (th.w + 2.5), span = Math.abs(th.x - bx) + 2, mid = (th.x + bx) / 2, yel = std(0xffc928);
        for (const dz of [-1.6, 1.6]) add(new THREE.BoxGeometry(0.5, 12, 0.5), yel, bx, 7.5, th.z + dz, stat);
        add(new THREE.BoxGeometry(span, 0.6, 0.8), yel, mid, 13.4, th.z, stat); add(new THREE.BoxGeometry(2.2, 1.6, 2.2), std(0xf2f2ee), bx, 14.6, th.z, stat);
        const ring = flat(new THREE.RingGeometry(th.r - 0.4, th.r, 36), glow(0xffb020, 0.85), th.x, 0.14, th.z), fill = flat(new THREE.CircleGeometry(th.r, 36), glow(0xffb020, 0.35), th.x, 0.135, th.z);
        const box = add(new THREE.BoxGeometry(2.3, 1.6, 4.4), std([0xb23a48, 0x2f6690, 0x5b7a5a][Math.abs(Math.round(th.z)) % 3]), th.x, 11.5, th.z), cable = add(new THREE.CylinderGeometry(0.05, 0.05, 1, 4), steel, th.x, 12, th.z);
        let splashed = false;
        updaters.push(() => {
          ring.visible = fill.visible = th.warn > 0; fill.scale.setScalar(Math.max(0.01, th.warn));
          const y = th.flash > 0 ? 0.6 : th.warn > 0 ? 11.5 - th.warn * 5 : 11.5; box.position.y = y; cable.scale.y = Math.max(0.1, 13.1 - y - 0.8); cable.position.y = (13.1 + y + 0.8) / 2; cable.visible = !(th.flash > 0);
          if (th.flash > 0 && !splashed) { splashed = true; fx.splash(th.x, th.z, 24, 5); } else if (th.flash <= 0) splashed = false;
        });
        break;
      } else {
        const ring = flat(new THREE.RingGeometry(th.r - 0.4, th.r, 36), glow(0xff3b30, 0.8), th.x, 0.14, th.z);
        const fill = flat(new THREE.CircleGeometry(th.r, 36), glow(0xff3b30, 0.35), th.x, 0.135, th.z);
        const bolt = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffffff }));
        bolt.frustumCulled = false; bolt.visible = false; cur.add(bolt);
        const light = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.2, 60, 6), glow(0xeaf4ff, 0.7)); light.position.set(th.x, 30, th.z); light.visible = false; light.renderOrder = 7; cur.add(light);
        updaters.push(() => {
          ring.visible = fill.visible = th.warn > 0; fill.scale.setScalar(Math.max(0.01, th.warn));
          const on = th.flash > 0;
          if (on && !bolt.visible) { const p = bolt.geometry.attributes.position; for (let i = 0; i < 10; i++) p.setXYZ(i, th.x + (i < 9 ? (Math.random() - 0.5) * 5 : 0) * (1 - i / 9), 60 - i * 6.6, th.z + (Math.random() - 0.5) * 4 * (1 - i / 9)); p.needsUpdate = true; fx.splash(th.x, th.z, 30, 6); }
          bolt.visible = light.visible = on;
        });
        break;
      }
      case 'ramp': {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(5.5, 0); sh.lineTo(5.5, 1.7); sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 4.4, bevelEnabled: false }); geo.translate(-2.75, -0.15, -2.2); geo.rotateY(Math.PI / 2);   // la pente monte vers -z
        const m = add(geo, wood, th.x, 0, th.z, stat); m.rotation.y = th.h;
        const arrow = flat(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: chevrons(), transparent: true, depthWrite: false }), th.x + Math.sin(th.h) * 6, 0.15, th.z + Math.cos(th.h) * 6); arrow.rotation.z = th.h;
        const coral = [std(0x8a4b5a), std(0x6b5a72), std(0xa85d4a)];
        th.reef.forEach((o, i) => { const rk = add(new THREE.DodecahedronGeometry(1.25, 0), coral[i % 3], o.x, 0.05, o.z, stat); rk.scale.y = 0.55; rk.rotation.y = i; });
        updaters.push(t => { arrow.material.opacity = 0.6 + Math.sin(t * 6) * 0.3; });
        break;
      }
      case 'shark': {
        const g = new THREE.Group(); cur.add(g);
        const fin = add(new THREE.ConeGeometry(0.5, 1.5, 3), std(0x3c4852), 0, 0.55, 0, g); fin.scale.z = 0.25;
        const body = new THREE.Mesh(new THREE.CircleGeometry(1, 16), glow(0x0b1a22, 0.55)); body.rotation.x = -Math.PI / 2; body.position.y = 0.13; body.scale.set(0.8, 2.6, 1); body.renderOrder = 2; g.add(body);
        updaters.push(t => { g.position.set(th.c.x, Math.sin(t * 3) * 0.08, th.c.z); g.rotation.y = th.vx > 0 ? Math.PI / 2 : -Math.PI / 2; });
        break;
      }
    }
  }
  cur = group; mergeStatic(stat);
  // Radeaux des naufragés à la dérive
  for (const s of sim.survivors) if (s.drift) {
    const raft = add(new THREE.BoxGeometry(1.9, 0.22, 1.9), wood, 0, 0.1, 0);
    updaters.push(t => { raft.visible = s.state === 'water'; raft.position.set(s.x, 0.12 + Math.sin(t * 2 + s.phase) * 0.05, s.z); raft.rotation.y = s.phase; });
  }
  const onBoat = [];
  // Vagues géantes : bourrelets d'écume qui remontent le chenal
  const waveMeshes = [];
  if (sim.level.waves) for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); group.add(g);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 10, 1, false, 0, Math.PI), std(0x2f8f98, { transparent: true, opacity: 0.9, roughness: 0.3 })); crest.rotation.z = Math.PI / 2; g.add(crest);
    const foam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 0.9), glow(0xffffff, 0.85)); foam.position.y = 1.25; g.add(foam);
    g.visible = false; waveMeshes.push(g);
  }
  // Pluie
  let rain = null, rp = null;
  if (sim.level.rain && quality.splash) {
    const n = quality.splash * 5; rp = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 30, z = (Math.random() - 0.5) * 70; rp.set([x, y, z, x + 0.25, y - 1.1, z], i * 6); }
    rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: 0xcfe0ee, transparent: true, opacity: 0.45 }));
    rain.frustumCulled = false; rain.renderOrder = 8; group.add(rain);
  }

  // Neige : flocons lents portés par le vent, autour de la caméra
  let snow = null, sp = null;
  if (sim.level.snow && quality.splash) {
    const n = quality.splash * 6; sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) sp.set([(Math.random() - 0.5) * 70, Math.random() * 26, (Math.random() - 0.5) * 70], i * 3);
    snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }));
    snow.frustumCulled = false; snow.renderOrder = 8; group.add(snow);
  }

  return {
    group,
    update(t, dt, camera, bz = 0, cull = 1e9) {
      for (const u of updaters) u(t, dt);
      for (const g of tgs) { const d = g.userData; g.visible = Math.abs((d.th.c ? d.th.c.z : d.z) - bz) < cull + d.span; }
      for (const d of onBoat) d.userData.tail.rotation.z = Math.sin(t * 16) * 0.7;
      waveMeshes.forEach((g, i) => {
        const w = sim.waves[i]; g.visible = !!w; if (!w) return;
        const c = track.cx(w.z), wd = track.hw(w.z) * 2 + 2;
        g.position.set(c, 0, w.z); g.scale.set(wd, 1, 1);
      });
      if (snow) {
        for (let i = 0; i < sp.length; i += 3) { sp[i + 1] -= (3 + (i % 5) * 0.4) * dt; sp[i] += Math.sin(t * 0.7 + i) * 0.6 * dt; if (sp[i + 1] < 0) sp[i + 1] += 26; }
        snow.geometry.attributes.position.needsUpdate = true; snow.position.set(camera.position.x, 0, camera.position.z);
      }
      if (rain) {
        for (let i = 0; i < rp.length; i += 6) { rp[i + 1] -= 34 * dt; rp[i + 4] -= 34 * dt; if (rp[i + 1] < 0) { rp[i + 1] += 30; rp[i + 4] += 30; } }
        rain.geometry.attributes.position.needsUpdate = true; rain.position.set(camera.position.x, 0, camera.position.z);
      }
    },
    dispose() { for (const d of onBoat) boatView.group.remove(d); },
  };
}

function chevrons() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'); x.strokeStyle = '#ffe14d'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const y of [16, 36]) { x.beginPath(); x.moveTo(14, y + 16); x.lineTo(32, y); x.lineTo(50, y + 16); x.stroke(); }
  return new THREE.CanvasTexture(cv);
}
