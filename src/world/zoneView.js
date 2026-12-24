// Zones sécurisées : anneau lumineux, faisceau, ponton de débarquement, panneau.
import * as THREE from '../three.js';
import { mergeStatic } from '../rendering/merge.js';

function sign(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const x = cv.getContext('2d'); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#e63946'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.fillRect(52, 24, 24, 80); x.fillRect(24, 52, 80, 24);
  x.fillStyle = '#0d1b24'; x.font = 'bold 44px system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText(text, 148, 66);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildZones(world) {
  const group = new THREE.Group(), rings = [];
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, flatShading: true, roughness: 1 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  for (const zn of world.zones) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(zn.r, 0.4, 8, 56), new THREE.MeshStandardMaterial({ color: 0x3ddc84, emissive: 0x1fa85c, emissiveIntensity: 1.2 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(zn.x, 0.2, zn.z); ring.userData.dyn = true; group.add(ring); rings.push(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(zn.r, zn.r, 34, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(zn.x, 17, zn.z); beam.renderOrder = 6; group.add(beam);
    const d = zn.dock, alongZ = d.along === 'z';
    add(new THREE.BoxGeometry(alongZ ? 2.8 : 15, 0.4, alongZ ? 15 : 3.2), wood, d.x, 0.7, d.z);
    for (const o of [-6.5, 0, 6.5]) for (const o2 of [-1, 1])
      add(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 6), wood, d.x + (alongZ ? o2 * 1.1 : o), 0, d.z + (alongZ ? o : o2 * 1.3));
    const board = add(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: sign(zn.final ? 'ARRIVÉE' : 'POSTE DE SECOURS'), side: THREE.DoubleSide }),
      d.x + (alongZ ? 0.6 : 0), 4.2, d.z - (alongZ ? 0 : 1.2));
    board.rotation.y = alongZ ? -Math.PI / 2 : 0; board.castShadow = false;
    for (const o of [-2.6, 2.6]) add(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 5), wood, d.x + (alongZ ? 0.6 : o), 2.5, d.z + (alongZ ? o : -1.2));
  }
  mergeStatic(group);
  return { group, update(t) { for (const r of rings) r.scale.setScalar(1 + Math.sin(t * 3) * 0.015); } };
}
