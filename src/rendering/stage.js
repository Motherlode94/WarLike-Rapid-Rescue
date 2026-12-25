// Scène Three.js : moteur de rendu, éclairage, ombres, brouillard, profils
// graphiques et résolution dynamique.
import * as THREE from '../three.js';
import { QUALITY, QUALITY_ORDER } from './quality.js';
import { createSky, PALETTES } from './sky.js';

// Crée le moteur de rendu en essayant des réglages de moins en moins exigeants : certains
// appareils refusent le contexte « haute performance » ou l'anticrénelage.
function createRenderer(canvas) {
  const tries = [
    { antialias: true, powerPreference: 'high-performance' },
    { antialias: true },
    { antialias: false, powerPreference: 'default' },
    { antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false, stencil: false },
  ];
  let last = null;
  for (const opts of tries) {
    try { const r = new THREE.WebGLRenderer({ canvas, ...opts }); r.userData = { options: opts }; return r; } catch (e) { last = e; }
  }
  throw last || new Error('WebGL indisponible');
}

// Ce que le navigateur accepte, indépendamment du jeu (affiché en cas d'échec).
export function webglSupport() {
  const probe = type => { try { const c = document.createElement('canvas'), gl = c.getContext(type); if (!gl) return false; const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); return true; } catch (_) { return false; } };
  return { webgl2: probe('webgl2'), webgl1: probe('webgl') };
}

export function createStage(canvas) {
  const renderer = createRenderer(canvas);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe6f3, 110, 420);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1200);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x9a6a48, 1.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 220 });
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.6;
  const sunDir = new THREE.Vector3(0.35, 0.82, 0.3).normalize();

  const sky = createSky(); scene.add(sky.mesh);

  const sRight = new THREE.Vector3(), sUp = new THREE.Vector3(), sP = new THREE.Vector3();
  const stage = {
    renderer, scene, camera, sky, sun, sunDir, hemi,
    qualityName: 'medium', quality: QUALITY.medium, palette: PALETTES.day,
    scale: 1, dynRes: true, fps: 60, _acc: 0, _frames: 0, _lowT: 0, onAutoDowngrade: null, auto: false,

    setPalette(p) {
      stage.palette = p;
      scene.fog.color.set(p.fog); scene.fog.near = p.fogNear; scene.fog.far = p.fogFar; sky.setPalette(p);
      hemi.color.set(p.hemiSky); hemi.groundColor.set(p.hemiGround); hemi.intensity = p.hemiInt;
      sun.color.set(p.sun); sun.intensity = p.sunInt; sunDir.set(...p.sunDir).normalize();
    },
    setQuality(name) {
      stage.qualityName = name; stage.quality = QUALITY[name]; stage.scale = 1; stage._lowT = 0; stage.scaleChanges = 0;
      renderer.shadowMap.enabled = stage.quality.shadows; sun.castShadow = stage.quality.shadows;
      scene.traverse(o => { if (o.material && !o.material.isShaderMaterial) o.material.needsUpdate = true; });
      sky.setQuality(stage.quality); stage.resize();
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, stage.quality.pr) * stage.scale);
      renderer.setSize(w, h, false);
      camera.aspect = w / h; stage.baseFov = w < h ? 76 : 58; camera.updateProjectionMatrix();
    },
    // Résolution dynamique : vise 60 images/s, ne descend jamais sous 50 % de l'échelle du profil.
    // En mode automatique, un profil trop lourd est abaissé après quelques secondes.
    tick(dt) {
      stage._acc += dt; stage._frames++;
      if (stage._acc < 0.75) return;
      stage.fps = stage._frames / stage._acc; stage._acc = 0; stage._frames = 0;
      if (!stage.dynRes) return;
      // Hystérésis : chaque changement de résolution provoque un à-coup visible, donc on ne baisse
      // qu'après deux relevés lents de suite et on ne remonte qu'après une longue période fluide.
      let s = stage.scale;
      stage._slow = stage.fps < 48 ? (stage._slow || 0) + 1 : 0; stage._fast = stage.fps > 58 ? (stage._fast || 0) + 1 : 0;
      if (stage._slow >= 2) { s = Math.max(0.5, s - 0.15); stage._slow = 0; } else if (stage._fast >= 8) { s = Math.min(1, s + 0.1); stage._fast = 0; }
      if (s !== stage.scale) { stage.scale = s; stage.scaleChanges = (stage.scaleChanges || 0) + 1; stage.resize(); }
      stage._lowT = stage.fps < 30 && stage.scale <= 0.5 ? stage._lowT + 1 : 0;
      if (stage.auto && stage._lowT >= 4) {
        const i = QUALITY_ORDER.indexOf(stage.qualityName);
        if (i > 0 && stage.onAutoDowngrade) stage.onAutoDowngrade(QUALITY_ORDER[i - 1]);
        stage._lowT = 0;
      }
    },
    // Le soleil suit le bateau par pas entiers de texel de la carte d'ombres : sans cela, les bords d'ombre
    // se décalent d'une fraction de texel à chaque image et scintillent sur les berges quand le bateau avance.
    followSun(x, z) {
      const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
      sRight.set(sunDir.z, 0, -sunDir.x).normalize(); sUp.crossVectors(sunDir, sRight).normalize();      // axes de la caméra d'ombre
      sP.set(x, 0, z); const u = Math.round(sP.dot(sRight) / texel) * texel, v = Math.round(sP.dot(sUp) / texel) * texel, w = sP.dot(sunDir);
      sP.set(0, 0, 0).addScaledVector(sRight, u).addScaledVector(sUp, v).addScaledVector(sunDir, w);
      sun.target.position.copy(sP); sun.position.copy(sP).addScaledVector(sunDir, 90); stage.shadowTexel = texel;
    },
    // Ombres recalculées à chaque image. La v0.7 ne les recalculait qu'une image sur deux : l'ombre du bateau prenait alors
    // une image de retard une fois sur deux et tremblait sous la coque (défaut corrigé en v0.10.1).
    render(t) { sky.update(t, camera); if (stage.quality.shadows) { renderer.shadowMap.autoUpdate = true; } renderer.render(scene, camera); },
  };
  window.addEventListener('resize', () => stage.resize());
  return stage;
}

export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.userData.shared) return; if (x.map && !x.map.userData.shared) x.map.dispose(); x.dispose(); });
  });
  if (obj.parent) obj.parent.remove(obj);
}
