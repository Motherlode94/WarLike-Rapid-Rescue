// Boucle de jeu et gestion des états (menu, partie, pause, fin). Assemble la
// simulation pure (core/sim.js) et les vues.
import { CFG, VERSION, OBJECTIVE } from './config.js';
import { createSim, stepSim } from './sim.js';
import { computeResult } from '../missions/mission.js';
import { createStage, disposeTree } from '../rendering/stage.js';
import { defaultQuality } from '../rendering/quality.js';
import { PALETTES } from '../rendering/sky.js';
import { createFollowCamera } from '../rendering/camera.js';
import { createWater } from '../water/water.js';
import { createFx } from '../water/fx.js';
import { createBoatView } from '../boat/boatView.js';
import { createSurvivorViews } from '../rescue/survivorView.js';
import { createTowView } from '../towing/towView.js';
import { buildCanyon } from '../world/canyonView.js';
import { buildProps } from '../world/propsView.js';
import { buildZones } from '../world/zoneView.js';
import { buildThings } from '../world/thingsView.js';
import { LEVELS, LEVEL_ORDER } from '../world/levels.js';
import { createInput } from '../input/input.js';
import { createAudio } from '../audio/audio.js';
import { loadSave, storeSave } from '../save/save.js';
import { loadout, applyRewards } from '../save/profile.js';
import { computeRewards, gradeFor } from '../progress/economy.js';
import { createGarage, renderWallet } from '../ui/garage.js';
import { createJournal, renderSecondary } from '../ui/journal.js';
import { recordRun, refreshChallenges, dailyCourse, medalCount } from '../missions/challenges.js';
import { createHud } from '../ui/hud.js';
import { createMenus } from '../ui/menus.js';

export function startGame() {
  const save = loadSave();
  const stage = createStage(document.getElementById('c'));
  const { scene } = stage;
  const water = createWater(scene), fx = createFx(scene), boatView = createBoatView(scene), tow = createTowView(scene);
  const cam = createFollowCamera(stage.camera), audio = createAudio(), hud = createHud();

  let state = 'menu', mode = 'canyon', seed = CFG.CLASSIC_SEED, sim = null, t = 0, autoQuality = defaultQuality();
  let worldKey = null, canyon = null, props = null, zones = null, survivors = null, things = null, fogK = 0;
  const levelId = () => (mode === 'random' ? 'canyon' : mode === 'daily' ? dailyCourse().levelId : mode);

  const input = createInput(() => { if (state === 'play') pause(); else if (state === 'pause') resume(); });
  const persist = () => menus.setStorageWarning(!storeSave(save));

  function qualityName() { return save.settings.quality === 'auto' ? autoQuality : save.settings.quality; }
  function applyQuality() {
    stage.auto = save.settings.quality === 'auto';
    stage.setQuality(qualityName()); water.setQuality(stage.quality); fx.setQuality(stage.quality);
    if (sim) buildWorld(true);
  }
  stage.onAutoDowngrade = name => { autoQuality = name; applyQuality(); hud.toast('Qualité graphique réduite pour rester fluide'); };

  // Construit (ou réutilise) le décor du parcours courant, puis relance la simulation.
  function buildWorld(keepSim) {
    if (!keepSim) sim = createSim(seed, levelId(), loadout(save));
    boatView.setModel(save.profile.boat, save.profile.cosmetics);
    const key = `${mode}:${seed}:${stage.qualityName}`, level = sim.level;
    if (worldKey !== key) {
      for (const g of [canyon, props, zones && zones.group]) if (g) disposeTree(g);
      const palette = mode === 'random' ? (seed % 2 ? PALETTES.day : PALETTES.golden) : PALETTES[level.palette];
      stage.setPalette(palette); water.setTrack(sim.track); water.setPalette(palette, scene.fog);
      canyon = buildCanyon(sim.track, stage.quality, level.theme); props = buildProps(sim.world, sim.track, level.theme); zones = buildZones(sim.world);
      scene.add(canyon, props, zones.group); fx.setObstacles(sim.world.obstacles);
      worldKey = key; survivors && survivors.dispose(); survivors = null;
      hud.setMidTick(sim.track.midZ / (sim.track.endZ + CFG.ZONE_R_END));
    }
    if (!keepSim || !survivors) {
      if (survivors) survivors.dispose(); survivors = createSurvivorViews(scene, sim);
      if (things) { things.dispose(); disposeTree(things.group); }
      things = buildThings(sim, boatView, fx, stage.quality); scene.add(things.group);     // les mécaniques ont un état : reconstruites à chaque partie
      fx.reset(); cam.snap(sim.boat); fogK = 0;
    }
  }

  function play(newMode) {
    audio.unlock(); mode = newMode;
    seed = mode === 'random' ? 1 + Math.floor(Math.random() * 99998) : mode === 'daily' ? dailyCourse().seed : LEVELS[mode].seed;
    if (seed === CFG.CLASSIC_SEED && mode === 'random') seed++;
    begin();
  }
  function begin() {
    buildWorld(false); state = 'play';
    menus.hide(); hud.show(true); input.setMode(save.settings.controls); input.show(true);
    hud.toast(mode === 'city' ? 'Arrêtez-vous près des toits pour embarquer les habitants' : mode === 'storm' ? 'Prenez les vagues de face et visez les tremplins' : `Sauvez au moins ${OBJECTIVE} naufragés et rejoignez l'arrivée`);
  }
  function pause() { state = 'pause'; input.show(false); renderSecondary(save, sim.level.id, mode); menus.show('pause'); }
  function resume() { state = 'play'; menus.hide(); input.setMode(save.settings.controls); input.show(true); last = performance.now(); }
  function quit() { state = 'menu'; hud.show(false); input.show(false); refreshChallenges(save); menus.setBest(save); renderWallet(save, 'mCoins', 'mGrade', 'mXp'); menus.show('menu'); }

  // Garage : la caméra tourne autour du bateau, décalée pour laisser la place au panneau.
  let garAngle = 0.6, garDrag = null;
  const garage = createGarage(save, {
    persist, deny: reason => hud.toast(reason === 'pièces insuffisantes' ? 'Pas assez de pièces' : reason === 'grade insuffisant' ? 'Grade insuffisant' : 'Action impossible'),
    onPreview: id => boatView.setModel(id, save.profile.cosmetics),
    onClose: closeGarage,
  });
  function openGarage() { audio.unlock(); state = 'garage'; menus.hide(); buildWorld(false); garage.open(); }
  function closeGarage() {
    garage.close(); stage.camera.clearViewOffset(); buildWorld(false);          // la simulation repart avec le bateau choisi
    quit();
  }
  document.getElementById('openGarage').addEventListener('click', openGarage);
  const journal = createJournal(save);
  document.getElementById('openJournal').addEventListener('click', () => { journal.open('missions'); menus.show('journal'); });
  document.getElementById('closeJournal').addEventListener('click', () => menus.show('menu'));
  const dragEl = document.getElementById('garDrag');
  dragEl.addEventListener('pointerdown', e => { garDrag = e.clientX; try { dragEl.setPointerCapture(e.pointerId); } catch (_) {} });
  dragEl.addEventListener('pointermove', e => { if (garDrag !== null) { garAngle -= (e.clientX - garDrag) * 0.012; garDrag = e.clientX; } });
  for (const ev of ['pointerup', 'pointercancel']) dragEl.addEventListener(ev, () => { garDrag = null; });
  function finish() {
    state = 'end'; input.show(false);
    const r = computeResult(sim), key = mode, daily = mode === 'daily', record = daily ? r.score > save.challenges.daily.best : r.score > (save.best[key] || 0);
    if (!daily) { if (record) save.best[key] = r.score; save.stars[key] = Math.max(save.stars[key] || 0, r.stars); }
    const rw = computeRewards(r, sim), ch = recordRun(save, { mode, levelId: sim.level.id, boat: save.profile.boat, sim, r });
    for (const l of ch.lines) { rw.lines.push(l); rw.coins += l.coins; }
    const up = applyRewards(save, rw, r);
    save.runs++; persist();
    audio.sfx(r.sunk ? 'sunk' : r.success ? 'win' : 'unload');
    const label = (mode === 'random' ? `Parcours n° ${seed}` : daily ? `Parcours du jour : ${sim.level.name}` : `${sim.level.num} · ${sim.level.name}`) + (r.bonus ? ` — bonus ${r.bonus}` : '');
    setTimeout(() => { if (state === 'end') menus.showEnd(r, `${label}${record && r.score > 0 ? ' — nouveau record !' : !daily && save.best[key] ? ' — record : ' + save.best[key] : ''}`, rw, up, save); }, r.sunk ? 1400 : 300);
  }

  const menus = createMenus(save, {
    onPlay: play, onNext: () => play(mode === 'random' ? 'random' : LEVEL_ORDER[(LEVEL_ORDER.indexOf(mode) + 1) % LEVEL_ORDER.length]), onResume: resume, onRestart: () => { audio.unlock(); begin(); }, onQuit: quit,
    onSetting(key) {
      if (key === 'quality') applyQuality();
      else if (key === 'controls') input.setMode(save.settings.controls);
      else if (key === 'volume') audio.setVolume(save.settings.volume);
      persist();
    },
  });

  function handleEvents() {
    for (const e of sim.events) {
      if (e.type === 'pickup') { audio.sfx('pickup'); hud.toast(e.towed ? 'Naufragé remorqué sur une bouée' : 'Naufragé à bord'); fx.splash(sim.survivors[e.id].fromX, sim.survivors[e.id].fromZ, 10, 3); }
      else if (e.type === 'hit') { audio.sfx('hit'); hud.flash(); fx.splash(e.x, e.z, 22, 5); try { navigator.vibrate && navigator.vibrate(60); } catch (_) {} }
      else if (e.type === 'bump') { audio.sfx('bump'); fx.splash(e.x, e.z, 6, 2.5); }
      else if (e.type === 'lost') { audio.sfx('lost'); hud.toast('Un naufragé a lâché sa bouée : retournez le chercher'); fx.splash(e.x, e.z, 14, 4); }
      else if (e.type === 'unload') { audio.sfx('unload'); hud.toast(`${e.n} naufragé${e.n > 1 ? 's' : ''} en sécurité`); }
      else if (e.type === 'repair') { audio.sfx('repair'); hud.toast('Poste de secours : coque réparée'); }
      else if (e.type === 'full') hud.toast('Bateau complet : débarquez au poste de secours ou à l\'arrivée');
      else if (e.type === 'item') {
        audio.sfx(e.item === 'turbo' ? 'turbo' : 'repair'); fx.splash(e.x, e.z, 10, 3);
        hud.toast({ repair: 'Trousse de réparation : coque +25 %', turbo: 'Turbo !', dinghy: 'Banc supplémentaire : deux places de plus à bord', dog: 'Chien sauvé : +150 points' }[e.item]);
      }
      else if (e.type === 'shock') { audio.sfx('zap'); hud.flash(); hud.toast('Câble sous tension !'); }
      else if (e.type === 'bolt') { if (e.hit) { audio.sfx('thunder'); hud.flash(); hud.toast('Foudroyé !'); } else if (e.near) audio.sfx('thunder'); if (e.hit || e.near) hud.flashWhite(); }
      else if (e.type === 'geyser') { if (e.near) audio.sfx('splash'); }
      else if (e.type === 'jump') { audio.sfx('jump'); hud.toast('Saut !'); }
      else if (e.type === 'wave') { audio.sfx('splash'); fx.splash(e.x, e.z, 24, 5); hud.toast(e.clean ? 'Vague franchie' : 'La vague vous repousse : prenez-la de face'); }
      else if (e.type === 'slalom') { audio.sfx(e.ok ? 'pickup' : 'bump'); hud.toast(e.ok ? `Porte validée ×${e.combo} : +${40 * e.combo}` : 'Porte manquée'); }
      else if (e.type === 'sos') { audio.sfx('sos'); hud.toast(`Appel de détresse : ${e.time} secondes pour intervenir`); }
      else if (e.type === 'gone') { audio.sfx('lost'); hud.toast('Trop tard : un naufragé a été emporté'); }
    }
  }

  // Les tests peuvent remplacer l'entrée du joueur : window.__rr.override = { thr, steer } ou une fonction (sim) => entrée.
  const hook = window.__rr = { VERSION, stage, save, override: null, timeScale: 1, get sim() { return sim; }, get state() { return state; }, play, quit, pause, resume, openGarage, closeGarage, garage, journal };

  let last = performance.now();
  function frame(now) {
    const raw = Math.min(0.05, (now - last) / 1000); last = now;
    const dt = raw * hook.timeScale;
    if (state === 'play') {
      const steps = Math.max(1, Math.round(hook.timeScale));
      for (let i = 0; i < steps && state === 'play'; i++) {
        const inp = hook.override ? (typeof hook.override === 'function' ? hook.override(sim) : hook.override) : input.read();
        stepSim(sim, inp, dt / steps); handleEvents();
        if (sim.state === 'done' || sim.state === 'sunk') finish();
      }
    }
    if (state !== 'pause') {
      t += raw;
      const b = sim.boat, running = state === 'play';
      boatView.update(b, t, raw, running); survivors.update(b, boatView, t, raw); tow.update(sim, boatView);
      fx.update(b, t, raw, running); zones.update(t); water.update(t, b.x, b.z); things.update(t, raw, stage.camera);
      // bancs de brume : la visibilité chute progressivement à l'intérieur
      const inFog = sim.world.things.some(th => th.type === 'fog' && b.z < th.z0 && b.z > th.z1), pal = stage.palette;
      fogK += ((inFog ? 1 : 0) - fogK) * Math.min(1, 1.5 * raw);
      scene.fog.near = pal.fogNear * (1 - fogK * 0.85); scene.fog.far = pal.fogFar * (1 - fogK * 0.75); water.setFog(scene.fog.near, scene.fog.far);
      if (state === 'garage') {
        if (garDrag === null) garAngle += raw * 0.25;
        const c = stage.camera, w = window.innerWidth, h = window.innerHeight, pr = garage.panelRect(), R = (8 + boatView.sternZ * 1.6) * (w < h ? 1.7 : 1);
        c.position.set(b.x + Math.sin(garAngle) * R, 4.2, b.z + Math.cos(garAngle) * R); c.lookAt(b.x, 0.9, b.z);
        if (c.fov !== 46) { c.fov = 46; }
        if (w > h) c.setViewOffset(w, h, pr.width / 2, 0, w, h); else c.setViewOffset(w, h, 0, pr.height / 2 - 30, w, h);
      } else cam.update(b, sim.track, save.settings.camera, stage.baseFov, raw);
      stage.followSun(b.x, b.z);
      if (running) hud.update(sim, raw);
      audio.engine(b.vf, b.thr, running);
    } else audio.engine(0, 0, false);
    stage.tick(raw); stage.render(t);
    requestAnimationFrame(frame);
  }

  document.getElementById('pauseBtn').addEventListener('click', () => { if (state === 'play') pause(); });
  audio.setVolume(save.settings.volume);
  applyQuality(); buildWorld(false);
  refreshChallenges(save); menus.setBest(save); renderWallet(save, 'mCoins', 'mGrade', 'mXp'); menus.show('menu');
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
  // Perte du contexte graphique (pilote, mise en veille, trop d'onglets 3D) : on met en pause et on propose de recharger.
  const cv = stage.renderer.domElement;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state === 'play') pause(); const f = document.getElementById('fatal'); f.hidden = false; f.textContent = "L'affichage 3D a été interrompu par le navigateur. Rechargez la page pour reprendre ; votre progression est conservée."; });
  cv.addEventListener('webglcontextrestored', () => location.reload());
  requestAnimationFrame(frame);
}
