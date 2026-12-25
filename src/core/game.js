// Boucle de jeu et gestion des états (menu, partie, pause, fin, garage, replay, banc de
// rendu). La simulation avance à pas fixe (core/clock.js), indépendamment de la fréquence
// d'affichage ; les commandes de chaque pas sont enregistrées (replay/record.js).
import { CFG, VERSION, SIM_VERSION, OBJECTIVE } from './config.js';
import { stepSim } from './sim.js';
import { SIM_DT, makeClock, advance, resetClock } from './clock.js';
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
import { LEVELS, LEVEL_ORDER, MAIN_LEVELS } from '../world/levels.js';
import { createInput } from '../input/input.js';
import { createAudio } from '../audio/audio.js';
import { loadSave, storeSave } from '../save/save.js';
import { loadout, applyRewards, selectBoat } from '../save/profile.js';
import { MODES } from '../missions/modes.js';
import { createCert } from '../ui/cert.js';
import { HOLD_R, HOLD_SPEED } from '../rescue/rescueSim.js';
import { missionForCourse, awardCampaign } from '../missions/campaign.js';
import { createCampaignUI } from '../ui/campaignUI.js';
import { BOATS } from '../boat/boats.js';
import { exportResultCard, drawResultCard, openCompare } from '../ui/resultCard.js';
import { computeRewards } from '../progress/economy.js';
import { createGarage, renderWallet } from '../ui/garage.js';
import { createJournal, renderSecondary } from '../ui/journal.js';
import { recordRun, refreshChallenges, dailyCourse } from '../missions/challenges.js';
import { createHud } from '../ui/hud.js';
import { createMenus } from '../ui/menus.js';
import { Recorder, quantize, fromQ, encodeInputs, decodeInputs, makeReplay, analyzeReplay, validateReplay, migrateReplay, playReplay, simFromHeader, sameCourse, courseKey, ghostDelta, DEFAULT_RULES, REPLAY_FORMAT, REPLAY_VERSION } from '../replay/record.js';
import { loadReplays, storeReplays, addReplay, loadRun, storeRun, clearRun } from '../replay/store.js';
import { createGhostView } from '../replay/ghostView.js';
import { REFERENCE } from '../replay/reference.js';
import { encodeCourse } from '../replay/code.js';
import { renderReplays, createReplayViewer, createCourseUI, courseLabel, copyText, downloadText } from '../ui/replayUI.js';
import { createPerf } from '../perf/perf.js';

const $ = id => document.getElementById(id);
const levelCourse = id => ({ mode: id, level: id, seed: LEVELS[id].seed, rules: { ...DEFAULT_RULES }, boat: null });

export function startGame() {
  const save = loadSave(), replays = loadReplays(), query = new URLSearchParams(location.search);
  const stage = createStage($('c'));
  const { scene } = stage;
  const water = createWater(scene), fx = createFx(scene), boatView = createBoatView(scene), tow = createTowView(scene), ghost = createGhostView(scene);
  const cam = createFollowCamera(stage.camera), audio = createAudio(), hud = createHud(), clock = makeClock();

  let state = 'menu', course = levelCourse('canyon'), sim = null, recorder = null, t = 0, autoQuality = defaultQuality();
  let worldKey = null, canyon = null, props = null, zones = null, survivors = null, things = null, fogK = 0, mounted = null;
  let ghostPath = null, lastReplay = null, pending = loadRun();
  let rp = null;                                    // lecteur de replay : { replay, analysis, runs, ri, rk, speed, playing }
  let bench = null;                                 // banc de rendu en cours

  const input = createInput(() => { if (state === 'play') pause(); else if (state === 'pause') resume(); });
  const persist = () => menus.setStorageWarning(!storeSave(save));
  const r2 = v => Math.round(v * 100) / 100;
  const perf = createPerf(stage, () => { const b = sim.boat; return { survivors: sim.survivors.filter(s => s.state !== 'gone' && s.state !== 'saved').length, buoys: sim.chain.length, objects: sim.world.obstacles.length + sim.world.things.length + sim.waves.length,
    level: sim.level.id, boat: sim.spec.id, mode: sim.mode, state, step: sim.step, x: r2(b.x), z: r2(b.z), speed: r2(b.vf), kmh: Math.round(Math.abs(b.vf) * CFG.KMH), drift: r2(b.vl), hits: sim.stats.hits, bumps: sim.stats.bumps, fixN: b.fixN || 0, fixSum: r2(b.fixSum || 0) }; });

  function qualityName() { return save.settings.quality === 'auto' ? autoQuality : save.settings.quality; }
  function applyQuality() {
    stage.auto = save.settings.quality === 'auto';
    stage.setQuality(qualityName()); water.setQuality(stage.quality); fx.setQuality(stage.quality);
    if (sim) mount(sim, true);
  }
  stage.onAutoDowngrade = name => { autoQuality = name; applyQuality(); hud.toast('Qualité graphique réduite pour rester fluide'); };

  // ---------- Parcours ----------
  function courseFor(mode) {
    if (mode === 'random') { let seed = 1 + Math.floor(Math.random() * 99998); if (seed === CFG.CLASSIC_SEED) seed++; return { mode, level: 'canyon', seed, rules: { ...DEFAULT_RULES }, boat: null }; }
    if (mode === 'daily') { const d = dailyCourse(); return { mode, level: d.levelId, seed: d.seed, rules: { ...DEFAULT_RULES }, boat: null }; }
    return levelCourse(mode);
  }
  // Bateau utilisé : celui du garage, ou le bateau imposé par le parcours (d'origine, sans améliorations).
  const loadoutFor = c => (c.boat ? { boat: c.boat, upgrades: {}, cosmetics: save.profile.cosmetics } : loadout(save));

  // Installe une simulation à l'écran : décor (reconstruit seulement si le parcours ou la qualité
  // change), puis éléments liés à cette simulation précise (naufragés, mécaniques).
  function mount(s, force) {
    sim = s;
    boatView.setModel(sim.spec.id, save.profile.cosmetics);
    const level = sim.level, key = `${course.mode === 'random'}:${level.id}:${sim.seed}:${stage.qualityName}`;
    if (worldKey !== key) {
      for (const g of [canyon, props, zones && zones.group]) if (g) disposeTree(g);
      const palette = course.mode === 'random' ? (sim.seed % 2 ? PALETTES.day : PALETTES.golden) : PALETTES[level.palette];
      stage.setPalette(palette); water.setTrack(sim.track); water.setPalette(palette, scene.fog);
      canyon = buildCanyon(sim.track, stage.quality, level.theme); props = buildProps(sim.world, sim.track, level.theme); zones = buildZones(sim.world);
      scene.add(canyon, props, zones.group); fx.setObstacles(sim.world.obstacles);
      worldKey = key; mounted = null;
      hud.setMidTick(sim.track.midZ / (sim.track.endZ + CFG.ZONE_R_END));
    }
    if (mounted !== sim || force) {
      if (survivors) survivors.dispose(); survivors = createSurvivorViews(scene, sim);
      if (things) { things.dispose(); disposeTree(things.group); }
      things = buildThings(sim, boatView, fx, stage.quality); scene.add(things.group);
      if (mounted !== sim) { fx.reset(); cam.snap(sim.boat); fogK = 0; }
      mounted = sim;
    }
  }
  const newSim = c => { const lo = loadoutFor(c); return simFromHeader({ course: c, boat: lo.boat, upgrades: lo.upgrades }); };

  // Fantôme choisi dans les paramètres, s'il correspond au parcours joué (même niveau, graine et règles).
  function pickGhost() {
    const kind = save.settings.ghost, cand = kind === 'best' ? replays.best[courseKey(course)] : kind === 'last' ? replays.last : kind === 'import' ? replays.imported : kind === 'ref' ? REFERENCE[course.level] : null;
    ghostPath = null;
    if (!cand || !sameCourse(cand.course, course)) return;
    if (sim.mode === 'endless' || sim.mode === 'free') return;            // parcours sans trajectoire comparable
    const a = analyzeReplay(cand); if (a.ok) ghostPath = a.path;
  }

  function play(arg) { audio.unlock(); course = typeof arg === 'string' ? courseFor(arg) : { ...arg, rules: { d: 1, m: 0, mode: 'arcade', ...arg.rules } }; begin(); }
  function begin() {
    clearRun(); pending = null; recorder = new Recorder(); resetClock(clock);
    mount(newSim(course)); pickGhost(); state = 'play';
    menus.hide(); hud.show(true); input.setMode(save.settings.controls); input.show(true);
    hud.toast(course.mode === 'city' ? 'Ralentissez dans le cercle jaune près des toits pour embarquer les habitants' : course.mode === 'storm' ? 'Prenez les vagues de face et visez les tremplins' : course.mode === 'port' ? 'Méfiez-vous des cargos et des grues ; les bouées jaunes libèrent les personnes coincées' : course.mode === 'wreck' ? 'Cherchez les passagers dans la brume et remorquez les canots' : course.mode === 'noel' ? 'Ramassez les cadeaux et méfiez-vous des glaçons à la dérive'
      : missionForCourse(course) ? `${missionForCourse(course).title} — ${missionForCourse(course).brief}` : sim.mode !== 'arcade' ? `${MODES[sim.mode].name} : ${MODES[sim.mode].goal}` : course.mode === 'custom' ? `Parcours personnalisé : ${courseLabel(course)}` : `Sauvez au moins ${OBJECTIVE} naufragés et rejoignez l'arrivée`);
  }
  function pause() { if (state !== 'play') return; state = 'pause'; input.show(false); saveRun(); renderSecondary(save, sim.level.id, course.mode); $('endFree').hidden = sim.mode !== 'free'; menus.show('pause'); }
  // Exploration libre : c'est le joueur qui décide de la fin. Les récompenses ne portent que sur les personnes réellement sauvées.
  $('endFree').addEventListener('click', () => { if (state === 'pause' && sim.mode === 'free') { sim.state = 'done'; menus.hide(); finish(); } });
  function resume() { state = 'play'; menus.hide(); input.setMode(save.settings.controls); input.show(true); last = performance.now(); resetClock(clock); }
  function toMenu() {
    state = 'menu'; hud.show(false); input.show(false); ghost.hide(); refreshChallenges(save); menus.setBest(save); renderWallet(save, 'mCoins', 'mGrade', 'mXp');
    $('resumeRun').hidden = !pending; if (pending) $('resumeRun').textContent = `Reprendre la partie interrompue (${LEVELS[pending.course.level].name}, ${Math.floor(pending.steps * SIM_DT / 60)}:${String(Math.floor(pending.steps * SIM_DT % 60)).padStart(2, '0')})`;
    menus.show('menu');
  }
  function quit() { clearRun(); pending = null; toMenu(); }

  // ---------- Interruptions : la partie en cours est sauvegardée sous forme de journal ----------
  function runHeader() { return { format: REPLAY_FORMAT, v: REPLAY_VERSION, sim: SIM_VERSION, game: VERSION, date: new Date().toISOString().slice(0, 16), course, boat: sim.spec.id, upgrades: { hull: 0, engine: 0, rudder: 0, seats: 0, tow: 0, ...sim.loadout.upgrades }, steps: recorder.steps, inputs: encodeInputs(recorder.runs) }; }
  function saveRun() { if ((state === 'play' || state === 'pause') && recorder && recorder.steps > 60 && sim.state === 'play') storeRun(runHeader()); }
  function resumeRun() {
    const r = pending; if (!r) return;
    audio.unlock(); course = { ...r.course, rules: { ...r.course.rules } };
    recorder = new Recorder(decodeInputs(r.inputs)); resetClock(clock);
    mount(playReplay(r)); pickGhost(); pending = null;                    // rejeu instantané du journal, puis la partie continue
    hud.show(true); hud.update(sim, 0); state = 'play'; pause(); hud.toast('Partie reprise là où elle s\'était arrêtée');
  }
  $('resumeRun').addEventListener('click', resumeRun);
  const suspend = () => { saveRun(); if (state === 'play') pause(); audio.engine(0, 0, false); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else { last = performance.now(); resetClock(clock); } });
  for (const ev of ['pagehide', 'freeze']) addEventListener(ev, suspend);
  addEventListener('pageshow', () => { last = performance.now(); resetClock(clock); });

  // ---------- Garage ----------
  let garAngle = 0.6, garDrag = null;
  const garage = createGarage(save, {
    persist, deny: reason => hud.toast(reason === 'pièces insuffisantes' ? 'Pas assez de pièces' : reason === 'grade insuffisant' ? 'Grade insuffisant' : 'Action impossible'),
    onPreview: id => boatView.setModel(id, save.profile.cosmetics), onClose: closeGarage,
  });
  function idleSim() { course = levelCourse(LEVELS[course.level] && course.mode !== 'custom' && course.mode !== 'random' ? course.level : 'canyon'); mount(newSim(course)); ghost.hide(); ghostPath = null; }
  // Le garage s'installe à l'entrée du lac d'arrivée, là où la rivière est la plus large,
  // pour que la caméra puisse tourner autour du bateau sans traverser les berges.
  function openGarage() {
    audio.unlock(); state = 'garage'; menus.hide(); idleSim();
    const tr = sim.track, z = -tr.L - 22, b = sim.boat; b.x = tr.cx(z); b.z = z; b.h = Math.atan(tr.dcx(z)) + 0.5; cam.snap(b);
    garage.open();
  }
  function closeGarage() { garage.close(); stage.camera.clearViewOffset(); idleSim(); toMenu(); }
  $('openGarage').addEventListener('click', openGarage);
  const dragEl = $('garDrag');
  dragEl.addEventListener('pointerdown', e => { garDrag = e.clientX; try { dragEl.setPointerCapture(e.pointerId); } catch (_) {} });
  dragEl.addEventListener('pointermove', e => { if (garDrag !== null) { garAngle -= (e.clientX - garDrag) * 0.012; garDrag = e.clientX; } });
  for (const ev of ['pointerup', 'pointercancel']) dragEl.addEventListener(ev, () => { garDrag = null; });

  // ---------- Replays ----------
  const exportReplay = async r => {
    const text = JSON.stringify(r), name = `rapid-rescue-${r.course.level}-${r.course.seed}-${r.result.score}.json`;
    const dl = downloadText(name, text), cp = await copyText(text);
    hud.toast(cp ? 'Replay copié dans le presse-papiers' + (dl ? ' et téléchargé' : '') : dl ? 'Replay téléchargé' : 'Export impossible ici : ouvrez le jeu dans un onglet');
  };
  function importReplay(text) {
    let obj; try { obj = JSON.parse(text); } catch (_) { return { ok: false, reason: 'Texte illisible : ce n\'est pas un fichier de replay.' }; }
    const a = analyzeReplay(obj); if (!a.ok) return a;
    replays.imported = obj; storeReplays(replays); return { ok: true, verified: a.verified };
  }
  const viewer = createReplayViewer({
    state: () => rp, toggle: () => { if (!rp) return; if (!rp.playing && sim.step >= rp.analysis.steps) seek(0); rp.playing = !rp.playing; resetClock(clock); },
    speed: v => { rp.speed = v; }, seek: s => seek(s), close: closeReplay,
  });
  function seek(step) {
    const s = simFromHeader(rp.replay); rp.ri = 0; rp.rk = 0; mount(s); replaySteps(Math.max(0, Math.min(step, rp.analysis.steps)), true);
    cam.snap(sim.boat); fx.reset(); resetClock(clock); if (step === 0) rp.playing = true;
  }
  function replaySteps(n, silent) {
    const inp = { thr: 0, steer: 0 };
    while (n > 0 && rp.ri < rp.runs.length) {
      const run = rp.runs[rp.ri]; inp.thr = fromQ(run[1]); inp.steer = fromQ(run[2]);
      keepPrev(); stepSim(sim, inp, SIM_DT); if (!silent) handleEvents();
      n--; if (++rp.rk >= run[0]) { rp.ri++; rp.rk = 0; }
    }
    if (rp.ri >= rp.runs.length) rp.playing = false;
  }
  function watchReplay(replay) {
    const a = analyzeReplay(replay); if (!a.ok) { hud.toast(a.reason); return; }
    replay = migrateReplay(replay);
    audio.unlock(); course = { ...replay.course, rules: { ...replay.course.rules } };
    rp = { replay, analysis: a, runs: decodeInputs(replay.inputs), ri: 0, rk: 0, speed: 1, playing: true };
    state = 'replay'; menus.hide(); input.show(false); hud.show(true); ghost.hide(); ghostPath = null;
    viewer.open(replay, a); seek(0);
  }
  function closeReplay() { viewer.close(); rp = null; idleSim(); toMenu(); }
  $('eReplay').addEventListener('click', () => { if (lastReplay) watchReplay(lastReplay); });
  $('eCopy').addEventListener('click', async () => hud.toast((await copyText($('eCode').textContent)) ? 'Code copié' : 'Copie impossible ici : sélectionnez le code à la main'));

  const journal = createJournal(save, { replays: body => renderReplays(body, { store: () => replays, watch: watchReplay, exportReplay, importText: importReplay, compare: (a, b) => openCompare(a, b), refresh: () => journal.render() }) });
  $('openJournal').addEventListener('click', () => { journal.open('missions'); menus.show('journal'); });
  $('closeJournal').addEventListener('click', () => menus.show('menu'));
  const courseUI = createCourseUI({ play, toast: t2 => hud.toast(t2), save: () => save, selectBoat: id => { selectBoat(save, id); persist(); } });
  // Assistant de certification sur appareil réel : ?cert dans l'adresse, ou bouton dans les paramètres.
  const cert = createCert({ stage, perf, runHeader: () => (recorder && recorder.steps && sim ? runHeader() : null) });
  { const cb = document.createElement('button'); cb.className = 'go alt'; cb.id = 'openCert'; cb.textContent = 'Certifier cet appareil'; cb.addEventListener('click', () => cert.open()); const anchor = $('closeSettings'); anchor.parentElement.insertBefore(cb, anchor); }
  if (query.has('cert')) cert.open();
  const campaignUI = createCampaignUI({ save: () => save, play }); let lastCampaign = null, lastResult = null;
  { const sb = document.createElement('button'); sb.className = 'go alt'; sb.id = 'shareCard'; sb.textContent = 'Carte de résultat (image)'; sb.addEventListener('click', async () => { if (lastResult) hud.toast('Carte de résultat : ' + await exportResultCard(lastResult)); }); $('next').parentElement.appendChild(sb); }
  $('openCourse').addEventListener('click', () => { courseUI.open(); menus.show('custom'); });
  $('closeCourse').addEventListener('click', () => menus.show('menu'));

  // ---------- Fin de partie ----------
  function finish() {
    state = 'end'; input.show(false); clearRun();
    const r = computeResult(sim), mode = course.mode, key = mode, daily = mode === 'daily', own = !!save.best && key in save.best;
    const own2 = own && sim.mode === 'arcade', record = daily ? r.score > save.challenges.daily.best : own2 && r.score > (save.best[key] || 0);
    if (own2) { if (record) save.best[key] = r.score; save.stars[key] = Math.max(save.stars[key] || 0, r.stars); }
    const rw = computeRewards(r, sim), ch = recordRun(save, { mode, levelId: sim.level.id, boat: sim.spec.id, sim, r });
    for (const l of ch.lines) { rw.lines.push(l); rw.coins += l.coins; }
    // Campagne : si ce parcours est celui d'une mission, ses étoiles sont enregistrées (payées une seule fois).
    const cm = missionForCourse({ ...course, rules: { ...course.rules, mode: sim.mode } }), ca = cm ? awardCampaign(save, cm, r, sim) : null;
    if (ca) { for (const l of ca.lines) { rw.lines.push(l); rw.coins += l.coins; } campaignUI.refresh(); lastCampaign = { id: cm.id, ...ca }; }
    const up = applyRewards(save, rw, r);
    lastReplay = makeReplay(sim, recorder, course, new Date());
    const best = addReplay(replays, lastReplay); storeReplays(replays);
    save.runs++; persist();
    audio.sfx(r.sunk && sim.mode !== 'endless' ? 'sunk' : r.failed ? 'lost' : r.success ? 'win' : 'unload');
    const label = (cm ? `Campagne — ${cm.title} : ${'★'.repeat(ca.stars)}${'☆'.repeat(3 - ca.stars)}` : mode === 'random' ? `Parcours n° ${sim.seed}` : daily ? `Parcours du jour : ${sim.level.name}` : mode === 'custom' ? courseLabel({ ...course, rules: { ...course.rules, mode: sim.mode } }) : `${sim.level.num} · ${sim.level.name}`) + (r.bonus ? ` — bonus ${r.bonus}` : '');
    const tail = record && r.score > 0 ? ' — nouveau record !' : own2 && save.best[key] ? ' — record : ' + save.best[key] : best && !r.sunk ? ' — meilleur replay enregistré' : '';
    $('eCode').textContent = encodeCourse({ ...course, rules: { ...course.rules, mode: sim.mode } });
    lastResult = { title: r.sunk && sim.mode !== 'endless' ? 'Bateau coulé' : r.failed ? (r.reason || 'Mission échouée') : sim.mode === 'free' ? 'Exploration terminée' : sim.mode === 'endless' ? `Secteur ${r.sector + 1} atteint` : r.success ? (r.stars === 3 ? 'Sauvetage parfait' : 'Mission réussie') : 'Objectif non atteint', label, score: r.score, stars: ca ? ca.stars : r.stars, saved: r.saved, total: sim.mode === 'endless' ? 0 : r.total, time: sim.time, hull: r.hull, boat: BOATS[sim.spec.id].name, code: $('eCode').textContent, version: VERSION, date: new Date().toLocaleDateString('fr-FR') };
    setTimeout(() => { if (state === 'end') menus.showEnd(r, label + tail, rw, up, save); }, r.sunk ? 1400 : 300);
  }

  const menus = createMenus(save, {
    onPlay: play, onNext: () => play(LEVEL_ORDER.includes(course.mode) ? MAIN_LEVELS[(MAIN_LEVELS.indexOf(course.mode) + 1) % MAIN_LEVELS.length] : course.mode === 'random' ? 'random' : 'canyon'),
    onResume: resume, onRestart: () => { audio.unlock(); begin(); }, onQuit: quit,
    onSetting(key) {
      if (key === 'quality') applyQuality();
      else if (key === 'controls') input.setMode(save.settings.controls);
      else if (key === 'volume') audio.setVolume(save.settings.volume);
      else if (key === 'diag') perf.toggle(save.settings.diag === 'on');
      persist();
    },
  });

  function handleEvents() {
    for (const e of sim.events) {
      if (e.type === 'pickup') { audio.sfx('pickup'); hud.toast(e.towed ? 'Naufragé remorqué sur une bouée' : 'Naufragé à bord'); fx.splash(sim.survivors[e.id].fromX, sim.survivors[e.id].fromZ, 10, 3); }
      else if (e.type === 'hit') { audio.sfx('hit'); hud.flash(); fx.splash(e.x, e.z, 22, 5); if (state === 'play') try { navigator.vibrate && navigator.vibrate(60); } catch (_) {} }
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
      else if (e.type === 'crane') { if (e.hit) { audio.sfx('hit'); hud.flash(); hud.toast('Un conteneur vous est tombé dessus !'); } else if (e.near) audio.sfx('splash'); }
      else if (e.type === 'unlock') { audio.sfx('repair'); hud.toast('Passerelle abaissée : la personne peut embarquer'); }
      else if (e.type === 'alert') { audio.sfx('sos'); hud.toast(`Nouvel objectif : appel de détresse, ${e.time} secondes pour intervenir`); }
      else if (e.type === 'found') { audio.sfx('pickup'); hud.toast('Passager repéré dans la brume'); }
      else if (e.type === 'sos') { audio.sfx('sos'); hud.toast(`Appel de détresse : ${e.time} secondes pour intervenir`); }
      else if (e.type === 'gone') { audio.sfx('lost'); hud.toast('Trop tard : un naufragé a été emporté'); }
      else if (e.type === 'sector') { audio.sfx('win'); hud.toast(`Secteur ${e.n + 1} : le courant forcit`); cam.snap(sim.boat); fx.reset(); prev.x = sim.boat.x; prev.z = sim.boat.z; prev.h = sim.boat.h; }
    }
  }

  // ---------- Instrumentation : bancs séparés de la simulation et du rendu ----------
  function benchSim() {
    const ref = REFERENCE[sim.level.id], runs = [];
    for (let i = 0; i < 5; i++) { const t0 = performance.now(); playReplay(ref); runs.push(performance.now() - t0); }
    const best = Math.min(...runs), res = { kind: 'simulation', level: sim.level.id, steps: ref.steps, firstMs: Math.round(runs[0] * 10) / 10, bestMs: Math.round(best * 10) / 10, usPerStep: Math.round(best / ref.steps * 1e4) / 10, realtimeFactor: Math.round(ref.steps * SIM_DT * 1000 / best) };
    perf.addBench(res); $('perfBench').textContent = `Simulation seule : ${res.usPerStep} µs par pas (${ref.steps} pas en ${res.bestMs} ms, soit ${res.realtimeFactor}× le temps réel ; premier passage ${res.firstMs} ms).`;
  }
  function benchRender() { if (state !== 'menu' && state !== 'pause') { $('perfBench').textContent = 'Banc de rendu : lancez-le depuis le menu ou la pause.'; return; } bench = { from: state, t: 0, frames: 0, worst: 0, calls: 0, tris: 0, dur: 8 }; state = 'bench'; menus.hide(); $('perfBench').textContent = 'Banc de rendu en cours (8 s, simulation à l\'arrêt)…'; }
  function endBench() {
    const b = bench, res = { kind: 'rendu', level: sim.level.id, quality: stage.qualityName, seconds: b.dur, fps: Math.round(b.frames / b.t * 10) / 10, avgFrameMs: Math.round(b.t / b.frames * 1e4) / 10, worstFrameMs: Math.round(b.worst * 1e4) / 10, avgCalls: Math.round(b.calls / b.frames), avgTriangles: Math.round(b.tris / b.frames) };
    perf.addBench(res); $('perfBench').textContent = `Rendu seul : ${res.fps} images/s (image moyenne ${res.avgFrameMs} ms, pire ${res.worstFrameMs} ms), ${res.avgCalls} appels, ${res.avgTriangles} triangles.`;
    bench = null; cam.snap(sim.boat); if (b.from === 'pause') { state = 'pause'; menus.show('pause'); } else toMenu();
  }
  $('perfSim').addEventListener('click', benchSim); $('perfRender').addEventListener('click', benchRender);
  $('perfExport').addEventListener('click', async () => { const text = JSON.stringify(perf.report(recorder && recorder.steps ? runHeader() : lastReplay)); const dl = downloadText(`rapid-rescue-mesures-${Date.now()}.json`, text), cp = await copyText(text); $('perfBench').textContent = cp ? 'Relevés copiés dans le presse-papiers' + (dl ? ' et téléchargés.' : '.') : dl ? 'Relevés téléchargés.' : 'Export impossible dans ce cadre.'; });
  addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); perf.toggle(); } });

  // Les tests peuvent remplacer l'entrée du joueur (override), accélérer le temps (timeScale, maxSteps) et piloter les écrans.
  const hook = window.__rr = { cert, openCompare, get lastResult() { return lastResult; }, cardDataUrl: () => (lastResult ? drawResultCard(document.createElement('canvas'), lastResult).toDataURL('image/png') : null), campaignUI, get lastCampaign() { return lastCampaign; }, VERSION, SIM_VERSION, stage, save, replays, perf, override: null, timeScale: 1, maxSteps: undefined, clock,
    get save() { return save; }, get sim() { return sim; }, get boatView() { return boatView; }, get state() { return state; }, get course() { return course; }, get rp() { return rp; }, get ghost() { return !!ghostPath; }, get lastReplay() { return lastReplay; }, get pending() { return pending; },
    play, quit, pause, resume, openGarage, closeGarage, garage, journal, watchReplay, closeReplay, importReplay, resumeRun, saveRun, seek: s => seek(s) };

  // Positions précédentes, pour interpoler le rendu entre deux pas de simulation.
  const prev = { x: 0, z: 0, h: 0 };
  function keepPrev() { const b = sim.boat; prev.x = b.x; prev.z = b.z; prev.h = b.h; for (const s of sim.chain) { s.px = s.x; s.pz = s.z; } }

  let last = performance.now(), deltaT = 0, rubN = 0, rubRun = 0, rubT = -9, holdHintT = -9;
  // Vignette : assombrit légèrement les bords de l'image pour recentrer le regard (simple calque, sans coût de rendu 3D).
  { const vg = document.createElement('div'); vg.id = 'vignette'; vg.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 55%,rgba(0,0,0,0) 52%,rgba(4,14,22,.42) 100%)'; stage.renderer.domElement.after(vg); }
  function frame(now) {
    const raw = Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now;
    let steps = 0; const t0 = performance.now();
    if (state === 'play') {
      const n = advance(clock, raw * hook.timeScale, hook.maxSteps);
      if (n) {
        // Le joueur est lu une fois par image et sa commande vaut pour chaque pas ; un pilote de test est interrogé à chaque pas.
        const auto = typeof hook.override === 'function'; let tq = 0, sq = 0; const q = { thr: 0, steer: 0 };
        for (let i = 0; i < n && state === 'play'; i++) {
          if (i === 0 || auto) { const inp = hook.override ? (auto ? hook.override(sim) : hook.override) : input.read(); tq = quantize(inp.thr); sq = quantize(inp.steer); q.thr = fromQ(tq); q.steer = fromQ(sq); }
          keepPrev(); recorder.push(tq, sq); stepSim(sim, q, SIM_DT); steps++; handleEvents();
          // Frottement prolongé contre une berge ou un obstacle : gerbe et bruit, pour que le contact se voie (affichage seul).
          { const fix = sim.boat.fixN || 0; if (fix < rubN) { rubN = fix; rubT = -9; } if (fix > rubN) { rubN = fix; if (++rubRun >= 6 && Math.abs(sim.time - rubT) > 0.35) { rubT = sim.time; if (!rp) audio.sfx('bump'); fx.splash(sim.boat.x, sim.boat.z, 4, 2); } } else rubRun = 0; }
          if (sim.time < holdHintT) holdHintT = -9;
          if (sim.rv >= 2 && !rp && sim.time - holdHintT > 3.5) for (const s of sim.survivors) if (s.hold && s.state === 'water' && Math.abs(sim.boat.vf) >= HOLD_SPEED && Math.hypot(s.x - sim.boat.x, s.z - sim.boat.z) < HOLD_R) { holdHintT = sim.time; hud.toast('Ralentissez dans le cercle jaune : la personne descend du bâtiment'); break; }
          if (perf.on) { perf.notePen(sim.boat.pen); const jump = Math.hypot(sim.boat.x - prev.x, sim.boat.z - prev.z); if (jump > 1.2 && !sim.events.some(e => e.type === 'sector')) perf.anomaly('saut de position', { step: sim.step, jump: r2(jump), x: r2(sim.boat.x), z: r2(sim.boat.z), vf: r2(sim.boat.vf) }); }
          if (sim.state === 'done' || sim.state === 'sunk' || sim.state === 'failed') finish();
          else if (recorder.steps % 240 === 0) saveRun();
        }
      }
    } else if (state === 'replay' && rp.playing) { const n = advance(clock, raw * rp.speed, 8 * rp.speed); replaySteps(n); steps = n; }
    const t1 = performance.now(); perf.addSim(t1 - t0, steps);

    if (state !== 'pause') {
      t += raw;
      const b = sim.boat, running = state === 'play' || (state === 'replay' && rp.playing);
      // interpolation : on affiche l'état entre le pas précédent et le pas courant, puis on restaure
      const a = running ? clock.alpha : 1, rx = b.x, rz = b.z, rh = b.h;
      if (a < 1) { b.x = prev.x + (rx - prev.x) * a; b.z = prev.z + (rz - prev.z) * a; b.h = prev.h + Math.atan2(Math.sin(rh - prev.h), Math.cos(rh - prev.h)) * a; for (const s of sim.chain) if (s.px !== undefined) { s.rx = s.x; s.rz = s.z; s.x = s.px + (s.x - s.px) * a; s.z = s.pz + (s.z - s.pz) * a; } }
      const cull = scene.fog.far + 25;                      // rien n'est dessiné au-delà du brouillard
      boatView.update(b, t, raw, running); survivors.update(b, boatView, t, raw, cull); tow.update(sim, boatView);
      fx.update(b, t, raw, running); zones.update(t); water.update(t, b.x, b.z); things.update(t, raw, stage.camera, state === 'bench' ? stage.camera.position.z : b.z, cull);
      ghost.update(state === 'play' ? ghostPath : null, sim.step + a, t);
      // brume : bancs de brume du niveau, ou brume épaisse imposée par le parcours
      const inFog = (sim.rules.m & 4) || sim.world.things.some(th => th.type === 'fog' && b.z < th.z0 && b.z > th.z1), pal = stage.palette;
      fogK += ((inFog ? 1 : 0) - fogK) * Math.min(1, 1.5 * raw);
      scene.fog.near = pal.fogNear * (1 - fogK * 0.85); scene.fog.far = pal.fogFar * (1 - fogK * 0.75); water.setFog(scene.fog.near, scene.fog.far);
      if (state === 'garage') {
        if (garDrag === null) garAngle += raw * 0.25;
        const c = stage.camera, w = window.innerWidth, h = window.innerHeight, pr = garage.panelRect(), R = (8 + boatView.sternZ * 1.6) * (w < h ? 1.35 : 1);
        let gx = b.x + Math.sin(garAngle) * R; const gz = b.z + Math.cos(garAngle) * R, gc = sim.track.cx(gz), gw = Math.max(2, sim.track.hw(gz) - 3.5);
        gx = Math.max(gc - gw, Math.min(gc + gw, gx));                        // la caméra reste au-dessus de l'eau
        c.position.set(gx, 4.2, gz); c.lookAt(b.x, 0.9, b.z); c.fov = w < h ? 58 : 46;
        if (w > h) c.setViewOffset(w, h, pr.width / 2, 0, w, h); else c.setViewOffset(w, h, 0, pr.height / 2 - 30, w, h);
      } else if (state === 'bench') {                          // survol du parcours, simulation à l'arrêt
        bench.t += raw; bench.frames++; if (raw > bench.worst) bench.worst = raw;
        const z = -(bench.t / bench.dur) * sim.track.L, c = stage.camera; c.position.set(sim.track.cx(z + 14), 8.5, z + 14); c.lookAt(sim.track.cx(z - 20), 1, z - 20); water.update(t, c.position.x, z);
      } else cam.update(b, sim.track, save.settings.camera, stage.baseFov, raw);
      stage.followSun(b.x, b.z);
      if (state === 'play' || state === 'replay') {
        hud.update(sim, raw);
        const gm = sim.mode; hud.setMode(gm === 'time' ? `Chrono ${Math.ceil(sim.timeLeft)} s` : gm === 'survival' ? 'La coque prend l\'eau' : gm === 'urgent' ? `Emportés ${sim.gone} / 3` : gm === 'endless' ? `Secteur ${sim.sector + 1}` : gm === 'full' ? 'Sauvez tout le monde' : gm === 'free' ? 'Exploration libre' : '', (gm === 'time' && sim.timeLeft < 10) || (gm === 'urgent' && sim.gone >= 2));
        if (ghostPath && state === 'play' && (deltaT += raw) > 0.25) { deltaT = 0; const d = ghostDelta(ghostPath, sim.step, b.z); hud.setGhost(d === null ? '' : `Fantôme ${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} s`, d !== null && d < 0); }
        else if (!ghostPath) hud.setGhost('', false);
      }
      if (state === 'replay') viewer.update(sim.step, rp, now);
      audio.engine(b.vf, b.thr, running);
      b.x = rx; b.z = rz; b.h = rh; if (a < 1) for (const s of sim.chain) if (s.rx !== undefined) { s.x = s.rx; s.z = s.rz; s.rx = undefined; }
    } else audio.engine(0, 0, false);
    if (perf.on && raw > 0.2 && state === 'play') perf.anomaly('image longue', { ms: Math.round(raw * 1000), step: sim.step });
    stage.tick(raw); perf.gpuBegin(); stage.render(t); perf.gpuEnd();
    perf.addCpu(performance.now() - t1); perf.frame(raw);
    if (state === 'bench') { const info = stage.renderer.info.render; bench.calls += info.calls; bench.tris += info.triangles; if (bench.t >= bench.dur) endBench(); }
    requestAnimationFrame(frame);
  }

  $('pauseBtn').addEventListener('click', pause);
  audio.setVolume(save.settings.volume);
  applyQuality(); mount(newSim(course));
  perf.toggle(query.has('fps') || save.settings.diag === 'on');
  toMenu();
  // Perte du contexte graphique (pilote, mise en veille, trop d'onglets 3D) : pause, puis rechargement.
  const cv = stage.renderer.domElement;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perf.anomaly('contexte perdu', { step: sim.step, state }); suspend(); const f = $('fatal'); f.hidden = false; f.textContent = "L'affichage 3D a été interrompu par le navigateur. Il se rétablit normalement seul ; sinon rechargez la page : la partie en cours est enregistrée et pourra être reprise."; });
  // Restauration : Three.js recrée ses ressources ; la partie reste en pause là où elle était, sans rechargement.
  // Si le rendu échoue malgré tout, la partie reste enregistrée et reprend après rechargement.
  cv.addEventListener('webglcontextrestored', () => {
    perf.anomaly('contexte restauré', { step: sim.step, state }); $('fatal').hidden = true; last = performance.now(); resetClock(clock);
    try { stage.renderer.shadowMap.needsUpdate = true; stage.resize(); hud.toast('Affichage 3D rétabli'); } catch (err) { perf.anomaly('restauration échouée', { message: String(err) }); location.reload(); }
  });
  requestAnimationFrame(frame);
}
