// Ciel : dôme en dégradé avec soleil et nuages procéduraux qui dérivent.
import * as THREE from '../three.js';

export const PALETTES = {
  day: {
    zenith: 0x2f7fd0, horizon: 0xcfe6f3, sun: 0xfff4dc, sunDir: [0.35, 0.82, 0.3], fog: 0xcfe6f3,
    hemiSky: 0xdfeeff, hemiGround: 0x8a5a40, hemiInt: 1.15, sunInt: 2.3,
    waterDeep: 0x0d5f80, waterShallow: 0x45c4c6, wall: 0xc9703f, fogNear: 110, fogFar: 420, cover: 0.5, cloud: 0xffffff,
  },
  golden: {
    zenith: 0x3f6fb8, horizon: 0xffdcae, sun: 0xffc98a, sunDir: [-0.55, 0.42, -0.5], fog: 0xf6dab6,
    hemiSky: 0xffe2c4, hemiGround: 0x7a4a34, hemiInt: 1.05, sunInt: 2.5,
    waterDeep: 0x12586c, waterShallow: 0x5bbcae, wall: 0xd9783c, fogNear: 110, fogFar: 420, cover: 0.5, cloud: 0xfff0dc,
  },
  overcast: {                                    // ville inondée : ciel bas, eau boueuse
    zenith: 0x74869a, horizon: 0xc5cdd3, sun: 0xe9edf0, sunDir: [0.3, 0.75, 0.45], fog: 0xbfc8ce,
    hemiSky: 0xe6edf2, hemiGround: 0x6f6a62, hemiInt: 1.35, sunInt: 1.5,
    waterDeep: 0x3a5a52, waterShallow: 0x86a084, wall: 0x8c9196, fogNear: 80, fogFar: 340, cover: 0.34, cloud: 0xe2e6e9,
  },
  dusk: {                                        // naufrage : couchant en haute mer
    zenith: 0x24365e, horizon: 0xf0a468, sun: 0xffb574, sunDir: [0.5, 0.22, -0.6], fog: 0xb98a78,
    hemiSky: 0xffd9b8, hemiGround: 0x3a4a5c, hemiInt: 1.2, sunInt: 1.9,
    waterDeep: 0x0d2f4a, waterShallow: 0x3f7f96, wall: 0x39424c, fogNear: 70, fogFar: 300, cover: 0.42, cloud: 0xf2c4a0,
  },
  noel: {                                        // fjord de Noël : crépuscule d'hiver, neige claire
    zenith: 0x1d2f5c, horizon: 0xb7c6e6, sun: 0xffe3c2, sunDir: [-0.4, 0.5, 0.45], fog: 0xaebcdb,
    hemiSky: 0xdfe8ff, hemiGround: 0x7f8fb0, hemiInt: 1.4, sunInt: 1.5,
    waterDeep: 0x0f3a5c, waterShallow: 0x5fb3c9, wall: 0xdfe8f2, fogNear: 70, fogFar: 320, cover: 0.3, cloud: 0xcfd9ee,
  },
  storm: {                                       // archipel : nuit d'orage
    zenith: 0x1f2a38, horizon: 0x5c6976, sun: 0xb9cbe0, sunDir: [-0.3, 0.7, 0.4], fog: 0x56636f,
    hemiSky: 0xa9bccf, hemiGround: 0x3d4a3a, hemiInt: 1.15, sunInt: 1.0,
    waterDeep: 0x10343f, waterShallow: 0x2f7a80, wall: 0x47604c, fogNear: 60, fogFar: 270, cover: 0.26, cloud: 0x39444f,
  },
};

const VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const FRAG = /* glsl */`
precision highp float;
uniform vec3 uZenith, uHorizon, uSunDir, uSunCol, uCloudCol;
uniform float uTime, uCover;
varying vec3 vDir;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.5));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(s, 400.0) * 1.2 + pow(s, 10.0) * 0.16);
  #ifdef CLOUDS
    vec2 uv = d.xz / (d.y + 0.15) * 1.3 + vec2(uTime * 0.012, uTime * 0.004);
    float c = smoothstep(uCover, uCover + 0.28, fbm(uv)) * smoothstep(0.03, 0.28, d.y);
    col = mix(col, mix(uHorizon, uCloudCol, 0.75), c * 0.85);
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createSky() {
  const uniforms = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTime: { value: 0 }, uCover: { value: 0.5 }, uCloudCol: { value: new THREE.Color(0xffffff) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, defines: {} });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -100;
  return {
    mesh,
    setPalette(p) {
      uniforms.uZenith.value.set(p.zenith); uniforms.uHorizon.value.set(p.horizon);
      uniforms.uSunCol.value.set(p.sun); uniforms.uSunDir.value.set(...p.sunDir).normalize();
      uniforms.uCover.value = p.cover; uniforms.uCloudCol.value.set(p.cloud);
    },
    setQuality(q) { if (q.clouds) mat.defines.CLOUDS = 1; else delete mat.defines.CLOUDS; mat.needsUpdate = true; },
    update(t, camera) { uniforms.uTime.value = t; mesh.position.copy(camera.position); },
  };
}
