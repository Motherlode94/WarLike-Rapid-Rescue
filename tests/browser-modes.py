#!/usr/bin/env python3
"""Test navigateur de la v0.7 (Playwright + Chrome sans écran, rendu logiciel).

Usage : python3 tests/browser-modes.py [dossier_captures]
Vérifie l'écran des modes, une partie par mode au pilote automatique, la fin volontaire de
l'exploration libre, la lecture d'un replay v0.6, l'égalité de la simulation entre profils
graphiques, la perte puis la restauration du contexte WebGL, le panneau de diagnostic et son
export. Ce sont des tests AUTOMATISÉS sur machine sans carte graphique : ni essai Android
physique, ni mesure de performance représentative.
"""
import asyncio, functools, http.server, json, os, shutil, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tests', 'captures')
ARGS = ['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist']
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
BOT = "async () => { const { botInput } = await import('./tests/bot.mjs'); const mem = {}; __rr.override = s => botInput(s, mem); __rr.timeScale = 8; __rr.maxSteps = 48; }"

async def run_to_end(page, limit=300):
    for _ in range(limit):
        await page.wait_for_timeout(500)
        if await page.evaluate("__rr.state") == 'end': await page.wait_for_timeout(2600); return True      # l'écran de fin s'affiche après un court délai
    print('bloqué :', await page.evaluate("({ s: __rr.state, sim: __rr.sim.state, step: __rr.sim.step, z: __rr.sim.boat.z, hull: __rr.sim.boat.hull, ts: __rr.timeScale })"))
    return False

async def main():
    os.makedirs(OUT, exist_ok=True); errors = []
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/'
    exe = next((p for p in (shutil.which('google-chrome'), shutil.which('chromium')) if p), None)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe, args=ARGS)
        page = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page()
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        await page.goto(url + '?fps'); await page.wait_for_function('window.__rr && window.__rr.sim')
        await page.evaluate("__rr.stage.dynRes = false; document.querySelector('.seg[data-setting=quality] [data-v=low]').click()")

        # Écran des modes : sept modes, description, code R2, aller-retour par le code
        await page.click('#openCourse'); await page.wait_for_timeout(300)
        n = await page.evaluate("document.querySelectorAll('#ccMode button').length"); assert n == 7, f'{n} modes affichés'
        arc = await page.input_value('#ccCode'); assert arc.startswith('RR-'), arc
        await page.click('#ccMode button:nth-child(2)'); await page.click('#ccLevel button:nth-child(2)'); await page.click('#ccDiff button:nth-child(3)')
        code = await page.input_value('#ccCode'); info = await page.text_content('#ccInfo'); print('code contre-la-montre :', code)
        assert code.startswith('R2-') and 'Objectif' in info and 'Échec' in info and 'Record personnel' in info, 'écran des modes incomplet'
        await page.screenshot(path=f'{OUT}/modes-ecran.jpg', type='jpeg', quality=85)
        await page.click('#ccMode button:nth-child(1)'); await page.fill('#ccImport', code); await page.click('#ccLoad')
        assert await page.input_value('#ccCode') == code, 'le code importé ne redonne pas le même parcours'
        await page.fill('#ccImport', 'R2-AAAAAAAA-ZZ'); await page.click('#ccLoad'); assert await page.get_attribute('#ccMsg', 'class') == 'warn', 'code invalide accepté'
        await page.evaluate("__rr.quit()")

        # Une partie par mode, les six bateaux et les trois niveaux répartis
        plan = [('time', 'canyon', 'vedette'), ('survival', 'city', 'patrol'), ('urgent', 'storm', 'zodiac'), ('full', 'canyon', 'lourd'), ('endless', 'storm', 'hover'), ('arcade', 'city', 'rapide')]
        for mode, level, boat in plan:
            coins0 = await page.evaluate("__rr.save.profile.coins")
            await page.evaluate(f"__rr.play({{ mode: 'custom', level: '{level}', seed: 4242, rules: {{ d: 1, m: 0, mode: '{mode}' }}, boat: '{boat}' }})"); await page.evaluate(BOT)
            if mode == 'endless': await page.evaluate("__rr.sim.boat.hull = 30")      # abrège la partie infinie
            await page.wait_for_timeout(1200); hudm = await page.evaluate("document.getElementById('modeInfo').textContent")
            ok = await run_to_end(page)
            if not ok: print('erreurs :', errors)
            assert ok, f'{mode} : la partie ne se termine pas'
            r = await page.evaluate("({ sim: __rr.sim.state, mode: __rr.sim.mode, saved: __rr.sim.saved, title: document.getElementById('eTitle').textContent, coins: __rr.save.profile.coins, st: __rr.save.challenges.modeStats[__rr.sim.mode], rp: __rr.lastReplay && __rr.lastReplay.course.rules.mode, code: document.getElementById('eCode').textContent })")
            print(f'{mode:9s} {level:7s} {boat:8s} → {r["sim"]:6s} sauvés {r["saved"]:2d}  « {r["title"]} »  HUD « {hudm} »  pièces +{r["coins"] - coins0}  code {r["code"]}')
            assert r['mode'] == mode and r['rp'] == mode and r['st'] and r['st']['runs'] >= 1, f'{mode} : statistiques ou replay absents'
            assert (mode == 'arcade') == r['code'].startswith('RR-'), f'{mode} : préfixe de code inattendu'
            if mode not in ('arcade',): assert hudm, f'{mode} : indication du mode absente'
            await page.screenshot(path=f'{OUT}/mode-{mode}.jpg', type='jpeg', quality=80)
            # le replay de la partie doit se rejouer à l'identique
            v = await page.evaluate("import('./src/replay/record.js').then(m => { const a = m.analyzeReplay(__rr.lastReplay); return { ok: a.ok, reason: a.reason || '' }; })")
            assert v['ok'], f'{mode} : replay non vérifié ({v["reason"]})'
            await page.evaluate("__rr.quit()")

        # Exploration libre : pas de fin automatique, fin décidée par le joueur, aucune récompense sans sauvetage
        coins0 = await page.evaluate("__rr.save.profile.coins")
        await page.evaluate("__rr.play({ mode: 'custom', level: 'canyon', seed: 7, rules: { d: 1, m: 0, mode: 'free' }, boat: null })"); await page.wait_for_timeout(800)
        await page.evaluate("__rr.pause()"); await page.wait_for_timeout(200); assert await page.is_visible('#endFree'), 'bouton de fin d\'exploration absent'
        await page.click('#endFree'); await page.wait_for_timeout(2500)
        fr = await page.evaluate("({ s: __rr.state, title: document.getElementById('eTitle').textContent, coins: __rr.save.profile.coins })"); print('exploration libre sans sauvetage :', fr, 'pièces avant', coins0)
        assert fr['s'] == 'end' and fr['coins'] == coins0, 'l\'exploration libre récompense sans sauvetage'
        await page.evaluate("__rr.quit()"); await page.evaluate("__rr.play('canyon')"); await page.wait_for_timeout(300); await page.evaluate("__rr.pause()"); await page.wait_for_timeout(200)
        assert not await page.is_visible('#endFree'), 'bouton d\'exploration visible en Arcade'; await page.evaluate("__rr.quit()")

        # Replay enregistré par la v0.6 : importé, rejoué, même résultat
        old = json.load(open(os.path.join(ROOT, 'tests', 'fixtures', 'replays-v0.6.json')))['city']
        imp = await page.evaluate("r => import('./src/replay/record.js').then(m => { const v = m.validateReplay(r), a = m.analyzeReplay(r); return { v: v.ok, a: a.ok, same: a.ok && a.result.score === r.result.score, format: r.v }; })", old)
        print('replay v0.6 :', imp); assert imp['v'] and imp['a'] and imp['same'] and imp['format'] == 1, 'replay v0.6 non relu'

        # Même simulation quel que soit le profil graphique : la même partie rejouée à l'écran en bas puis en élevé
        hashes = {}
        rp = await page.evaluate("__rr.replays.list ? null : null")
        for q in ('low', 'high'):
            await page.evaluate(f"document.querySelector('.seg[data-setting=quality] [data-v={q}]').click()")
            await page.evaluate("r => __rr.watchReplay(r)", old); await page.evaluate("__rr.rp && (__rr.rp.speed = 8)")
            await page.wait_for_timeout(600); await page.evaluate("__rr.seek(1e9)"); await page.wait_for_timeout(1500)
            hashes[q] = await page.evaluate("import('./src/replay/record.js').then(m => ({ h: m.stateHash(__rr.sim), step: __rr.sim.step, saved: __rr.sim.saved }))")
            await page.evaluate("__rr.closeReplay ? __rr.closeReplay() : __rr.quit()")
        print('profils graphiques :', hashes, '— attendu', old['hash'] if 'hash' in old else old.get('end'))
        assert hashes['low'] == hashes['high'], 'la simulation dépend du profil graphique'
        await page.evaluate("document.querySelector('.seg[data-setting=quality] [data-v=low]').click(); __rr.quit()")

        # Perte puis restauration du contexte WebGL en pleine partie
        await page.evaluate("__rr.play('city')"); await page.evaluate(BOT); await page.evaluate("__rr.timeScale = 1; __rr.maxSteps = undefined"); await page.wait_for_timeout(2500)
        before = await page.evaluate("({ step: __rr.sim.step, z: __rr.sim.boat.z })")
        await page.evaluate("window.__ext = __rr.stage.renderer.getContext().getExtension('WEBGL_lose_context'); __ext.loseContext()"); await page.wait_for_timeout(800)
        lost = await page.evaluate("({ state: __rr.state, fatal: !document.getElementById('fatal').hidden, step: __rr.sim.step, saved: !!localStorage.getItem('wrr_run') })"); print('contexte perdu :', lost)
        assert lost['state'] == 'pause' and lost['fatal'] and lost['saved'], 'perte de contexte mal gérée'
        await page.evaluate("__ext.restoreContext()"); await page.wait_for_timeout(1500)
        await page.evaluate("__rr.resume()"); await page.wait_for_timeout(2000)
        back = await page.evaluate("({ state: __rr.state, fatal: !document.getElementById('fatal').hidden, step: __rr.sim.step, calls: __rr.stage.renderer.info.render.calls, tris: __rr.stage.renderer.info.render.triangles })"); print('contexte restauré :', back)
        assert back['state'] == 'play' and not back['fatal'] and back['step'] > lost['step'] and back['calls'] > 20, 'restauration du contexte incomplète'
        await page.screenshot(path=f'{OUT}/contexte-restaure.jpg', type='jpeg', quality=85)

        # Panneau de diagnostic et rapport exporté
        await page.wait_for_timeout(1200); txt = await page.text_content('#perfText'); print(txt)
        for word in ('position', 'vitesse', 'collisions', 'corrections', 'pénétration', 'simulation', 'rendu CPU', 'changements de résolution', 'pas/image', 'contexte perdu 1, restauré 1'): assert word in txt, f'diagnostic absent : {word}'
        rep = await page.evaluate("(() => { const r = __rr.perf.report({ demo: 1 }); return { run: !!r.run, anomalies: r.anomalies.map(a => a.kind), lost: r.contextLost, restored: r.contextRestored, keys: Object.keys(r.samples.slice(-1)[0]) }; })()"); print('rapport :', rep)
        assert rep['run'] and rep['lost'] == 1 and rep['restored'] == 1 and 'fixN' in rep['keys'] and 'penMax' in rep['keys'] and 'scaleChanges' in rep['keys'], 'rapport de diagnostic incomplet'
        await page.screenshot(path=f'{OUT}/diagnostic.jpg', type='jpeg', quality=85)
        await page.evaluate("__rr.quit()")

        # Écran Missions : médailles et statistiques des modes
        await page.click('#openJournal'); await page.wait_for_timeout(300); await page.click('#journal [data-tab=medals]'); t1 = await page.text_content('#journal')
        await page.click('#journal [data-tab=records]'); t2 = await page.text_content('#journal'); assert 'Médailles des modes' in t1 and 'Statistiques par mode' in t2, 'modes absents de l\'écran Missions'
        await page.screenshot(path=f'{OUT}/modes-records.jpg', type='jpeg', quality=85)

        # v0.9 — menus : niveaux principaux, catégorie saisonnière, enchaînement « niveau suivant »
        await page.evaluate("__rr.quit()"); await page.wait_for_timeout(300)
        cards = await page.evaluate("[...document.querySelectorAll('#levels > *')].map(e => e.dataset.level || e.id)"); print('menu :', cards)
        assert cards == ['openCampaign', 'canyon', 'city', 'storm', 'port', 'wreck', 'random', 'daily', 'seasonal', 'noel'], 'ordre du menu inattendu'
        await page.evaluate("document.querySelector('.seg[data-setting=quality] [data-v=high]').click()")
        for lv, focus in (('port', "t => t.type === 'ship'"), ('wreck', "t => t.type === 'liner'")):
            await page.click(f'.lvl[data-level={lv}]'); await page.wait_for_timeout(1500)
            st = await page.evaluate(f"(() => {{ const s = __rr.sim, t = s.world.things.find({focus}), z = (t.zc !== undefined ? t.zc : t.z) + 26; s.boat.z = z; s.boat.x = s.track.cx(z); s.boat.vf = s.boat.vx = s.boat.vz = 0; return {{ lvl: s.level.id, state: __rr.state, zones: s.world.zones.length }}; }})()")
            await page.wait_for_timeout(2500); await page.screenshot(path=f'{OUT}/niveau-{lv}.jpg', type='jpeg', quality=85); print(lv, ':', st, 'appels', await page.evaluate("__rr.stage.renderer.info.render.calls"))
            assert st['lvl'] == lv and st['state'] == 'play' and st['zones'] == 3, f'{lv} ne démarre pas'
            await page.evaluate("__rr.quit()"); await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('.seg[data-setting=quality] [data-v=low]').click()")
        # une partie complète sur chaque nouveau niveau, puis « niveau suivant » : tempête → port → naufrage → canyon ; Noël → canyon
        for lv in ('port', 'wreck'):
            await page.evaluate(f"__rr.play('{lv}')"); await page.evaluate(BOT); assert await run_to_end(page), f'{lv} : la partie ne se termine pas'
            r = await page.evaluate("({ sim: __rr.sim.state, saved: __rr.sim.saved, title: document.getElementById('eTitle').textContent, found: __rr.sim.found || 0, alerts: __rr.sim.alerts || 0, best: __rr.save.best[__rr.sim.level.id], code: document.getElementById('eCode').textContent })"); print(lv, 'partie :', r)
            assert r['sim'] == 'done' and r['best'] > 0 and r['code'].startswith('R3-'), f'{lv} : fin de partie inattendue'
            await page.evaluate("__rr.override = null; __rr.timeScale = 1; __rr.maxSteps = undefined"); await page.evaluate("__rr.quit()")
        chain = []
        for start in ('storm', 'port', 'wreck', 'noel'):
            await page.evaluate(f"__rr.play('{start}')"); await page.wait_for_timeout(400); await page.evaluate("(() => { const s = __rr.sim, z = s.world.zones.find(z => z.final); s.saved = 9; s.boat.x = z.x; s.boat.z = z.z; s.boat.vf = s.boat.vx = s.boat.vz = 0; })()")
            for _ in range(40):
                await page.wait_for_timeout(300)
                if await page.evaluate("__rr.state") == 'end': break
            await page.wait_for_timeout(2700); await page.click('#next'); await page.wait_for_timeout(700); chain.append((start, await page.evaluate("__rr.sim.level.id"))); await page.evaluate("__rr.quit()")
        print('niveau suivant :', chain); assert chain == [('storm', 'port'), ('port', 'wreck'), ('wreck', 'canyon'), ('noel', 'canyon')], 'enchaînement des niveaux inattendu'
        # l'écran des modes propose les six niveaux, avec un code R3 pour les nouveaux
        await page.click('#openCourse'); await page.wait_for_timeout(300); assert await page.evaluate("document.querySelectorAll('#ccLevel button').length") == 6
        await page.click('#ccLevel button:nth-child(6)'); assert (await page.input_value('#ccCode')).startswith('R3-'); await page.evaluate("__rr.quit()")

        # v0.10 — assistant de certification : ouverture depuis les paramètres, saisie, constats automatiques, rapport
        await page.click('#openSettings'); await page.wait_for_timeout(200); await page.click('#openCert'); await page.wait_for_timeout(300)
        n = await page.evaluate("document.querySelectorAll('#cert [data-step]').length"); assert n == 11, f'{n} essais affichés'
        await page.click('#cert [data-step=levels] button:nth-of-type(1)'); await page.fill('#cert [data-step=levels] input', 'essai automatisé')
        await page.dispatch_event('#cert [data-step=levels] input', 'change')
        rep = await page.evaluate("(() => { const r = __rr.cert.report(); return { kind: r.kind, game: r.game, first: r.steps[0], complete: r.complete, device: Object.keys(r.device).length, measures: !!r.measures, pad: r.steps.find(s => s.id === 'pad') }; })()"); print('certification :', rep)
        assert rep['first']['result'] == 'réussi' and rep['first']['note'] == 'essai automatisé' and not rep['complete'] and rep['device'] >= 10 and rep['measures'] and rep['pad']['result'] == 'non testé', 'rapport de certification incorrect'
        await page.screenshot(path=f'{OUT}/certification.jpg', type='jpeg', quality=85); await page.click('#certClose'); await page.evaluate("__rr.quit()")
        # canot pris en remorque : il suit avec sa propre inertie, relié par un cordage
        await page.evaluate("__rr.play('wreck')"); await page.wait_for_timeout(600)
        tow = await page.evaluate("new Promise(res => { const s = __rr.sim, p = s.survivors.find(x => x.raft); s.boat.x = p.x; s.boat.z = p.z + 1.5; s.boat.vf = 0; __rr.override = () => ({ thr: 1, steer: 0.4 }); setTimeout(() => res({ towed: s.survivors.filter(x => x.raft && x.state === 'towed').length, chain: s.chain.length, seats: s.seats.filter(Boolean).length }), 3500); })")
        print('canot :', tow); assert tow['towed'] >= 1 and tow['seats'] == 0, 'les passagers du canot doivent être remorqués, pas embarqués'
        await page.screenshot(path=f'{OUT}/canot-remorque.jpg', type='jpeg', quality=85); await page.evaluate("__rr.override = null; __rr.quit()")

        # v0.11 — campagne : écran, chapitres verrouillés, une mission jouée en entier, étoiles enregistrées et payées une fois
        await page.evaluate("__rr.quit()"); await page.wait_for_timeout(300); await page.click('#openCampaign'); await page.wait_for_timeout(300)
        cp = await page.evaluate("({ chapters: [...document.querySelectorAll('#campaign [data-chapter]')].map(e => e.dataset.open), missions: document.querySelectorAll('#campaign [data-mission]').length, locked: document.querySelectorAll('#campaign [data-mission] button:disabled').length })"); print('campagne :', cp)
        assert cp['missions'] == 15 and cp['chapters'][0] == '1' and cp['locked'] >= 3, 'écran de campagne inattendu'
        await page.screenshot(path=f'{OUT}/campagne.jpg', type='jpeg', quality=85)
        coins0 = await page.evaluate("__rr.save.profile.coins"); await page.click('#campaign [data-mission=c1m1] button'); await page.wait_for_timeout(600); await page.evaluate(BOT)
        assert await run_to_end(page), 'campagne : la mission ne se termine pas'
        cr = await page.evaluate("({ last: __rr.lastCampaign, saved: __rr.save.campaign.stars.c1m1 || 0, coins: __rr.save.profile.coins, level: __rr.sim.level.id, seed: __rr.sim.seed, card: document.querySelector('#openCampaign .lvlBest').textContent, end: document.getElementById('end').textContent.includes('Campagne') })"); print('mission c1m1 :', {k: cr[k] for k in ('saved', 'level', 'seed', 'card', 'end')}, 'étoiles', cr['last']['stars'], 'pièces +', cr['coins'] - coins0)
        assert cr['level'] == 'canyon' and cr['seed'] == 71001 and cr['last']['id'] == 'c1m1' and cr['saved'] == cr['last']['stars'] and cr['end'], 'résultat de campagne inattendu'
        if cr['saved']: assert cr['coins'] - coins0 >= cr['saved'] * 40 and cr['card'].startswith(str(cr['saved'])), 'étoiles non payées ou carte non mise à jour'
        # v0.12 — carte de résultat en image, puis comparaison de deux replays depuis la liste
        import base64
        card = await page.evaluate("({ btn: !!document.getElementById('shareCard'), url: __rr.cardDataUrl(), d: __rr.lastResult })"); assert card['btn'] and card['url'].startswith('data:image/png;base64,'), 'carte de résultat absente'
        png = base64.b64decode(card['url'].split(',')[1]); open(f'{OUT}/carte-resultat.png', 'wb').write(png); print('carte de résultat :', len(png), 'octets', {k: card['d'][k] for k in ('title', 'score', 'stars', 'code', 'boat')})
        assert len(png) > 20000 and card['d']['code'].startswith('RR-') and card['d']['score'] > 0, 'carte de résultat incomplète'
        async with page.expect_download() as dl: await page.click('#shareCard')
        name = (await dl.value).suggested_filename; print('fichier proposé :', name); assert name.endswith('.png'), 'la carte ne se télécharge pas'
        await page.evaluate("__rr.override = null; __rr.timeScale = 1; __rr.maxSteps = undefined; __rr.quit()"); await page.wait_for_timeout(300)
        await page.click('#openJournal'); await page.wait_for_timeout(300); await page.click('#journal [data-tab=replays]'); await page.wait_for_timeout(200)
        nb = await page.evaluate("document.querySelectorAll('#journal [data-cmp]').length"); assert nb >= 2, f'{nb} replays comparables'
        await page.click('#journal [data-cmp] >> nth=0'); await page.wait_for_timeout(200); await page.click('#journal [data-cmp] >> nth=-1'); await page.wait_for_timeout(1500)      # le premier et le dernier de la liste : deux replays distincts
        cm = await page.evaluate("({ open: !!document.getElementById('compare'), rows: document.querySelectorAll('#compare tr').length, text: document.getElementById('compare').textContent.slice(0, 400), chart: !!document.getElementById('gapChart') })"); print('comparaison :', cm['rows'], 'lignes, graphique', cm['chart'])
        assert cm['open'] and cm['rows'] == 9 and ('Même parcours' in cm['text'] or 'Parcours différents' in cm['text']), 'comparaison inattendue'
        await page.screenshot(path=f'{OUT}/comparaison.jpg', type='jpeg', quality=85); await page.click('#closeCompare'); await page.evaluate("__rr.quit()")

        # Mobile émulé (ce n'est pas un téléphone réel) : écran des modes en portrait et en paysage
        for name, vp in (('portrait', {'width': 412, 'height': 915}), ('paysage', {'width': 915, 'height': 412})):
            m = await (await b.new_context(viewport=vp, has_touch=True, is_mobile=True, device_scale_factor=2)).new_page()
            m.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e))); await m.goto(url); await m.wait_for_function('window.__rr && window.__rr.sim')
            clipped = await m.evaluate("[...document.querySelectorAll('#menu .btns.row2 .go')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)"); print(f'{name} : boutons qui débordent', clipped); assert not clipped, f'{name} : un bouton du menu déborde'
            await m.evaluate("document.querySelector('.lvl[data-level=noel]').scrollIntoView({block:'center'})"); await m.screenshot(path=f'{OUT}/menu-{name}.jpg', type='jpeg', quality=85)
            await m.tap('#openCourse'); await m.wait_for_timeout(400); await m.tap('#ccMode button:nth-child(7)'); await m.screenshot(path=f'{OUT}/modes-{name}.jpg', type='jpeg', quality=85)
            over = await m.evaluate("document.documentElement.scrollWidth > innerWidth + 1"); assert not over, f'{name} : débordement horizontal'
            await m.evaluate("document.getElementById('ccPlay').scrollIntoView()"); await m.tap('#ccPlay'); await m.wait_for_timeout(1200)
            st = await m.evaluate("({ s: __rr.state, mode: __rr.sim.mode, hud: document.getElementById('modeInfo').textContent })"); print(f'{name} :', st); assert st['s'] == 'play' and st['mode'] == 'endless'
            await m.screenshot(path=f'{OUT}/modes-{name}-jeu.jpg', type='jpeg', quality=85); await m.close()
        await b.close()
    print('erreurs console :', errors or 'aucune'); assert not errors, 'erreurs console'; print('OK')
asyncio.run(main())
