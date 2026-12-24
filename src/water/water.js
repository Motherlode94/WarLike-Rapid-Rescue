// Eau : shader animé (vagues, ondulations, reflets du ciel et des parois, profondeur,
// écume sur les berges). La forme de la rivière est recalculée dans le shader à partir
// des mêmes paramètres que world/track.js.
import * as THREE from '../three.js';

// Hauteur des vagues, identique côté JS (flottabilité du bateau) et côté GLSL.
export function waveHeight(x, z, t) {
  return 0.06 * Math.sin(x * 0.45 + t * 1.4) + 0.05 * Math.sin(z * 0.33 - t * 1.1 + x * 0.12);
}

const TRACK_GLSL = /* glsl */`
uniform vec4 uT1, uT2, uT3;   // a1,f1,p1,a2 | f2,p2,wb,wa | wf,wp,L,midZ
float cxf(float z){ return uT1.x * sin(z * uT1.y + uT1.z) + uT1.w * sin(z * uT2.x + uT2.y); }
float hwf(float z){
  float w = uT2.z + uT2.w * sin(z * uT3.x + uT3.y) + 1.2 * sin(z * 0.071 + uT2.y);
  float m = (z - uT3.w) / 45.0; w += 8.0 * exp(-m * m);
  float L = uT3.z;
  if (z < -L){ float t = min(1.0, (-L - z) / 50.0); w += 28.0 * t * t * (3.0 - 2.0 * t); }
  if (z < -L - 78.0) w *= max(0.02, 1.0 - (-L - 78.0 - z) / 30.0);
  if (z > 20.0) w *= max(0.02, 1.0 - (z - 20.0) / 26.0);
  return w;
}`;

const VERT = /* glsl */`
uniform float uTime;
varying vec3 vWorld;
float wave(vec2 p, float t){ return 0.06 * sin(p.x * 0.45 + t * 1.4) + 0.05 * sin(p.y * 0.33 - t * 1.1 + p.x * 0.12); }
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  #ifdef WAVES
    wp.y += wave(wp.xz, uTime);
  #endif
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */`
precision highp float;
uniform float uTime, uFogNear, uFogFar;
uniform vec3 uDeep, uShallow, uZenith, uHorizon, uWall, uSunDir, uSunCol, uFogCol;
varying vec3 vWorld;
${TRACK_GLSL}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float ripple(vec2 p, float t){
  float h = noise(p * 0.35 + vec2(0.0, t * 0.9)) * 0.6;
  #if DETAIL > 1
    h += noise(p * 0.95 + vec2(t * 0.2, t * 1.7)) * 0.3;
  #endif
  return h;
}
void main(){
  vec2 p = vWorld.xz; float t = uTime;
  float d = hwf(p.y) - abs(p.x - cxf(p.y));          // distance à la berge (> 0 dans la rivière)
  vec3 V = normalize(cameraPosition - vWorld);
  #if DETAIL > 0
    float e = 0.4, h0 = ripple(p, t);
    vec3 N = normalize(vec3((h0 - ripple(p + vec2(e, 0.0), t)) * 1.6, 1.0, (h0 - ripple(p + vec2(0.0, e), t)) * 1.6));
  #else
    vec3 N = normalize(vec3(sin(p.x * 1.3 + t * 1.5) * 0.06, 1.0, sin(p.y * 0.9 - t * 1.8) * 0.08));
  #endif
  float shallow = smoothstep(-1.0, 9.0, d);
  vec3 base = mix(uShallow, uDeep, shallow);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 1.4, 0.0, 1.0));
  vec3 refl = mix(uWall, sky, smoothstep(0.0, 14.0, d));    // près des berges, l'eau reflète les parois
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = mix(base, refl, 0.12 + fres * 0.7);
  col += uSunCol * pow(max(dot(R, uSunDir), 0.0), 140.0) * 0.9;
  #if DETAIL > 0
    col += smoothstep(0.74, 0.92, noise(vec2(p.x * 0.8, p.y * 0.11 + t * 0.55))) * 0.045;   // filets de courant
    float fo = noise(p * 1.4 + vec2(0.0, t * 0.9));
  #else
    float fo = 0.5 + 0.5 * sin(p.y * 1.7 + t * 2.0);
  #endif
  float foam = smoothstep(0.75, -0.15, d + fo - 0.5);     // écume sur les berges
  col = mix(col, vec3(1.0), foam * 0.85);
  float alpha = max(mix(0.74, 0.97, shallow), foam);
  float fog = smoothstep(uFogNear, uFogFar, distance(cameraPosition, vWorld));
  col = mix(col, uFogCol, fog);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

export function createWater(scene) {
  const uniforms = {
    uTime: { value: 0 }, uFogNear: { value: 110 }, uFogFar: { value: 420 },
    uT1: { value: new THREE.Vector4() }, uT2: { value: new THREE.Vector4() }, uT3: { value: new THREE.Vector4() },
    uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() }, uWall: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
    uFogCol: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, defines: { DETAIL: 1 } });
  let mesh = null, cell = 5;
  return {
    setTrack(track) {
      const p = track.p;
      uniforms.uT1.value.set(p.a1, p.f1, p.p1, p.a2); uniforms.uT2.value.set(p.f2, p.p2, p.wb, p.wa);
      uniforms.uT3.value.set(p.wf, p.wp, track.L, track.midZ);
    },
    setPalette(p, fog) {
      uniforms.uDeep.value.set(p.waterDeep); uniforms.uShallow.value.set(p.waterShallow); uniforms.uZenith.value.set(p.zenith);
      uniforms.uHorizon.value.set(p.horizon); uniforms.uWall.value.set(p.wall); uniforms.uSunCol.value.set(p.sun);
      uniforms.uFogCol.value.set(p.fog); uniforms.uSunDir.value.set(...p.sunDir).normalize();
      uniforms.uFogNear.value = fog.near; uniforms.uFogFar.value = fog.far;
    },
    setQuality(q) {
      if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
      const size = 900, segs = q.waterSegs; cell = size / segs;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs); geo.rotateX(-Math.PI / 2);
      mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
      mat.defines.DETAIL = q.waterDetail;
      if (segs > 1) mat.defines.WAVES = 1; else delete mat.defines.WAVES;
      mat.needsUpdate = true;
    },
    setFog(near, far) { uniforms.uFogNear.value = near; uniforms.uFogFar.value = far; },
    update(t, x, z) {
      uniforms.uTime.value = t;
      if (mesh) mesh.position.set(Math.round(x / cell) * cell, 0, Math.round(z / cell) * cell);   // suit le bateau, calé sur la grille
    },
  };
}
