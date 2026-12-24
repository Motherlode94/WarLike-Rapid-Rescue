// Regroupement de géométries statiques (RR.PERF.02). Fusionner des dizaines de petits
// maillages immobiles en un seul fait passer leur coût d'un appel de dessin chacun à un
// appel pour l'ensemble. Les couleurs des matériaux deviennent des couleurs de sommets.
import * as THREE from '../three.js';

const mergedMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
mergedMat.userData.shared = true;
const isDynamic = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.dyn) return true; return false; };
// Fusionnable : maillage opaque, sans texture, hors instanciation et hors sous-arbre marqué « dyn » (animé).
const mergeable = o => o.isMesh && !o.isInstancedMesh && o.material && o.material.isMeshStandardMaterial && !o.material.transparent && !o.material.map && !o.material.vertexColors && !isDynamic(o);

// Fusionne les maillages statiques de `root` en un seul maillage, ajouté à `root`.
// Renvoie le maillage fusionné (ou null s'il n'y avait rien à fusionner).
export function mergeStatic(root, { shadow = true, disposeGeometry = true, filter = null } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), list = [];
  root.traverse(o => { if (mergeable(o) && (!filter || filter(o))) list.push(o); });
  if (list.length < 2) return null;
  let count = 0; const parts = [];
  for (const m of list) { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; parts.push(g); count += g.attributes.position.count; }
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), v = new THREE.Vector3(), mat = new THREE.Matrix4(); let o = 0;
  list.forEach((m, i) => {
    const p = parts[i].attributes.position, c = m.material.color; mat.multiplyMatrices(inv, m.matrixWorld);
    for (let k = 0; k < p.count; k++, o += 3) { v.fromBufferAttribute(p, k).applyMatrix4(mat); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; }
    if (parts[i] !== m.geometry) parts[i].dispose();
    if (disposeGeometry && !m.geometry.userData.shared) m.geometry.dispose();
    m.parent.remove(m);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mergedMat); mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh);
  return mesh;
}

// Fusionne des maillages qui partagent déjà un même matériau (texture conservée) : positions et UV.
export function mergeSameMaterial(root, meshes, material) {
  if (meshes.length < 2) return null;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), mat = new THREE.Matrix4(); let count = 0;
  const parts = meshes.map(m => { m.updateMatrixWorld(true); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; count += g.attributes.position.count; return g; });
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2); let o = 0, u = 0;
  meshes.forEach((m, i) => {
    const p = parts[i].attributes.position, t = parts[i].attributes.uv; mat.multiplyMatrices(inv, m.matrixWorld);
    for (let k = 0; k < p.count; k++, o += 3, u += 2) { v.fromBufferAttribute(p, k).applyMatrix4(mat); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z; uv[u] = t.getX(k); uv[u + 1] = t.getY(k); }
    if (parts[i] !== m.geometry) parts[i].dispose(); m.geometry.dispose(); if (m.parent) m.parent.remove(m);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, material); root.add(mesh); return mesh;
}
