#!/usr/bin/env python3
"""Test navigateur de Rapid Rescue (Playwright + Chrome/Chromium).

Usage : python3 tests/browser-smoke.py [URL] [dossier_captures]
Sert le dépôt en local si aucune URL n'est donnée. Vérifie l'absence d'erreur
console, joue une partie complète avec le pilote automatique et enregistre des
captures PC, mobile portrait et mobile paysage (émulation : ce n'est PAS un test
sur appareil Android physique).
"""
import asyncio, functools, http.server, os, shutil, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'tests', 'captures')
ARGS = ['--proxy-bypass-list=<-loopback>', '--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist']

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/'

async def session(browser, url, name, errors, quality, **ctx):
    page = await (await browser.new_context(**ctx)).new_page()
    page.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    page.on('console', lambda m: errors.append(f'{name}: {m.text}') if m.type == 'error' else None)
    await page.goto(url); await page.wait_for_function('window.__rr && window.__rr.sim')
    await page.evaluate(f"__rr.stage.dynRes = false; __rr.save.settings.quality = '{quality}'; document.querySelector('.seg[data-setting=quality] [data-v={quality}]').click()")
    await page.wait_for_timeout(600); await page.screenshot(path=f'{OUT}/{name}-menu.jpg', type='jpeg', quality=80)
    return page

async def main():
    url = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] else serve()
    os.makedirs(OUT, exist_ok=True); errors = []
    exe = next((p for p in (shutil.which('google-chrome'), shutil.which('chromium'), shutil.which('chromium-browser')) if p), None)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe, args=ARGS)

        # PC : partie complète au pilote automatique, en accéléré
        page = await session(b, url, 'pc', errors, 'high', viewport={'width': 1280, 'height': 720})
        await page.click('.lvl[data-level=canyon]')
        await page.evaluate("""async () => { const { botInput } = await import('./tests/bot.mjs'); const mem = {}; __rr.override = s => botInput(s, mem); __rr.timeScale = 6; __rr.maxSteps = 36; }""")
        shots = 0
        for i in range(240):
            await page.wait_for_timeout(1000)
            st = await page.evaluate("({ s: __rr.state, sim: __rr.sim.state, z: __rr.sim.boat.z, tow: __rr.sim.chain.length, saved: __rr.sim.saved, t: __rr.sim.time })")
            if st['s'] == 'end': break
            if shots < 5 and (i in (3, 9) or (st['tow'] >= 2 and shots < 4 and i % 6 == 0)):
                await page.evaluate("__rr.timeScale = 1"); await page.wait_for_timeout(400)
                await page.screenshot(path=f'{OUT}/pc-play-{shots}.jpg', type='jpeg', quality=85); shots += 1
                await page.evaluate("__rr.timeScale = 6; __rr.maxSteps = 36")
        await page.wait_for_timeout(2500)
        res = await page.evaluate("({ state: __rr.state, sim: __rr.sim.state, saved: __rr.sim.saved, hull: __rr.sim.boat.hull, time: __rr.sim.time, title: document.getElementById('eTitle').textContent })")
        await page.screenshot(path=f'{OUT}/pc-end.jpg', type='jpeg', quality=80)
        print('partie PC :', res)
        assert res['state'] == 'end' and res['sim'] == 'done', 'la partie automatique ne se termine pas'
        coins = await page.evaluate("__rr.save.profile.coins"); rewards = await page.evaluate("document.getElementById('eRewards').children.length")
        print('récompenses :', coins, 'pièces,', rewards, 'lignes'); assert coins > 0 and rewards >= 3, 'récompenses de fin de partie absentes'
        # garage : aperçu des six bateaux, achat, amélioration, cosmétique, puis partie avec le nouveau bateau
        await page.evaluate("__rr.save.profile.coins = 9000; __rr.save.profile.xp = 6000; __rr.quit(); __rr.timeScale = 1")
        await page.click('#openGarage'); await page.wait_for_timeout(900)
        for i, boat in enumerate(['zodiac', 'vedette', 'rapide', 'patrol', 'lourd', 'hover']):
            assert await page.evaluate("__rr.garage.viewing") == boat, f'garage : {boat} attendu'
            await page.wait_for_timeout(500); await page.screenshot(path=f'{OUT}/garage-{i}-{boat}.jpg', type='jpeg', quality=85)
            if boat != 'hover': await page.click('#nextBoat')
        await page.click('#bAction'); await page.wait_for_timeout(300)
        assert await page.evaluate("__rr.save.profile.boat === 'hover' && __rr.save.profile.coins === 9000 - 2200"), "achat de l'aéroglisseur refusé"
        await page.click('#garTabs [data-tab=up]'); await page.click('#tabUp .buy'); await page.wait_for_timeout(200)
        assert await page.evaluate("__rr.save.profile.boats.hover.hull") == 1, 'amélioration non appliquée'
        await page.screenshot(path=f'{OUT}/garage-upgrades.jpg', type='jpeg', quality=85)
        await page.click('#garTabs [data-tab=look]'); await page.click('#tabLook .sw:nth-child(4)'); await page.wait_for_timeout(200)
        for sel in ("#tabLook .swatches:nth-of-type(3) .sw:nth-child(4)", "#tabLook .swatches:nth-of-type(4) .sw:nth-child(2)"):
            pass
        await page.evaluate("""() => { const g = document.querySelectorAll('#tabLook .swatches'); g[2].children[3].click(); document.querySelectorAll('#tabLook .swatches')[3].children[1].click(); }""")
        await page.wait_for_timeout(500)
        look = await page.evaluate("__rr.save.profile.cosmetics"); print('apparence :', look)
        assert look['paint'] == 'blue' and look['sticker'] == 'flame' and look['gear'] == 'flag', 'cosmétiques non appliqués'
        await page.screenshot(path=f'{OUT}/garage-look.jpg', type='jpeg', quality=85)
        await page.click('#garBack'); await page.wait_for_timeout(500)
        stored = await page.evaluate("JSON.parse(localStorage.getItem('wrr_save_v2')).profile.boat"); assert stored == 'hover', 'progression non sauvegardée'
        await page.screenshot(path=f'{OUT}/pc-menu-wallet.jpg', type='jpeg', quality=80)
        # niveaux 2 et 3 (avec l'aéroglisseur) : partie complète au pilote automatique, captures des mécaniques
        for level in ('city', 'storm'):
            await page.evaluate(f"__rr.quit(); __rr.play('{level}'); __rr.timeScale = 6; __rr.maxSteps = 36")
            n = 0
            for i in range(260):
                await page.wait_for_timeout(1000)
                st = await page.evaluate("({ s: __rr.state, t: __rr.sim.time })")
                if st['s'] == 'end': break
                if n < 7 and st['t'] > 6 + n * 11:
                    await page.evaluate("__rr.timeScale = 1"); await page.wait_for_timeout(350)
                    await page.screenshot(path=f'{OUT}/pc-{level}-{n}.jpg', type='jpeg', quality=85); n += 1
                    await page.evaluate("__rr.timeScale = 6; __rr.maxSteps = 36")
            await page.wait_for_timeout(2000)
            res = await page.evaluate("({ state: __rr.state, sim: __rr.sim.state, saved: __rr.sim.saved, hull: __rr.sim.boat.hull, time: __rr.sim.time, bonus: __rr.sim.bonus })")
            print(f'partie {level} :', res)
            assert res['state'] == 'end' and res['sim'] == 'done', f'{level} : la partie automatique ne se termine pas'
            assert await page.evaluate("__rr.sim.spec.id") == 'hover', 'le bateau choisi au garage doit être utilisé en jeu'
        await page.evaluate("__rr.override = null; __rr.timeScale = 1")
        # pause, paramètres, niveau suivant (tempête -> canyon)
        await page.click('#next'); await page.wait_for_timeout(1500)
        await page.keyboard.down('ArrowUp'); await page.wait_for_timeout(2500); await page.keyboard.up('ArrowUp')
        assert await page.evaluate("__rr.sim.boat.vf > 3 && __rr.sim.level.id === 'port'"), 'clavier ou bouton « niveau suivant » inopérant'      # tempête -> port (v0.9)
        await page.evaluate("__rr.quit(); __rr.play('canyon')"); await page.wait_for_timeout(800)
        await page.keyboard.down('ArrowUp'); await page.wait_for_timeout(1500); await page.keyboard.up('ArrowUp')
        await page.screenshot(path=f'{OUT}/pc-next.jpg', type='jpeg', quality=85)
        await page.keyboard.press('Escape'); await page.wait_for_timeout(300)
        assert await page.evaluate("__rr.state") == 'pause', 'pause inopérante'
        await page.click('#pauseSettings'); await page.wait_for_timeout(200); await page.screenshot(path=f'{OUT}/pc-settings.jpg', type='jpeg', quality=80)
        for q in ('low', 'medium'):
            await page.click(f'.seg[data-setting=quality] [data-v={q}]'); await page.wait_for_timeout(700)
        await page.click('#closeSettings'); await page.click('#resume'); await page.wait_for_timeout(800)
        await page.screenshot(path=f'{OUT}/pc-medium.jpg', type='jpeg', quality=85)

        # v0.5 : parcours du jour, missions, médailles, carnet, records
        info = await page.evaluate("({ medals: Object.values(__rr.save.challenges.medals).flat().length, hist: __rr.save.challenges.history.length, seen: __rr.save.challenges.seen.length, daily: __rr.save.challenges.missions.daily.length })")
        print('défis :', info); assert info['hist'] >= 3 and info['seen'] >= 12 and info['daily'] == 3, 'historique, carnet ou missions absents'
        await page.evaluate("__rr.quit()"); await page.click('#openJournal'); await page.wait_for_timeout(300)
        for tab in ('missions', 'medals', 'notebook', 'records'):
            await page.click(f'#journalTabs [data-tab={tab}]'); await page.wait_for_timeout(200); await page.screenshot(path=f'{OUT}/journal-{tab}.jpg', type='jpeg', quality=85)
            assert await page.evaluate("document.getElementById('journalBody').children.length") >= 3, f'onglet {tab} vide'
        await page.click('#closeJournal'); await page.screenshot(path=f'{OUT}/pc-menu-v05.jpg', type='jpeg', quality=85)
        await page.evaluate("""async () => { const { botInput } = await import('./tests/bot.mjs'); const mem = {}; __rr.override = s => botInput(s, mem); __rr.timeScale = 6; __rr.maxSteps = 36; }""")
        await page.click('.lvl[data-level=daily]')
        for i in range(260):
            await page.wait_for_timeout(1000)
            if await page.evaluate("__rr.state") == 'end': break
        await page.wait_for_timeout(2000)
        d = await page.evaluate("({ state: __rr.state, sim: __rr.sim.state, done: __rr.save.challenges.daily.done, best: __rr.save.challenges.daily.best, lines: [...document.querySelectorAll('#eRewards span')].map(e => e.textContent) })")
        print('parcours du jour :', d); await page.screenshot(path=f'{OUT}/pc-daily-end.jpg', type='jpeg', quality=85)
        assert d['sim'] == 'done' and d['done'] and d['best'] > 0 and any('Parcours du jour' in l for l in d['lines']), 'parcours du jour non validé'
        await page.evaluate("__rr.override = null; __rr.timeScale = 1; __rr.quit(); __rr.play('city')"); await page.wait_for_timeout(600)
        await page.keyboard.press('Escape'); await page.wait_for_timeout(300)
        assert await page.evaluate("document.getElementById('pauseSide').children.length") == 4, 'objectifs secondaires absents de la pause'
        await page.screenshot(path=f'{OUT}/pc-pause-objectifs.jpg', type='jpeg', quality=85); await page.evaluate("__rr.quit()")
        # ---------- v0.6 : replays, fantômes, codes de parcours, reprise, manette ----------
        await page.evaluate("""async () => { const { botInput } = await import('./tests/bot.mjs'); const mem = {}; __rr.override = s => botInput(s, mem); __rr.timeScale = 6; __rr.maxSteps = 36; __rr.play('canyon'); }""")
        for i in range(260):
            await page.wait_for_timeout(1000)
            if await page.evaluate("__rr.state") == 'end': break
        await page.wait_for_timeout(1500)
        rep = await page.evaluate("({ steps: __rr.lastReplay.steps, saved: __rr.lastReplay.result.saved, score: __rr.lastReplay.result.score, size: JSON.stringify(__rr.lastReplay).length, code: document.getElementById('eCode').textContent, best: Object.keys(__rr.replays.best).length })")
        print('replay enregistré :', rep); assert rep['steps'] > 1000 and rep['best'] >= 1 and rep['code'].startswith('RR-'), 'replay ou code absent en fin de partie'
        await page.evaluate("__rr.override = null; __rr.timeScale = 1; __rr.maxSteps = undefined")
        await page.click('#eReplay'); await page.wait_for_timeout(2500)
        assert await page.evaluate("__rr.state === 'replay' && __rr.sim.step > 20 && __rr.rp.analysis.verified"), 'lecture du replay inopérante'
        await page.screenshot(path=f'{OUT}/replay-lecture.jpg', type='jpeg', quality=85)
        await page.click('#rPlay'); s1 = await page.evaluate("__rr.sim.step"); await page.wait_for_timeout(600); assert await page.evaluate("__rr.sim.step") == s1, 'pause du replay inopérante'
        await page.evaluate("__rr.seek(2400)"); await page.wait_for_timeout(300); assert await page.evaluate("__rr.sim.step") == 2400, 'navigation temporelle inopérante'
        await page.click('#rInfo'); await page.wait_for_timeout(400); await page.screenshot(path=f'{OUT}/replay-resume.jpg', type='jpeg', quality=85)
        assert await page.evaluate("document.getElementById('rSumBody').children.length") >= 6, 'résumé du replay vide'
        await page.click('#rInfo'); await page.click('#rPlay'); await page.click('#rSpeed'); await page.click('#rSpeed'); await page.click('#rSpeed')
        for i in range(120):
            await page.wait_for_timeout(1000)
            if not await page.evaluate("__rr.rp.playing"): break
        end = await page.evaluate("({ step: __rr.sim.step, saved: __rr.sim.saved, state: __rr.sim.state })"); print('fin du replay :', end)
        assert end['step'] == rep['steps'] and end['saved'] == rep['saved'], 'le replay ne reproduit pas la partie'
        await page.click('#rRestart'); await page.wait_for_timeout(400); assert await page.evaluate("__rr.sim.step < __rr.rp.analysis.steps / 2 && __rr.rp.playing"), 'redémarrage du replay inopérant'
        await page.click('#rClose'); await page.wait_for_timeout(300)
        imp = await page.evaluate("""() => { const text = JSON.stringify(__rr.lastReplay), good = __rr.importReplay(text), bad = JSON.parse(text); bad.result.score += 999; const forged = __rr.importReplay(JSON.stringify(bad)); const old = JSON.parse(text); old.sim = 99;
            return { good, forged, old: __rr.importReplay(JSON.stringify(old)), junk: __rr.importReplay('bonjour') }; }""")
        print('import :', imp); assert imp['good']['ok'] and imp['good']['verified'] and imp['forged']['ok'] and not imp['forged']['verified'] and not imp['old']['ok'] and not imp['junk']['ok'], 'validation des replays importés'
        await page.click('#openJournal'); await page.click('#journalTabs [data-tab=replays]'); await page.wait_for_timeout(300); await page.screenshot(path=f'{OUT}/journal-replays.jpg', type='jpeg', quality=85); await page.click('#closeJournal')
        # fantôme : même parcours, le meilleur passage est affiché sans influencer la partie
        await page.evaluate("__rr.save.settings.ghost = 'best'; __rr.play('canyon')"); await page.keyboard.down('ArrowUp'); await page.wait_for_timeout(4500)
        g = await page.evaluate("({ ghost: __rr.ghost, label: document.getElementById('ghostDelta').textContent })"); print('fantôme :', g)
        await page.screenshot(path=f'{OUT}/fantome.jpg', type='jpeg', quality=85); await page.keyboard.up('ArrowUp')
        assert g['ghost'] and 'Fantôme' in g['label'], 'fantôme absent'
        assert await page.evaluate("(__rr.quit(), __rr.play({ mode: 'custom', level: 'city', seed: 7, rules: { d: 1, m: 0 }, boat: null }), __rr.ghost)") == False, 'un fantôme ne doit pas apparaître sur un parcours différent'
        # interruption : rechargement en pleine partie, puis reprise au même pas
        await page.keyboard.down('ArrowUp'); await page.wait_for_timeout(4000); await page.keyboard.up('ArrowUp')
        saved = await page.evaluate("(__rr.pause(), { step: __rr.sim.step, x: __rr.sim.boat.x, z: __rr.sim.boat.z })")
        await page.reload(); await page.wait_for_function('window.__rr && window.__rr.sim'); await page.evaluate("__rr.stage.dynRes = false")
        assert await page.evaluate("!document.getElementById('resumeRun').hidden"), 'reprise non proposée après rechargement'
        await page.screenshot(path=f'{OUT}/reprise-menu.jpg', type='jpeg', quality=80); await page.click('#resumeRun'); await page.wait_for_timeout(500)
        back = await page.evaluate("({ state: __rr.state, step: __rr.sim.step, x: __rr.sim.boat.x, z: __rr.sim.boat.z, level: __rr.sim.level.id })"); print('reprise :', saved, '->', back)
        assert back['state'] == 'pause' and back['step'] == saved['step'] and abs(back['x'] - saved['x']) < 1e-9 and abs(back['z'] - saved['z']) < 1e-9 and back['level'] == 'city', 'la partie reprise diffère de la partie interrompue'
        await page.click('#resume'); await page.wait_for_timeout(500); assert await page.evaluate("__rr.state") == 'play'
        # manette (API simulée : ce n'est pas un essai avec une vraie manette)
        await page.evaluate("navigator.getGamepads = () => [{ connected: true, axes: [0.8, 0], buttons: Array.from({ length: 12 }, (_, i) => ({ pressed: i === 7, value: i === 7 ? 1 : 0 })) }]")
        v0 = await page.evaluate("__rr.sim.stats.hits + __rr.sim.stats.bumps"); await page.wait_for_timeout(1500); pad = await page.evaluate("({ vf: __rr.sim.boat.vf, st: __rr.sim.boat.st, touch: __rr.sim.stats.hits + __rr.sim.stats.bumps })"); print('manette simulée :', pad)
        # le braquage maintenu peut envoyer le bateau contre la rive : un rebond est alors normal
        assert (pad['vf'] > 3 or pad['touch'] > v0) and pad['st'] < -0.4, 'manette simulée sans effet'
        await page.evaluate("navigator.getGamepads = () => []; __rr.quit()")
        # codes de parcours : création, refus d'un code faux, import d'un code valide, partie personnalisée
        await page.click('#openCourse'); await page.click('#ccLevel button:nth-child(3)'); await page.click('#ccDiff button:nth-child(3)'); await page.click('#ccMods button:nth-child(1)'); await page.click('#ccBoat button:nth-child(4)')
        await page.fill('#ccSeed', '4242'); await page.dispatch_event('#ccSeed', 'change'); code = await page.input_value('#ccCode'); print('code :', code)
        await page.fill('#ccImport', 'RR-0000000-00'); await page.click('#ccLoad'); bad = await page.text_content('#ccMsg'); assert 'erroné' in bad or 'règles' in bad, 'code invalide accepté'
        await page.click('#ccLevel button:nth-child(1)'); await page.fill('#ccImport', code.lower()); await page.click('#ccLoad'); assert 'valide' in await page.text_content('#ccMsg') and await page.input_value('#ccCode') == code, 'import de code inopérant'
        await page.screenshot(path=f'{OUT}/parcours-code.jpg', type='jpeg', quality=85); await page.click('#ccPlay'); await page.wait_for_timeout(800)
        cc = await page.evaluate("({ c: __rr.course, boat: __rr.sim.spec.id, rules: __rr.sim.rules, state: __rr.state })"); print('parcours personnalisé :', cc)
        assert cc['c']['mode'] == 'custom' and cc['c']['level'] == 'storm' and cc['c']['seed'] == 4242 and cc['boat'] == 'rapide' and cc['rules'] == {'d': 2, 'm': 1, 'mode': 'arcade'}, 'parcours personnalisé incorrect'
        await page.screenshot(path=f'{OUT}/parcours-personnalise.jpg', type='jpeg', quality=85); await page.evaluate("__rr.quit()")
        # recharge : la progression doit survivre à un rechargement de la page
        await page.reload(); await page.wait_for_function('window.__rr && window.__rr.sim')
        assert await page.evaluate("__rr.save.profile.boat === 'hover' && __rr.save.profile.boats.hover.hull === 1 && __rr.save.version === 10"), 'progression perdue au rechargement'
        # instrumentation ?fps : panneau, banc de simulation, banc de rendu, export
        await page.goto(url + '?fps'); await page.wait_for_function('window.__rr && window.__rr.sim'); await page.evaluate("__rr.stage.dynRes = false"); await page.click('.lvl[data-level=city]')
        await page.keyboard.down('ArrowUp'); await page.wait_for_timeout(3500); await page.keyboard.up('ArrowUp')
        txt = await page.text_content('#perfText'); print('mesures :', ' | '.join(txt.split('\n')))
        for word in ('IPS', 'simulation', 'rendu CPU', 'GPU', 'survivants', 'bouées', 'objets actifs', 'appels', 'triangles', 'résolution', 'profil', 'mémoire'): assert word in txt, f'mesure absente : {word}'
        await page.screenshot(path=f'{OUT}/mesures.jpg', type='jpeg', quality=85)
        await page.click('#perfSim'); b1 = await page.text_content('#perfBench'); print(b1); assert 'µs par pas' in b1
        await page.evaluate("__rr.pause()"); await page.click('#perfRender'); await page.wait_for_function("document.getElementById('perfBench').textContent.includes('Rendu seul')", timeout=60000)
        print(await page.text_content('#perfBench')); report = await page.evaluate("(() => { const r = __rr.perf.report(); return { benches: r.benches.length, samples: r.samples.length, keys: Object.keys(r.samples[0] || {}).length, ua: !!r.userAgent }; })()")
        print('rapport :', report); assert report['benches'] == 2 and report['samples'] >= 3 and report['keys'] >= 18, 'export des mesures incomplet'
        await page.evaluate("__rr.quit()")
        # hors ligne : le service worker doit servir le jeu sans réseau (émulation Chrome, pas une installation PWA sur téléphone)
        await page.goto(url); await page.wait_for_function('window.__rr && window.__rr.sim')
        ready = await page.evaluate("Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 15000))])"); await page.wait_for_timeout(2500)
        await page.context.set_offline(True)
        try:
            await page.reload(); await page.wait_for_function('window.__rr && window.__rr.sim', timeout=20000); off = await page.evaluate("({ v: __rr.VERSION, lvl: document.querySelectorAll('.lvl').length })")
        except Exception as e: off = {'erreur': str(e)[:120]}
        await page.context.set_offline(False); print('service worker prêt :', ready, '— hors ligne :', off)
        assert ready and off.get('lvl') == 9, 'le jeu ne se charge pas hors ligne'

        # Mobile émulé : portrait puis paysage, commandes tactiles
        for name, vp in (('portrait', {'width': 412, 'height': 915}), ('paysage', {'width': 915, 'height': 412})):
            page = await session(b, url, name, errors, 'medium', viewport=vp, has_touch=True, is_mobile=True, device_scale_factor=2)
            await page.tap('.lvl[data-level=canyon]'); await page.wait_for_timeout(500)
            cdp = await page.context.new_cdp_session(page)
            x, y = vp['width'] - 60, vp['height'] - 60      # bouton des gaz
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]})
            await page.wait_for_timeout(600)
            jx, jy = 90, vp['height'] - 150                 # joystick : poussée vers la droite
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}, {'x': jx, 'y': jy, 'id': 2}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y, 'id': 1}, {'x': jx + 40, 'y': jy, 'id': 2}]})
            await page.wait_for_timeout(1500)
            st = await page.evaluate("({ vf: __rr.sim.boat.vf, st: __rr.sim.boat.st })")
            await page.screenshot(path=f'{OUT}/{name}-play.jpg', type='jpeg', quality=85)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            print(f'tactile {name} :', st)
            assert st['vf'] > 2, f'{name} : le bouton des gaz ne répond pas'
            assert st['st'] < -0.2, f'{name} : le joystick ne répond pas'
            await page.evaluate("__rr.quit()"); await page.tap('#openGarage'); await page.wait_for_timeout(900); await page.tap('#nextBoat'); await page.wait_for_timeout(600)
            await page.screenshot(path=f'{OUT}/{name}-garage.jpg', type='jpeg', quality=85)
            await page.tap('#garBack'); await page.wait_for_timeout(300); await page.evaluate("__rr.play('canyon')"); await page.wait_for_timeout(400)
            for mode in ('buttons', 'swipe'):
                await page.evaluate(f"__rr.pause(); document.querySelector('.seg[data-setting=controls] [data-v={mode}]').click(); __rr.resume()")
                await page.wait_for_timeout(700); await page.screenshot(path=f'{OUT}/{name}-{mode}.jpg', type='jpeg', quality=80)
        await b.close()
    print('erreurs console :', errors or 'aucune')
    assert not errors, 'erreurs console'
    print('OK')

asyncio.run(main())
