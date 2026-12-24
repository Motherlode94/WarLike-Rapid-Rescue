#!/usr/bin/env python3
"""RR.PERF.02 — Relevé graphique sur les trois niveaux et les trois profils.

Usage : python3 tools/perf-matrix.py SORTIE.json
Survol identique de chaque parcours, simulation à l'arrêt (banc de rendu du jeu), dans
Chrome sans écran en rendu logiciel : les temps par image ne valent que pour comparer
deux versions sur la même machine ; appels de dessin et triangles sont exacts.
"""
import asyncio, functools, http.server, json, os, shutil, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/?fps'; rows = []
    exe = next((p for p in (shutil.which('google-chrome'), shutil.which('chromium')) if p), None)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe, args=['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'])
        page = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page()
        await page.goto(url); await page.wait_for_function('window.__rr && window.__rr.sim'); await page.evaluate("__rr.stage.dynRes = false")
        for level in (sys.argv[2].split(',') if len(sys.argv) > 2 else ('canyon', 'city', 'storm')):
            for q in ('low', 'medium', 'high'):
                await page.evaluate(f"__rr.quit(); document.querySelector('.seg[data-setting=quality] [data-v={q}]').click(); __rr.play('{level}'); document.getElementById('perfBench').textContent = ''")
                await page.wait_for_timeout(1500); start = await page.evaluate("({ calls: __rr.stage.renderer.info.render.calls, tris: __rr.stage.renderer.info.render.triangles })")
                await page.evaluate("__rr.pause()"); await page.wait_for_timeout(300); await page.click('#perfRender')
                await page.wait_for_function("document.getElementById('perfBench').textContent.includes('Rendu seul')", timeout=120000)
                r = await page.evaluate("__rr.perf.report().benches.slice(-1)[0]"); mem = await page.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null")
                rows.append({'level': level, 'quality': q, 'startCalls': start['calls'], 'startTriangles': start['tris'], 'calls': r['avgCalls'], 'triangles': r['avgTriangles'], 'frameMs': r['avgFrameMs'], 'worstMs': r['worstFrameMs'], 'memMb': mem})
                print(level, q, rows[-1], flush=True)
        await b.close()
    json.dump({'version': await asyncio.sleep(0) or open(os.path.join(ROOT, 'package.json')).read().split('"version": "')[1].split('"')[0], 'renderer': 'Chrome sans écran, SwiftShader (rendu logiciel), 1280×720', 'rows': rows}, open(sys.argv[1], 'w'), indent=1)
asyncio.run(main())
