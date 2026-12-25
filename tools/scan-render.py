#!/usr/bin/env python3
"""RR.FIX — Balayage des à-coups À L'AFFICHAGE.

Le jeu tourne dans Chrome sans écran, mais son horloge est remplacée par une horloge simulée : chaque image
« dure » exactement 1/60, 1/90, 1/120 ou 1/30 s (avec ou sans irrégularité), quel que soit le temps réel de rendu.
On relève à chaque image la position du bateau TEL QU'IL EST DESSINÉ (après interpolation) et sa position à l'écran,
et on compte les irrégularités : variations brusques de la vitesse affichée, tremblement à l'écran, sauts de cap.
Cela teste la chaîne horloge → pas fixe → interpolation → caméra. Cela ne teste pas un vrai GPU ni un vrai écran.
Usage : python3 tools/scan-render.py [sortie.json]
"""
import asyncio, functools, http.server, json, os, shutil, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'render-scan.json')
ARGS = ['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist']
CLOCK = """(() => { let now = 1000; const q = []; const C = window.__clock = { dt: 16.6667, jitter: 0, seed: 7 };
  const rnd = () => (C.seed = (C.seed * 16807) % 2147483647) / 2147483647;
  performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__tick = () => { const d = C.dt * (1 + (rnd() - 0.5) * 2 * C.jitter); now += d; for (const cb of q.splice(0)) cb(now); return d / 1000; }; })();"""
SCAN = """async ({ level, boat, frames, dt, jitter }) => {
  const { botInput } = await import('./tests/bot.mjs'); const THREE = await import('./src/three.js');
  __rr.stage.dynRes = false; __rr.quit(); __rr.play({ mode: 'custom', level, seed: 4242, rules: { d: 1, m: 0, mode: 'arcade' }, boat });
  const mem = {}; __rr.override = s => botInput(s, mem); __clock.dt = dt; __clock.jitter = jitter; __clock.seed = 7;
  const g = __rr.boatView.group, cam = __rr.stage.camera, v = new THREE.Vector3();
  let px = null, pz = 0, ph = 0, pv = null, pnx = 0, pdn = 0, speedJerk = 0, shake = 0, headJump = 0, n = 0, worst = 0, hits0 = 0, maxSteps = 0, zero = 0; const spots = [];
  for (let i = 0; i < frames && __rr.state === 'play'; i++) {
    const step0 = __rr.sim.step, d = __tick(), s = __rr.sim, steps = s.step - step0; if (steps > maxSteps) maxSteps = steps; if (!steps) zero++;
    v.copy(g.position).project(cam); const x = g.position.x, z = g.position.z, h = g.rotation.y, hit = s.stats.hits + s.stats.bumps !== hits0; hits0 = s.stats.hits + s.stats.bumps;
    if (px !== null) {
      const sp = Math.hypot(x - px, z - pz) / d, dn = v.x - pnx; let dh = Math.abs(h - ph); if (dh > Math.PI) dh = 2 * Math.PI - dh;
      if (pv !== null && !hit && i > 30) {
        const rel = Math.abs(sp - pv) / Math.max(4, pv);                    // variation relative de la vitesse affichée d'une image à l'autre
        if (rel > worst) worst = rel; if (rel > 0.25) { speedJerk++; if (spots.length < 12) spots.push({ frame: i, z: Math.round(-z), sp: +sp.toFixed(1), prev: +pv.toFixed(1), steps }); }
        if (Math.abs(dn) > 0.003 && Math.abs(pdn) > 0.003 && Math.sign(dn) !== Math.sign(pdn)) shake++;      // va-et-vient horizontal à l'écran
        if (dh > 0.1) headJump++;
      }
      pv = sp; pdn = dn; n++;
    }
    px = x; pz = z; ph = h; pnx = v.x;
  }
  __rr.override = null;
  return { level, boat, hz: Math.round(1000 / dt), jitter, frames: n, speedJerks: speedJerk, worstSpeedChange: +worst.toFixed(3), screenShakes: shake, headingJumps: headJump, maxStepsPerFrame: maxSteps, framesWithoutStep: zero, spots };
}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    exe = next((p for p in (shutil.which('google-chrome'), shutil.which('chromium')) if p), None); rows = []; errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe, args=ARGS); ctx = await b.new_context(viewport={'width': 480, 'height': 270}); await ctx.add_init_script(CLOCK)
        page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(f'http://127.0.0.1:{srv.server_address[1]}/'); await page.wait_for_function('window.__rr && window.__rr.sim')
        await page.evaluate("document.querySelector('.seg[data-setting=quality] [data-v=low]').click()")
        cases = [(lv, bt, dt, j) for lv, bt in (('canyon', 'zodiac'), ('city', 'rapide'), ('storm', 'hover')) for dt, j in ((16.6667, 0), (16.6667, 0.35), (11.1111, 0.2), (8.3333, 0.2), (33.3333, 0.2))]
        for lv, bt, dt, j in (cases if len(sys.argv) < 3 else cases[:int(sys.argv[2])]):
            r = await page.evaluate(SCAN, {'level': lv, 'boat': bt, 'frames': 1500, 'dt': dt, 'jitter': j}); rows.append(r)
            print(f"{lv:7s} {bt:7s} {r['hz']:3d} Hz irrég. {j:.2f} : {r['frames']} images, variations de vitesse {r['speedJerks']} (pire {r['worstSpeedChange']}), tremblements {r['screenShakes']}, sauts de cap {r['headingJumps']}, pas/image max {r['maxStepsPerFrame']}, images sans pas {r['framesWithoutStep']}", flush=True)
        await b.close()
    json.dump({'note': 'horloge simulée, rendu logiciel ; position du bateau relevée après interpolation', 'rows': rows, 'errors': errors}, open(OUT, 'w'), ensure_ascii=False, indent=1)
    print('erreurs :', errors or 'aucune')
asyncio.run(main())
