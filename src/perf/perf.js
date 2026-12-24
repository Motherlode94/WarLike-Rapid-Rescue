// Instrumentation (RR.PERF.01), activée par ?fps, par F3 ou dans les paramètres.
// Mesure séparément la simulation et le rendu, affiche un panneau et exporte les relevés.
import { VERSION, SIM_VERSION } from '../core/config.js';
import { Vector2 } from '../three.js';

export function createPerf(stage, getContext) {
  const gl = stage.renderer.getContext(), ext = gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const panel = document.getElementById('perf'), out = document.getElementById('perfText');
  let on = false, frames = 0, acc = 0, simMs = 0, cpuMs = 0, steps = 0, worst = 0, gpuNs = null, gpuAcc = 0, gpuN = 0, pending = [], active = null, lastText = 0;
  const bufSize = new Vector2();
  const samples = [], benches = [], anomalies = [], t0 = performance.now(); let penMax = 0, ctxLost = 0, ctxRestored = 0; let total = 0, totalFrames = 0;
  const mem = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);

  const perf = {
    get on() { return on; },
    toggle(v) { on = v === undefined ? !on : v; panel.hidden = !on; },
    addSim(ms, n) { simMs += ms; steps += n; },
    addCpu(ms) { cpuMs += ms; },
    notePen(p) { if (p > penMax) penMax = p; },
    // Anomalie : événement inattendu (saut de position, image très longue, perte du contexte graphique), toujours consigné.
    anomaly(kind, data) { anomalies.push({ t: Math.round((performance.now() - t0) / 100) / 10, kind, ...data }); if (anomalies.length > 300) anomalies.shift(); if (kind === 'contexte perdu') ctxLost++; if (kind === 'contexte restauré') ctxRestored++; },
    get anomalies() { return anomalies; },
    // Temps GPU : requête asynchrone, lue quelques images plus tard quand le pilote la fournit.
    gpuBegin() { if (!on || !ext || active) return; try { active = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, active); } catch (_) { active = null; } },
    gpuEnd() {
      if (!active) return; try { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(active); } catch (_) {} active = null;
      while (pending.length) {
        const q = pending[0]; let ready = false; try { ready = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); } catch (_) { pending.shift(); continue; }
        if (!ready) break;
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { gpuAcc += gl.getQueryParameter(q, gl.QUERY_RESULT); gpuN++; }
        gl.deleteQuery(q); pending.shift();
      }
      if (pending.length > 8) { for (const q of pending) gl.deleteQuery(q); pending = []; }
    },
    frame(dt) {
      if (!on) return;
      frames++; acc += dt; total += dt; totalFrames++; if (dt > worst) worst = dt;
      const now = performance.now(); if (now - lastText < 500) return;
      lastText = now;
      const c = getContext(), info = stage.renderer.info.render, size = stage.renderer.getDrawingBufferSize(bufSize);
      if (gpuN) { gpuNs = gpuAcc / gpuN; gpuAcc = 0; gpuN = 0; }
      const s = {
        t: Math.round((now - t0) / 100) / 10, fps: Math.round(frames / acc * 10) / 10, fpsAvg: Math.round(totalFrames / total * 10) / 10,
        frameMs: Math.round(acc / frames * 10000) / 10, worstMs: Math.round(worst * 10000) / 10,
        simMs: Math.round(simMs / frames * 1000) / 1000, simStepUs: steps ? Math.round(simMs / steps * 1000) : 0, stepsPerFrame: Math.round(steps / frames * 100) / 100,
        cpuRenderMs: Math.round(cpuMs / frames * 100) / 100, gpuMs: gpuNs === null ? null : Math.round(gpuNs / 1e4) / 100,
        calls: info.calls, triangles: info.triangles, width: size.x, height: size.y, quality: stage.qualityName, scale: stage.scale, scaleChanges: stage.scaleChanges || 0, memMb: mem(), penMax: Math.round(penMax * 1000) / 1000, anomalies: anomalies.length, ...c,
      };
      samples.push(s); if (samples.length > 1200) samples.shift();
      out.textContent =
        `IPS ${s.fps} (moy. ${s.fpsAvg})  image ${s.frameMs} ms (max ${s.worstMs})\n` +
        `simulation ${s.simMs} ms/image, ${s.simStepUs} µs/pas, ${s.stepsPerFrame} pas/image\n` +
        `rendu CPU ${s.cpuRenderMs} ms  GPU ${s.gpuMs === null ? 'non disponible' : s.gpuMs + ' ms'}\n` +
        `survivants ${c.survivors}  bouées ${c.buoys}  objets actifs ${c.objects}\n` +
        `appels ${s.calls}  triangles ${s.triangles}\n` +
        `résolution ${s.width}×${s.height} (échelle ${Math.round(s.scale * 100)} %)  profil ${s.quality}\n` +
        `mémoire ${s.memMb === null ? 'non mesurable ici' : s.memMb + ' Mo'}  ${c.level}/${c.boat}/${c.mode}  ${c.state}\n` +
        `position x ${c.x} z ${c.z}  vitesse ${c.speed} u/s (${c.kmh} km/h), dérive ${c.drift}\n` +
        `collisions ${c.hits} chocs, ${c.bumps} frottements  corrections ${c.fixN} (cumul ${c.fixSum} u)  pénétration max ${s.penMax} u\n` +
        `changements de résolution ${s.scaleChanges}  pas ${c.step}  anomalies ${anomalies.length}  contexte perdu ${ctxLost}, restauré ${ctxRestored}`;
      penMax = 0;
      frames = 0; acc = 0; simMs = 0; cpuMs = 0; steps = 0; worst = 0;
    },
    addBench(b) { benches.push({ at: new Date().toISOString(), ...b }); },
    report(run = null) {
      return { run, anomalies, contextLost: ctxLost, contextRestored: ctxRestored, game: VERSION, sim: SIM_VERSION, date: new Date().toISOString(), userAgent: navigator.userAgent, devicePixelRatio: window.devicePixelRatio, screen: `${screen.width}×${screen.height}`,
               viewport: `${innerWidth}×${innerHeight}`, cores: navigator.hardwareConcurrency || null, gpuTimer: !!ext, memoryApi: !!performance.memory, benches, samples };
    },
  };
  return perf;
}
