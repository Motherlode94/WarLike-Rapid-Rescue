// Ciel : dôme en dégradé avec soleil et nuages procéduraux qui dérivent.
import * as THREE from '../three.js';

export const PALETTES = {
  day: {
    zenith: 0x2f7fd0, horizon: 0xcfe6f3, sun: 0xfff4dc, sunDir: [0.35, 0.82, 0.3], fog: 0xcfe6f3,
    hemiSky: 0xdfeeff, hemiGround: 0x8a5a40, hemiInt: 1.15, sunInt: 2.3,
    waterDeep: 0x0d5f80, waterShallow: 0x45c4c6, wall: 0xc9703f,
  },
  golden: {
    zenith: 0x3f6fb8, horizon: 0xffdcae, sun: 0xffc98a, sunDir: [-0.55, 0.42, -0.5], fog: 0xf6dab6,
    hemiSky: 0xffe2c4, hemiGround: 0x7a4a34, hemiInt: 1.05, sunInt: 2.5,
    waterDeep: 0x12586c, waterShallow: 0x5bbcae, wall: 0xd9783c,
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
uniform vec3 uZenith, uHorizon, uSunDir, uSunCol;
uniform float uTime;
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
    float c = smoothstep(0.50, 0.78, fbm(uv)) * smoothstep(0.03, 0.28, d.y);
    col = mix(col, mix(uHorizon, vec3(1.0), 0.75), c * 0.85);
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createSky() {
  const uniforms = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, defines: {} });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -100;
  return {
    mesh,
    setPalette(p) {
      uniforms.uZenith.value.set(p.zenith); uniforms.uHorizon.value.set(p.horizon);
      uniforms.uSunCol.value.set(p.sun); uniforms.uSunDir.value.set(...p.sunDir).normalize();
    },
    setQuality(q) { if (q.clouds) mat.defines.CLOUDS = 1; else delete mat.defines.CLOUDS; mat.needsUpdate = true; },
    update(t, camera) { uniforms.uTime.value = t; mesh.position.copy(camera.position); },
  };
}
