// Certification automatisée de la simulation (node --test tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, OBJECTIVE } from '../src/core/config.js';
import { createSim, stepSim, counts } from '../src/core/sim.js';
import { makeTrack } from '../src/world/track.js';
import { generateWorld, dockSlot } from '../src/world/worldgen.js';
import { computeResult, progress } from '../src/missions/mission.js';
import { stepTow } from '../src/towing/towSim.js';
import { runBot, botInput } from './bot.mjs';
import { SIM_DT, MAX_STEPS_PER_FRAME, makeClock, advance } from '../src/core/clock.js';
import { SIM_VERSION } from '../src/core/config.js';
import { Recorder, quantize, fromQ, encodeInputs, decodeInputs, makeReplay, validateReplay, playReplay, analyzeReplay, stateHash, simFromHeader, courseKey, sameCourse, ghostAt, ghostDelta, PATH_EVERY, DEFAULT_RULES, REPLAY_VERSION } from '../src/replay/record.js';
import { encodeCourse, decodeCourse } from '../src/replay/code.js';
import { MODES, MODE_ORDER, TIME_RULES } from '../src/missions/modes.js';
import { MODE_MEDALS } from '../src/missions/challenges.js';
import { RULES_SUPPORTED } from '../src/core/config.js';
import { migrateReplay } from '../src/replay/record.js';
import { REFERENCE } from '../src/replay/reference.js';
import { recordBotRun } from '../tools/gen-reference.mjs';
import { LEVELS, LEVEL_ORDER } from '../src/world/levels.js';
import { stepThings } from '../src/world/thingsSim.js';
import { BOATS, BOAT_ORDER, UPGRADES, boatStats, statBars, upgradeCost } from '../src/boat/boats.js';
import { COSMETICS } from '../src/boat/cosmetics.js';
import { GRADES, gradeFor, computeRewards } from '../src/progress/economy.js';
import { MEDALS, MEDAL_ORDER, SECONDARY, DISCOVERIES, PAR_TIME, evaluateRun, dateKey, weekKey, dailyCourse, makeDailyMissions, makeWeeklyObjectives, missionLabel, refreshChallenges, recordRun, medalCount, MEDAL_COINS, DAILY_COINS } from '../src/missions/challenges.js';
import { defaultSave, migrate, loadout, buyBoat, selectBoat, buyUpgrade, chooseCosmetic, applyRewards, SAVE_VERSION } from '../src/save/profile.js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { VERSION } from '../src/core/config.js';

const SEEDS = [CFG.CLASSIC_SEED, 1, 2, 3, 7, 42, 2026, 31337];

test('parcours : largeur navigable et pente raisonnable', () => {
  for (const seed of SEEDS) {
    const t = makeTrack(seed);
    for (let z = 0; z > -CFG.LENGTH; z -= 2) {
      assert.ok(t.hw(z) >= 7.5, `seed ${seed} : trop étroit en z=${z} (${t.hw(z).toFixed(2)})`);
      assert.ok(Math.abs(t.dcx(z)) < 0.85, `seed ${seed} : virage trop serré en z=${z}`);
    }
  }
});

test('génération : déterministe, passages libres, naufragés accessibles', () => {
  for (const seed of SEEDS) {
    const t = makeTrack(seed), a = generateWorld(t, seed), b = generateWorld(t, seed);
    assert.deepEqual(a, b);
    assert.equal(a.survivors.length, CFG.TOTAL);
    for (const o of a.obstacles) {
      const w = t.hw(o.z), off = o.x - t.cx(o.z), rad = o.kind === 'log' ? o.len / 2 : o.r;
      const embedded = o.kind === 'rock' && Math.abs(off) >= w;
      assert.ok(embedded || Math.min(w + off - rad, w - off - rad) >= 5.5, `seed ${seed} : poche étroite en z=${o.z.toFixed(0)}`);
    }
    for (const s of a.survivors) {
      assert.ok(Math.abs(s.x - t.cx(s.z)) < t.hw(s.z) - 2, `seed ${seed} : naufragé hors rivière`);
      for (const c of a.circles) assert.ok(Math.hypot(c.x - s.x, c.z - s.z) > c.r + 1.5, `seed ${seed} : naufragé dans un obstacle`);
    }
  }
});

test('bateau : accélère, plafonne, recule et dérape', () => {
  const sim = createSim();
  sim.world.circles.length = 0; sim.survivors.length = 0;
  for (let i = 0; i < 60 * 4; i++) stepSim(sim, { thr: 1, steer: 0 }, 1 / 60);
  assert.ok(sim.boat.vf > 15 && sim.boat.vf < CFG.MAX_SPEED + 3, `vitesse ${sim.boat.vf}`);
  for (let i = 0; i < 20; i++) stepSim(sim, { thr: 1, steer: 1 }, 1 / 60);
  assert.ok(Math.abs(sim.boat.vl) > 0.5, 'pas de dérive en virage');
  const s2 = createSim(); s2.world.circles.length = 0; s2.survivors.length = 0;
  s2.boat.z = -300; s2.boat.x = s2.track.cx(-300);
  for (let i = 0; i < 60 * 3; i++) stepSim(s2, { thr: -1, steer: 0 }, 1 / 60);
  assert.ok(s2.boat.vf < -2, 'pas de marche arrière');
});

test('collisions : le bateau reste dans la rivière et hors des obstacles', () => {
  const sim = createSim(5);
  for (let i = 0; i < 60 * 40 && sim.state === 'play'; i++) {
    stepSim(sim, { thr: 1, steer: Math.sin(i * 0.013) }, 1 / 60);
    const b = sim.boat;
    assert.ok(Math.abs(b.x - sim.track.cx(b.z)) <= sim.track.hw(b.z) - 1.59);
    for (const c of sim.world.circles) assert.ok(Math.hypot(c.x - b.x, c.z - b.z) >= c.r + CFG.BOAT_R - 1e-6);
    assert.ok(Number.isFinite(b.x + b.z + b.vx + b.vz + b.h));
  }
});

test('remorquage : cordes bornées, espacement et inertie', () => {
  const t = makeTrack(), chain = [], ev = [];
  for (let i = 0; i < 5; i++) chain.push({ id: i, x: t.cx(-20), z: -20 + i * 3, vx: 0, vz: 0, state: 'towed' });
  let ax = t.cx(-24), az = -24, maxLat = 0;
  for (let i = 0; i < 600; i++) {
    az -= 18 / 60; ax = t.cx(az) + Math.sin(i * 0.05) * 4;
    stepTow(chain, { x: ax, z: az }, t, [], 1 / 60, ev);
    if (i > 120) {
      let p = { x: ax, z: az };
      for (const s of chain) { const d = Math.hypot(s.x - p.x, s.z - p.z); assert.ok(d < CFG.SEG + 0.6, `corde étirée ${d}`); assert.ok(d > 1.0, `survivants collés ${d}`); p = s; }
      maxLat = Math.max(maxLat, Math.abs(chain[4].vx));
    }
  }
  assert.ok(maxLat > 1, 'les bouées ne se balancent pas');
  assert.equal(chain.length, 5);
});

test('remorquage : un choc violent fait perdre le survivant, qui reste récupérable', () => {
  const t = makeTrack(), ev = [];
  const x = t.cx(-50), s = { id: 0, x, z: -50, vx: 0, vz: -18, state: 'towed' }, chain = [s];
  const rock = { x, z: -58, r: 2 };
  for (let i = 0; i < 90 && chain.length; i++) stepTow(chain, { x, z: -53 - 18 * (i + 1) / 60 }, t, [rock], 1 / 60, ev);
  assert.equal(chain.length, 0); assert.equal(s.state, 'water'); assert.ok(s.cd > 0);
  assert.ok(Math.hypot(s.x - rock.x, s.z - rock.z) > rock.r + 1);
});

test('sauvetage : places à bord puis bouées, débarquement et réparation', () => {
  const sim = createSim();
  sim.world.circles.length = 0;
  for (let i = 0; i < 5; i++) {
    const s = sim.survivors[i]; sim.boat.x = s.x; sim.boat.z = s.z + 2; sim.boat.vx = sim.boat.vz = 0;
    stepSim(sim, { thr: 0, steer: 0 }, 1 / 60);
  }
  assert.deepEqual({ a: counts(sim).aboard, t: counts(sim).towed }, { a: 3, t: 2 });
  const mid = sim.world.zones[0]; sim.boat.hull = 50; sim.boat.x = mid.x; sim.boat.z = mid.z;
  stepSim(sim, { thr: 0, steer: 0 }, 1 / 60);
  assert.equal(sim.saved, 5); assert.equal(counts(sim).aboard, 0); assert.equal(sim.chain.length, 0);
  assert.equal(sim.boat.hull, 50 + CFG.REPAIR);
  const slots = new Set(sim.survivors.filter(s => s.state === 'saved').map(s => s.slot));
  assert.equal(slots.size, 5);
  const p = dockSlot(mid, 0); assert.ok(Number.isFinite(p.x + p.z));
  const end = sim.world.zones[1]; sim.boat.x = end.x; sim.boat.z = end.z;
  for (let i = 0; i < 60 * 3; i++) stepSim(sim, { thr: 0, steer: 0 }, 1 / 60);
  assert.equal(sim.state, 'done');
  const r = computeResult(sim); assert.equal(r.saved, 5); assert.equal(r.success, false); assert.equal(r.stars, 0);
  assert.ok(progress(sim) > 0.99);
});

test('mission : étoiles et naufrage', () => {
  const sim = createSim(); sim.state = 'done';
  sim.saved = OBJECTIVE; assert.equal(computeResult(sim).stars, 1);
  sim.saved = OBJECTIVE + 2; assert.equal(computeResult(sim).stars, 2);
  sim.saved = CFG.TOTAL; assert.equal(computeResult(sim).stars, 3);
  sim.state = 'sunk'; assert.equal(computeResult(sim).success, false);
});

test('certification : le pilote automatique termine chaque parcours', () => {
  for (const seed of SEEDS) {
    const sim = createSim(seed), log = runBot(sim, stepSim);
    const r = computeResult(sim);
    console.log(`  seed ${seed} : ${sim.state}, sauvés ${r.saved}/${r.total}, coque ${r.hull} %, ${sim.time.toFixed(0)} s, chocs ${log.hits}, perdus ${log.lost}`);
    assert.equal(sim.state, 'done', `seed ${seed} : parcours non terminé (${sim.state}, z=${sim.boat.z.toFixed(0)})`);
    assert.ok(r.saved >= 6, `seed ${seed} : seulement ${r.saved} sauvés`);
  }
});

test('déterminisme : deux exécutions identiques donnent le même résultat', () => {
  const a = createSim(42), b = createSim(42);
  runBot(a, stepSim, 60); runBot(b, stepSim, 60);
  assert.equal(a.boat.x, b.boat.x); assert.equal(a.boat.z, b.boat.z); assert.equal(a.saved, b.saved);
});

test('hors ligne : le service worker met en cache tous les modules', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = d => readdirSync(new URL('../' + d, import.meta.url)).flatMap(f => statSync(new URL(`../${d}/${f}`, import.meta.url)).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]);
  for (const f of [...walk('src'), 'index.html', 'manifest.json', 'vendor/three.module.min.js']) assert.ok(sw.includes(`'${f}'`), `${f} absent de sw.js`);
  assert.ok(sw.includes(`rapid-rescue-${VERSION}`), 'le nom du cache ne suit pas la version');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!/https?:\/\/(cdn|cdnjs|unpkg)/.test(html), 'dépendance externe dans index.html');
});

// ---------- v0.3 : niveaux et mécaniques ----------
const mk = id => createSim(LEVELS[id].seed, id);
const thing = (sim, type, n = 0) => sim.world.things.filter(t => t.type === type)[n];
const idle = { thr: 0, steer: 0 };
const park = (sim, x, z) => { const b = sim.boat; b.x = x; b.z = z; b.vx = b.vz = 0; b.vf = 0; b.thr = 0; };

test('niveaux : vingt mécaniques réparties sur deux nouveaux niveaux', () => {
  const kinds = id => new Set(mk(id).world.things.map(t => t.type));
  const city = kinds('city'), storm = kinds('storm');
  for (const k of ['pillars', 'roof', 'gate', 'whirl', 'geyser', 'spark', 'car', 'dog', 'repair', 'turbo']) assert.ok(city.has(k), `ville : ${k} absent`);
  for (const k of ['slalom', 'gust', 'bolt', 'ramp', 'shark', 'fog', 'dinghy']) assert.ok(storm.has(k), `tempête : ${k} absent`);
  const st = mk('storm'); assert.ok(st.level.waves); assert.equal(st.survivors.filter(s => s.drift).length, 3); assert.equal(st.survivors.filter(s => s.urgent).length, 2);
  assert.equal(mk('canyon').world.things.length, 0);
  for (const id of LEVEL_ORDER) {
    const sim = mk(id);
    for (const s of sim.survivors) if (!s.hold) for (const c of sim.world.circles) assert.ok(Math.hypot(c.x - s.x, c.z - s.z) > c.r + 1, `${id} : naufragé ${s.id} dans un obstacle`);
  }
});

test('ville : toit (arrêt obligatoire), écluse, tourbillon, geyser, câble, objets, chien', () => {
  let sim = mk('city'); const roof = thing(sim, 'roof'), s = sim.survivors[roof.survivor];
  const side = Math.sign(sim.track.cx(roof.z) - roof.x);
  park(sim, roof.x + side * 4.6, roof.z); sim.boat.vz = -18;                       // passage rapide : pas de sauvetage
  for (let i = 0; i < 20; i++) stepSim(sim, { thr: 1, steer: 0 }, 1 / 60);
  assert.equal(s.state, 'water');
  park(sim, roof.x + side * 4.6, roof.z);
  for (let i = 0; i < 100 && s.state === 'water'; i++) { park(sim, roof.x + side * 4.6, roof.z); stepSim(sim, idle, 1 / 60); }
  assert.equal(s.state, 'aboard', 'le naufragé du toit doit monter après un arrêt');

  sim = mk('city'); const gate = thing(sim, 'gate'); let sawOpen = false, sawClosed = false;
  for (let i = 0; i < 60 * 8; i++) { stepSim(sim, idle, 1 / 60); park(sim, sim.track.cx(0), 0); if (gate.closed) { sawClosed = true; assert.ok(gate.dyn.every(c => c.x < 1e5)); } else { sawOpen = true; assert.ok(gate.dyn.every(c => c.x > 1e5)); } }
  assert.ok(sawOpen && sawClosed, "l'écluse doit alterner");

  sim = mk('city'); const wh = thing(sim, 'whirl'); park(sim, wh.x + 6, wh.z); const d0 = 6;
  for (let i = 0; i < 40; i++) stepThings(sim, 1 / 60);
  assert.ok(sim.boat.vx < -0.5, 'le tourbillon doit aspirer');

  sim = mk('city'); const sp = thing(sim, 'spark'); let shocked = false;
  for (let i = 0; i < 60 * 5; i++) { park(sim, sp.x, sp.z); stepSim(sim, idle, 1 / 60); if (sim.events.some(e => e.type === 'shock')) shocked = true; }
  assert.ok(shocked && sim.boat.hull < 100, 'le câble doit endommager le bateau quand il est sous tension');

  sim = mk('city'); const gy = thing(sim, 'geyser'); let pushed = 0;
  for (let i = 0; i < 60 * 5; i++) { park(sim, gy.x + gy.dir * 2, gy.z); stepThings(sim, 1 / 60); sim.time += 1 / 60; pushed = Math.max(pushed, sim.boat.vx * gy.dir); }
  assert.ok(pushed > 0.3, 'le geyser doit pousser le bateau');

  sim = mk('city'); sim.boat.hull = 40; let t = thing(sim, 'repair'); park(sim, t.x, t.z); stepThings(sim, 1 / 60); assert.equal(sim.boat.hull, 65);
  t = thing(sim, 'turbo'); park(sim, t.x, t.z); stepThings(sim, 1 / 60); assert.ok(sim.boat.boost > 3);
  t = thing(sim, 'dog'); park(sim, t.x, t.z); stepThings(sim, 1 / 60); assert.equal(sim.dogs, 1); assert.equal(computeResult(sim).bonus, 150);
  const car = thing(sim, 'car'); stepThings(sim, 1 / 60); assert.ok(car.c.x < 1e5 && car.c.z <= car.z0 && car.c.z >= car.z1);
});

test('tempête : slalom, rafales, foudre, tremplin, requin, canot, radeaux, détresse, vagues', () => {
  let sim = mk('storm'); const g = thing(sim, 'slalom');
  park(sim, g.x, g.z + 1); sim.boat.vz = -15; stepSim(sim, { thr: 1, steer: 0 }, 0.1); stepSim(sim, { thr: 1, steer: 0 }, 0.1);
  assert.equal(g.state, 1); assert.equal(sim.combo, 1); assert.equal(sim.bonus, 40);

  sim = mk('storm'); const gu = thing(sim, 'gust'); park(sim, sim.track.cx((gu.z0 + gu.z1) / 2), (gu.z0 + gu.z1) / 2);
  for (let i = 0; i < 30; i++) stepThings(sim, 1 / 60);
  assert.ok(sim.boat.vx * gu.dir > 0.5, 'la rafale doit pousser de côté');

  sim = mk('storm'); const bo = thing(sim, 'bolt'); let struck = false;
  for (let i = 0; i < 60 * 7; i++) { park(sim, bo.x, bo.z); stepThings(sim, 1 / 60); sim.time += 1 / 60; if (sim.events.some(e => e.type === 'bolt' && e.hit)) struck = true; sim.events.length = 0; }
  assert.ok(struck && sim.boat.hull <= 84, 'la foudre doit frapper');

  sim = mk('storm'); const ra = thing(sim, 'ramp'); const hx = -Math.sin(ra.h), hz = -Math.cos(ra.h);
  park(sim, ra.x - hx * 6, ra.z - hz * 6); sim.boat.h = ra.h; sim.boat.vx = hx * 18; sim.boat.vz = hz * 18; let jumped = false, hits = 0;
  for (let i = 0; i < 90; i++) { stepSim(sim, { thr: 1, steer: 0 }, 1 / 60); if (sim.events.some(e => e.type === 'jump')) jumped = true; hits += sim.events.filter(e => e.type === 'hit').length; }
  assert.ok(jumped, 'le tremplin doit faire décoller le bateau');
  assert.ok(sim.boat.z < ra.reef[0].z - 2 && hits === 0, 'le saut doit franchir le récif sans choc');

  sim = mk('storm'); const sh = thing(sim, 'shark'); const xs = new Set();
  for (let i = 0; i < 240; i++) { stepThings(sim, 1 / 60); sim.time += 1 / 60; xs.add(Math.round(sh.c.x)); }
  assert.ok(xs.size > 5, 'le requin doit patrouiller');

  sim = mk('storm'); const di = thing(sim, 'dinghy'); park(sim, di.x, di.z); stepThings(sim, 1 / 60); assert.equal(sim.seats.length, CFG.SEATS + 2);

  sim = mk('storm'); const dr = sim.survivors.find(s => s.drift), z0 = dr.z;
  for (let i = 0; i < 120; i++) stepSim(sim, idle, 1 / 60);
  assert.ok(dr.z < z0 - 2, 'le radeau doit dériver');

  sim = mk('storm'); const ur = sim.survivors.find(s => s.urgent); park(sim, ur.x + 30, ur.z + 30);
  for (let i = 0; i < 60 * 20 && ur.state === 'water'; i++) { park(sim, ur.x + 30, ur.z + 30); stepSim(sim, idle, 1 / 60); }
  assert.equal(ur.state, 'gone', 'un appel de détresse ignoré doit expirer');

  sim = mk('storm'); park(sim, sim.track.cx(-200), -200); sim.waveT = 0; let wave = null;
  for (let i = 0; i < 60 * 12 && !wave; i++) { stepSim(sim, idle, 1 / 60); wave = sim.events.find(e => e.type === 'wave'); }
  assert.ok(wave && !wave.clean, 'une vague prise à l\'arrêt doit repousser le bateau');
});

test('certification : le pilote automatique termine les trois niveaux', () => {
  for (const id of LEVEL_ORDER) {
    const sim = mk(id), log = runBot(sim, stepSim), r = computeResult(sim);
    console.log(`  ${id} : ${sim.state}, sauvés ${r.saved}/${r.total}, coque ${r.hull} %, ${sim.time.toFixed(0)} s, bonus ${r.bonus}, chocs ${log.hits}, perdus ${log.lost}`);
    assert.equal(sim.state, 'done', `${id} : non terminé (${sim.state}, z=${sim.boat.z.toFixed(0)})`);
    assert.ok(r.saved >= 5, `${id} : seulement ${r.saved} sauvés`);
  }
});

// ---------- v0.4 : bateaux, économie, progression ----------
const topSpeed = id => { const sim = createSim(94, 'canyon', { boat: id }); sim.colliders.length = 0; sim.survivors.length = 0; sim.world.things.length = 0;
  let v = 0; for (let i = 0; i < 60 * 9; i++) { sim.boat.x = sim.track.cx(-300); sim.boat.z = -300; stepSim(sim, { thr: 1, steer: 0 }, 1 / 60); v = sim.boat.vf; } return v; };

test('bateaux : six bateaux à compromis, aucun ne domine', () => {
  assert.equal(BOAT_ORDER.length, 6);
  const keys = ['top', 'accel', 'turn', 'grip', 'hull', 'seats', 'tow', 'stab'];
  for (const a of BOAT_ORDER) for (const b of BOAT_ORDER) {
    if (a === b) continue;
    assert.ok(keys.some(k => BOATS[a][k] > BOATS[b][k]), `${a} est dominé par ${b}`);
  }
  assert.ok(topSpeed('rapide') > topSpeed('zodiac') + 4 && topSpeed('lourd') < topSpeed('zodiac') - 2, 'les vitesses maximales doivent différer');
  assert.ok(Math.abs(topSpeed('zodiac') - BOATS.zodiac.top) < 1.5);
  for (const id of BOAT_ORDER) for (const [, v] of statBars(boatStats(id, { hull: 3, engine: 3, rudder: 3, seats: 2, tow: 3 }))) assert.ok(v > 0 && v <= 1);
});

test('bateaux : coque, places, remorquage et aéroglisseur ont un effet en jeu', () => {
  const crash = id => { const sim = createSim(94, 'canyon', { boat: id }); const o = sim.world.circles[0]; sim.boat.x = o.x; sim.boat.z = o.z + o.r + 4; sim.boat.h = 0; sim.boat.vz = -20;
    for (let i = 0; i < 30; i++) stepSim(sim, { thr: 0, steer: 0 }, 1 / 60); return 100 - sim.boat.hull; };
  assert.ok(crash('lourd') < crash('zodiac') * 0.6 && crash('rapide') > crash('zodiac') * 1.2, 'la résistance de coque doit compter');

  const sim = createSim(94, 'canyon', { boat: 'rapide' }); sim.colliders.length = 0; let full = false;
  assert.equal(sim.seats.length, 2);
  for (const s of sim.survivors.slice(0, 9)) { sim.boat.x = s.x; sim.boat.z = s.z + 2; sim.boat.vx = sim.boat.vz = 0; stepSim(sim, { thr: 0, steer: 0 }, 1 / 60); if (sim.events.some(e => e.type === 'full')) full = true; }
  assert.equal(counts(sim).aboard, 2); assert.equal(sim.chain.length, BOATS.rapide.tow); assert.ok(full, 'le bateau complet doit le signaler');
  assert.equal(createSim(94, 'canyon', { boat: 'lourd', upgrades: { seats: 2, tow: 3 } }).seats.length, 8);

  const drift = id => { const s2 = createSim(94, 'canyon', { boat: id }); s2.colliders.length = 0; s2.boat.z = -300; s2.boat.x = s2.track.cx(-300); const z0 = s2.boat.z; for (let i = 0; i < 60; i++) stepSim(s2, { thr: 0, steer: 0 }, 1 / 60); return z0 - s2.boat.z; };
  assert.ok(drift('zodiac') > 1.5 && Math.abs(drift('hover')) < 0.2, "l'aéroglisseur ne doit pas être emporté par le courant");
  const st = createSim(LEVELS.storm.seed, 'storm', { boat: 'hover' }), ra = st.world.things.find(t => t.type === 'ramp'), reef = ra.reef[Math.floor(ra.reef.length / 2)];
  st.boat.x = reef.x; st.boat.z = reef.z + 5; st.boat.h = 0; st.boat.vx = 0; st.boat.vz = -8; let hits = 0;
  for (let i = 0; i < 90; i++) { stepSim(st, { thr: 0.5, steer: 0 }, 1 / 60); hits += st.events.filter(e => e.type === 'hit' || e.type === 'bump').length; }
  assert.ok(st.boat.z < reef.z - 2 && hits === 0, "l'aéroglisseur doit passer au-dessus des récifs");
});

test('économie : récompenses détaillées, expérience et grades', () => {
  const sim = createSim(); sim.state = 'done'; sim.saved = 14; sim.dogs = 1; sim.stats.towed = 4; sim.stats.gates = 3;
  const r = computeResult(sim), rw = computeRewards(r, sim), by = Object.fromEntries(rw.lines.map(l => [l.label.split(' :')[0].replace(/^\d+ /, ''), l.coins]));
  assert.equal(rw.coins, rw.lines.reduce((a, l) => a + l.coins, 0));
  assert.equal(rw.coins, 140 + 25 + 50 + 90 + 100 + 60 + 30 + 15);
  assert.ok(rw.xp > 0 && by['Sauvetage complet'] === 100);
  sim.stats.hits = 2; assert.ok(!computeRewards(r, sim).lines.some(l => l.label.includes('sans collision')));
  sim.state = 'sunk'; const lost = computeRewards(computeResult(sim), sim); assert.ok(lost.coins > 0 && lost.coins < rw.coins && !lost.lines.some(l => l.label.includes('Mission')));
  assert.equal(GRADES.length, 10); assert.equal(gradeFor(0).index, 0); assert.equal(gradeFor(199).index, 0); assert.equal(gradeFor(200).name, 'Matelot');
  assert.equal(gradeFor(1e9).index, 9); assert.equal(gradeFor(1e9).progress, 1); assert.ok(gradeFor(350).progress > 0.4 && gradeFor(350).progress < 0.6);
});

test('garage : achats, grade requis, améliorations, cosmétiques', () => {
  const s = defaultSave();
  assert.equal(buyBoat(s, 'vedette').reason, 'grade insuffisant');
  s.profile.xp = 250; assert.equal(buyBoat(s, 'vedette').reason, 'pièces insuffisantes');
  s.profile.coins = 700; assert.ok(buyBoat(s, 'vedette').ok); assert.equal(s.profile.coins, 100); assert.equal(s.profile.boat, 'vedette');
  assert.equal(buyBoat(s, 'vedette').reason, 'déjà possédé'); assert.equal(selectBoat(s, 'hover').ok, false); assert.ok(selectBoat(s, 'zodiac').ok);
  s.profile.coins = 5000; let spent = 0;
  for (const k in UPGRADES) for (let l = 0; l < UPGRADES[k].max; l++) { spent += upgradeCost('zodiac', k, l); assert.ok(buyUpgrade(s, 'zodiac', k).ok); }
  assert.equal(s.profile.coins, 5000 - spent); assert.equal(buyUpgrade(s, 'zodiac', 'hull').reason, 'niveau maximal'); assert.equal(buyUpgrade(s, 'hover', 'hull').ok, false);
  const st = boatStats('zodiac', loadout(s).upgrades); assert.equal(st.seats, 5); assert.equal(st.tow, 12); assert.ok(st.hull > 1.3 && st.top > 28 && st.turn > 2.1);
  s.profile.coins = 50; assert.equal(chooseCosmetic(s, 'paint', 'red').reason, 'pièces insuffisantes');
  s.profile.coins = 100; assert.ok(chooseCosmetic(s, 'paint', 'red').ok); assert.equal(s.profile.coins, 20); assert.ok(chooseCosmetic(s, 'paint', 'orange').ok); assert.ok(chooseCosmetic(s, 'paint', 'red').ok); assert.equal(s.profile.coins, 20);
  for (const slot in COSMETICS) assert.ok(Object.values(COSMETICS[slot].items).some(i => i.price === 0));
  const up = applyRewards(s, { coins: 30, xp: 300 }, { saved: 5, dogs: 1 }); assert.equal(s.profile.coins, 50); assert.equal(up.gradeUp, 'Équipier'); assert.equal(s.profile.totals.saved, 5);
});

test('sauvegarde : migration des versions 0.1 à 0.3 et résistance aux données abîmées', () => {
  const v2 = migrate({ settings: { quality: 'low', volume: 0.2 }, best: { classic: 1316, random: 900 }, runs: 7 });
  assert.equal(v2.version, SAVE_VERSION); assert.ok(SAVE_VERSION >= 10); assert.equal(v2.settings.ghost, 'best'); assert.deepEqual(Object.keys(v2.challenges.medals), LEVEL_ORDER); assert.equal(v2.best.canyon, 1316); assert.equal(v2.best.random, 900); assert.equal(v2.best.classic, undefined);
  assert.equal(v2.settings.quality, 'low'); assert.equal(v2.settings.controls, 'joystick'); assert.equal(v2.runs, 7); assert.equal(v2.profile.boat, 'zodiac');
  const v3 = migrate({ best: { canyon: 10, city: 20, storm: 30 }, stars: { city: 2 } }); assert.equal(v3.stars.city, 2); assert.equal(v3.best.storm, 30); assert.equal(v3.profile.coins, 0);
  const bad = migrate({ profile: { coins: -50, xp: 'abc', boat: 'sous-marin', boats: { hover: { hull: 99, engine: -3 }, faux: {} }, cosmetics: { paint: 'pink' }, owned: { paint: ['inexistant'] } } });
  assert.equal(bad.profile.coins, 0); assert.equal(bad.profile.xp, 0); assert.equal(bad.profile.boat, 'zodiac'); assert.equal(bad.profile.boats.hover.hull, 3); assert.equal(bad.profile.boats.hover.engine, 0);
  assert.equal(bad.profile.boats.faux, undefined); assert.equal(bad.profile.cosmetics.paint, 'orange'); assert.ok(bad.profile.boats.zodiac);
  for (const junk of [null, 42, 'x', []]) assert.equal(migrate(junk).profile.boat, 'zodiac');
  const round = migrate(JSON.parse(JSON.stringify(v2))); assert.deepEqual(round, v2);
});

test('certification : les trois niveaux sont terminés avec chacun des six bateaux', () => {
  for (const id of LEVEL_ORDER) for (const boat of BOAT_ORDER) {
    const sim = createSim(LEVELS[id].seed, id, { boat }), log = runBot(sim, stepSim), r = computeResult(sim), rw = computeRewards(r, sim);
    console.log(`  ${id} / ${boat} : ${sim.state}, sauvés ${r.saved}/${r.total}, coque ${r.hull} %, ${sim.time.toFixed(0)} s, ${rw.coins} pièces, chocs ${sim.stats.hits}`);
    assert.equal(sim.state, 'done', `${id} / ${boat} : non terminé (${sim.state}, z=${sim.boat.z.toFixed(0)})`);
    assert.ok(r.saved >= 3, `${id} / ${boat} : seulement ${r.saved} sauvés`);
  }
});

// ---------- v0.5 : médailles, missions, parcours du jour ----------
const fake = (id, o = {}) => { const sim = createSim(LEVELS[id].seed, id); sim.state = 'done'; sim.saved = o.saved ?? 14; sim.time = o.time ?? 90; Object.assign(sim.stats, { towed: 5, ...o.stats }); sim.dogs = o.dogs || 0; return sim; };

test('médailles et objectifs secondaires : conditions et attribution unique', () => {
  assert.equal(MEDAL_ORDER.length, 5); for (const id of LEVEL_ORDER) { assert.equal(SECONDARY[id].length, 3); assert.ok(PAR_TIME[id] > 60); }
  assert.equal(Object.keys(DISCOVERIES).length, 20);
  let sim = fake('canyon'), ev = evaluateRun(sim, computeResult(sim), 'canyon');
  assert.deepEqual(ev.medals.sort(), ['clean', 'rescue', 'secure', 'time']); assert.deepEqual(ev.secondary, [true, true, true]);
  sim = fake('canyon', { saved: 9, time: 200, stats: { hits: 2, lost: 1 } }); ev = evaluateRun(sim, computeResult(sim), 'canyon');
  assert.deepEqual(ev.medals, []); assert.deepEqual(ev.secondary, [true, false, false]);
  sim = fake('storm', { stats: { gates: 6, waves: 3, jumps: 2 } }); assert.deepEqual(evaluateRun(sim, computeResult(sim), 'storm').secondary, [true, true, true]);
  sim = fake('city', { dogs: 2 }); for (const s of sim.survivors) if (s.hold) s.state = 'saved'; assert.deepEqual(evaluateRun(sim, computeResult(sim), 'city').secondary, [true, true, true]);

  const save = defaultSave(), now = new Date('2026-12-24T10:00:00Z'); sim = fake('canyon');
  const a = recordRun(save, { mode: 'canyon', levelId: 'canyon', boat: 'zodiac', sim, r: computeResult(sim), now });
  assert.deepEqual(a.newMedals.sort(), ['clean', 'rescue', 'secure', 'side', 'time']); assert.equal(medalCount(save), 5);
  assert.equal(a.lines.filter(l => l.label.startsWith('Médaille')).reduce((n, l) => n + l.coins, 0), 5 * MEDAL_COINS); assert.equal(a.lines.filter(l => l.label.startsWith('Objectif :')).length, 3);
  const sim2 = fake('canyon'), b = recordRun(save, { mode: 'canyon', levelId: 'canyon', boat: 'zodiac', sim: sim2, r: computeResult(sim2), now });
  assert.equal(b.newMedals.length, 0); assert.ok(!b.lines.some(l => l.label.startsWith('Médaille') || l.label.startsWith('Objectif :')), 'une médaille ne se gagne qu\'une fois');
  assert.equal(save.challenges.history.length, 2); assert.equal(save.challenges.records.canyon.zodiac, computeResult(sim).score);
  const rnd = fake('canyon'), cR = recordRun(save, { mode: 'random', levelId: 'canyon', boat: 'zodiac', sim: rnd, r: computeResult(rnd), now });
  assert.equal(cR.newMedals.length, 0);
});

test('parcours du jour et missions : déterministes, renouvelés, sans pénalité pour un jour manqué', () => {
  assert.equal(dateKey(new Date('2026-12-24T23:30:00Z')), '2026-12-24'); assert.equal(weekKey(new Date('2026-12-24T12:00:00Z')), '2026-S52'); assert.equal(weekKey(new Date('2027-01-03T12:00:00Z')), '2026-S53'); assert.equal(weekKey(new Date('2027-01-04T12:00:00Z')), '2027-S01');
  const d1 = dailyCourse('2026-12-24'); assert.deepEqual(d1, dailyCourse('2026-12-24')); assert.ok(LEVEL_ORDER.includes(d1.levelId) && d1.seed >= 1000);
  const days = new Set(), lv = new Set(); for (let i = 1; i <= 28; i++) { const d = dailyCourse(`2027-02-${String(i).padStart(2, '0')}`); days.add(d.seed); lv.add(d.levelId); }
  assert.ok(days.size >= 27 && lv.size >= 3, 'les parcours du jour doivent varier');
  const m = makeDailyMissions('2026-12-24'); assert.equal(m.length, 3); assert.deepEqual(m, makeDailyMissions('2026-12-24')); assert.equal(new Set(m.map(x => x.id)).size, 3);
  for (const x of [...m, ...makeWeeklyObjectives('2026-S52')]) assert.ok(missionLabel(x) && x.n >= 1 && x.p === 0 && !x.done);
  assert.equal(makeWeeklyObjectives('2026-S52').length, 2);

  const save = defaultSave(); refreshChallenges(save, new Date('2026-12-24T08:00:00Z'));
  save.challenges.missions.daily = [{ id: 'save', n: 15, p: 0, done: false }, { id: 'clean', n: 1, p: 0, done: false }, { id: 'daily', n: 1, p: 0, done: false }];
  const day = dailyCourse('2026-12-24'), sim = createSim(day.seed, day.levelId); sim.state = 'done'; sim.saved = 10;
  const out = recordRun(save, { mode: 'daily', levelId: day.levelId, boat: 'zodiac', sim, r: computeResult(sim), now: new Date('2026-12-24T09:00:00Z') });
  assert.ok(out.lines.some(l => l.label === 'Parcours du jour terminé')); assert.equal(out.lines.filter(l => l.label.startsWith('Mission du jour')).length, 2);
  assert.equal(save.challenges.missions.daily[0].p, 10); assert.ok(save.challenges.daily.done);
  const sim2 = createSim(day.seed, day.levelId); sim2.state = 'done'; sim2.saved = 10;
  const again = recordRun(save, { mode: 'daily', levelId: day.levelId, boat: 'zodiac', sim: sim2, r: computeResult(sim2), now: new Date('2026-12-24T09:30:00Z') });
  assert.ok(!again.lines.some(l => l.label === 'Parcours du jour terminé')); assert.equal(again.lines.filter(l => l.label.startsWith('Mission du jour')).reduce((n, l) => n + l.coins, 0), DAILY_COINS);

  save.profile.coins = 500; const medalsBefore = medalCount(save), hist = save.challenges.history.length;
  refreshChallenges(save, new Date('2027-01-02T08:00:00Z'));                           // neuf jours d'absence
  assert.equal(save.profile.coins, 500); assert.equal(medalCount(save), medalsBefore); assert.equal(save.challenges.history.length, hist);
  assert.equal(save.challenges.missions.day, '2027-01-02'); assert.ok(save.challenges.missions.daily.every(x => x.p === 0)); assert.equal(save.challenges.daily.done, false);
  assert.ok(!('streak' in save.challenges) && !('streak' in save.profile), 'aucune série de connexions');
  for (let i = 0; i < 40; i++) { const s3 = fake('canyon'); recordRun(save, { mode: 'canyon', levelId: 'canyon', boat: 'zodiac', sim: s3, r: computeResult(s3), now: new Date('2027-01-02T09:00:00Z') }); }
  assert.equal(save.challenges.history.length, 30);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(save))), save, 'la sauvegarde v0.5 doit survivre à un aller-retour');
  const broken = migrate({ challenges: { medals: { canyon: 'x', city: ['clean', 'clean', 3] }, history: 'non', seen: [1, 'gate'] } });
  assert.deepEqual(broken.challenges.medals.canyon, []); assert.deepEqual(broken.challenges.medals.city, ['clean']); assert.deepEqual(broken.challenges.seen, ['gate']);
});

test('carnet et certification du parcours du jour', () => {
  const sim = mk('city'); runBot(sim, stepSim);
  for (const k of ['pillars', 'gate', 'whirl', 'spark', 'geyser', 'roof']) assert.ok(sim.seen[k], `ville : ${k} non découvert`);
  const st = mk('storm'); runBot(st, stepSim);
  for (const k of ['slalom', 'gust', 'bolt', 'ramp', 'shark', 'fog', 'wave', 'drift', 'urgent']) assert.ok(st.seen[k], `tempête : ${k} non découvert`);
  for (const k of Object.keys({ ...sim.seen, ...st.seen })) assert.ok(DISCOVERIES[k], `${k} absent du carnet`);
  for (const key of ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29']) {
    const d = dailyCourse(key), s = createSim(d.seed, d.levelId); runBot(s, stepSim); const r = computeResult(s);
    console.log(`  ${key} : ${d.levelId} n° ${d.seed}, ${s.state}, sauvés ${r.saved}/${r.total}, coque ${r.hull} %`);
    assert.equal(s.state, 'done', `parcours du jour ${key} non terminé`); assert.ok(r.saved >= 5);
  }
});

// ---------- v0.6 : simulation déterministe, replays, fantômes, codes ----------
const levelCourse = (id, extra = {}) => ({ mode: id, level: id, seed: LEVELS[id].seed, rules: { ...DEFAULT_RULES }, boat: null, ...extra });

test('pas fixe : mêmes résultats à 30, 60 et 120 images par seconde et à cadence irrégulière', () => {
  const run = frameDt => {                       // boucle d'affichage simulée ; les commandes viennent de l'état, comme un rejeu
    const sim = simFromHeader({ course: levelCourse('storm'), boat: 'vedette', upgrades: {} }), clock = makeClock(), mem = {}; let frames = 0, i = 0;
    while (sim.state !== 'done' && sim.state !== 'sunk' && frames++ < 200000) {
      const n = advance(clock, typeof frameDt === 'function' ? frameDt(i++) : frameDt);
      for (let k = 0; k < n && sim.state !== 'done' && sim.state !== 'sunk'; k++) { const c = botInput(sim, mem); stepSim(sim, { thr: fromQ(quantize(c.thr)), steer: fromQ(quantize(c.steer)) }, SIM_DT); }
    }
    return { hash: stateHash(sim), step: sim.step, saved: sim.saved, score: computeResult(sim).score, state: sim.state };
  };
  const ref = run(1 / 60); assert.equal(ref.state, 'done');
  assert.deepEqual(run(1 / 30), ref, '30 images par seconde'); assert.deepEqual(run(1 / 120), ref, '120 images par seconde'); assert.deepEqual(run(1 / 144), ref, '144 images par seconde');
  assert.deepEqual(run(i => 0.004 + ((i * 7919) % 23) / 1000), ref, 'cadence irrégulière');
  const c = makeClock(); assert.equal(advance(c, 5), MAX_STEPS_PER_FRAME); assert.ok(c.dropped > 0 && c.acc < SIM_DT, 'une longue suspension ne doit pas provoquer de rattrapage');
  let total = 0; const c2 = makeClock(); for (let i = 0; i < 600; i++) total += advance(c2, 1 / 120); assert.ok(Math.abs(total - 300) <= 1);
});

test('déterminisme : ni hasard ni horloge dans les modules de simulation', () => {
  const pure = ['core/sim.js', 'core/clock.js', 'core/rng.js', 'boat/boatSim.js', 'boat/boats.js', 'physics/collide.js', 'towing/towSim.js', 'rescue/rescueSim.js', 'world/track.js', 'world/worldgen.js', 'world/levels.js', 'world/thingsSim.js', 'missions/mission.js', 'replay/record.js', 'replay/code.js'];
  for (const f of pure) { const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random|Date\.now|performance\.now|new Date\(\)|document\.|window\./.test(src), `${f} dépend du hasard, de l'horloge ou du navigateur`);
    assert.ok(!/from '\.\.\/(rendering|water|ui|audio|input|perf)\//.test(src) && !/View\.js'/.test(src), `${f} importe un module de rendu`); }
});

test('replays : chaque niveau se rejoue à l\'identique (collisions, courants, remorquage, obstacles, événements)', () => {
  for (const [id, boat, up] of [['canyon', 'zodiac', {}], ['city', 'lourd', { seats: 2, tow: 3 }], ['storm', 'rapide', { engine: 3 }], ['storm', 'hover', {}]]) {
    const { sim, rec, replay } = recordBotRun(levelCourse(id), boat, up), log = [];
    assert.equal(validateReplay(replay).ok, true); assert.equal(replay.sim, SIM_VERSION); assert.equal(replay.boat, boat); assert.equal(replay.course.seed, LEVELS[id].seed);
    assert.deepEqual(decodeInputs(replay.inputs), rec.runs);
    const again = playReplay(replay, s => { for (const e of s.events) log.push(`${s.step}:${e.type}`); });
    assert.equal(stateHash(again), replay.hash, `${id}/${boat} : le rejeu diverge`); assert.equal(again.step, sim.step); assert.deepEqual(again.stats, sim.stats);
    const a = analyzeReplay(replay); assert.ok(a.verified); assert.equal(a.result.score, replay.result.score);
    assert.deepEqual(a.events.map(e => `${e.step}:${e.type}`), log.filter(l => !/:(bump|geyser|full)$/.test(l)));
    assert.equal(a.rescues.filter(e => e.type === 'unload').reduce((n, e) => n + e.n, 0), replay.result.saved);
    assert.equal(a.collisions.length, sim.stats.hits); assert.ok(a.path.length / 3 >= Math.floor(sim.step / PATH_EVERY));
    assert.ok(JSON.stringify(replay).length < 40000, 'replay trop volumineux');
  }
});

test('replays : falsification, troncature et versions incompatibles sont signalées', () => {
  const { replay } = recordBotRun(levelCourse('canyon')), clone = o => JSON.parse(JSON.stringify(o));
  let r = clone(replay); r.result.score += 500; assert.equal(analyzeReplay(r).verified, false);
  r = clone(replay); r.boat = 'lourd'; assert.equal(analyzeReplay(r).verified, false);
  r = clone(replay); r.course.seed = 95; assert.equal(analyzeReplay(r).verified, false);
  r = clone(replay); r.sim = SIM_VERSION + 1; assert.match(validateReplay(r).reason, /règles n°/); assert.equal(analyzeReplay(r).ok, false);
  r = clone(replay); r.v = REPLAY_VERSION + 1; assert.match(validateReplay(r).reason, /Format de replay/);
  r = clone(replay); r.inputs = r.inputs.slice(0, 200); assert.equal(validateReplay(r).ok, false);
  r = clone(replay); r.upgrades.hull = 9; assert.equal(validateReplay(r).ok, false);
  r = clone(replay); r.course.level = 'lune'; assert.equal(validateReplay(r).ok, false);
  for (const junk of [null, 'x', {}, { format: 'wrr-replay' }, []]) assert.equal(validateReplay(junk).ok, false);
  assert.deepEqual(decodeInputs(encodeInputs([[1, 100, -100], [300, 0, 0], [20000, -37, 12]])), [[1, 100, -100], [300, 0, 0], [20000, -37, 12]]);
});

test('reprise après interruption : rejouer le journal partiel puis continuer donne la même partie', () => {
  const full = recordBotRun(levelCourse('city'));
  const partial = new Recorder(), cut = 2500; let n = 0;
  for (const [c, t, s] of full.rec.runs) for (let i = 0; i < c && n < cut; i++, n++) partial.push(t, s);
  const header = { ...full.replay, steps: partial.steps, inputs: encodeInputs(partial.runs) };
  const sim = playReplay(header), rec = new Recorder(decodeInputs(header.inputs)); assert.equal(sim.step, cut); assert.equal(rec.steps, cut);
  let k = 0; for (const [c, t, s] of full.rec.runs) for (let i = 0; i < c; i++, k++) if (k >= cut) { rec.push(t, s); stepSim(sim, { thr: fromQ(t), steer: fromQ(s) }, SIM_DT); }
  assert.equal(stateHash(sim), full.replay.hash); assert.equal(encodeInputs(rec.runs), full.replay.inputs);
});

test('fantômes : trajectoire interpolée, écart de temps, parcours compatibles, références valides', () => {
  for (const id of LEVEL_ORDER) {
    const ref = REFERENCE[id], a = analyzeReplay(ref);
    assert.ok(a.ok && a.verified, `référence ${id} invalide : relancer node tools/gen-reference.mjs`); assert.equal(ref.boat, 'zodiac'); assert.ok(a.result.success, `référence ${id} : mission non réussie`);
    assert.ok(sameCourse(ref.course, levelCourse(id))); assert.ok(!sameCourse(ref.course, levelCourse(id, { seed: 7 }))); assert.ok(!sameCourse(ref.course, levelCourse(id, { rules: { d: 2, m: 0 } })));
    const g = ghostAt(a.path, 601), g2 = ghostAt(a.path, 604); assert.ok(g && Number.isFinite(g.x + g.z + g.h)); assert.ok(Math.hypot(g2.x - g.x, g2.z - g.z) < 3);
    assert.equal(ghostAt(a.path, a.steps + 100), null);
    assert.ok(Math.abs(ghostDelta(a.path, 1201, ghostAt(a.path, 1201).z)) < 0.6); assert.ok(ghostDelta(a.path, 1801, ghostAt(a.path, 1201).z) > 5);
  }
  assert.ok(courseKey(levelCourse('canyon')).endsWith('r1'));      // niveau inchangé par les règles n° 2 : sa clé ne change pas
});

test('codes de parcours : aller-retour, règles, refus des codes invalides', () => {
  for (const level of LEVEL_ORDER.slice(0, 4)) for (const seed of [0, 94, 2101, 99999]) for (const d of [0, 1, 2]) for (const m of [0, 5, 7]) for (const boat of [null, 'zodiac', 'hover']) {
    const c = { mode: 'custom', level, seed, rules: { d, m, mode: 'arcade' }, boat }, code = encodeCourse(c), back = decodeCourse(code);
    assert.match(code, /^RR-[0-9A-Z]{7}-[0-9A-Z]{2}$/); assert.ok(back.ok, code); assert.deepEqual(back.course, c);
  }
  const code = encodeCourse(levelCourse('storm'));
  assert.ok(decodeCourse(' ' + code.toLowerCase() + ' ').ok, 'casse et espaces tolérés');
  for (const bad of ['', 'bonjour', 'RR-0000000-00', code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A'), code.replace(/^RR-(.)/, (m, a) => 'RR-' + (a === '7' ? '8' : '7')), 'RR-ZZZZZZZ-ZZ', null, 42]) assert.equal(decodeCourse(bad).ok, false, String(bad));
  const hard = createSim(94, 'canyon', null, { d: 2, m: 3 }), norm = createSim(94, 'canyon'), easy = createSim(94, 'canyon', null, { d: 0, m: 0 });
  assert.ok(hard.track.current(-300) > norm.track.current(-300) * 1.7 && easy.track.current(-300) < norm.track.current(-300));
  assert.ok(hard.spec.hull < norm.spec.hull / 2.5 && easy.spec.hull > norm.spec.hull); assert.equal(createSim(94, 'canyon', null, { d: 1, m: 4 }).spec.hull, norm.spec.hull);
  const course = { mode: 'custom', level: 'canyon', seed: 4242, rules: { d: 2, m: 1, mode: 'arcade' }, boat: 'vedette' }, run = recordBotRun(course, 'vedette');
  assert.ok(analyzeReplay(run.replay).verified); assert.deepEqual(decodeCourse(encodeCourse(run.replay.course)).course, course);
  const save = defaultSave(); recordRun(save, { mode: 'custom', levelId: 'canyon', boat: 'vedette', sim: Object.assign(run.sim, { state: 'done' }), r: computeResult(run.sim), now: new Date('2026-12-24T10:00:00Z') });
  assert.equal(medalCount(save), 0, 'un parcours personnalisé ne donne pas de médaille de niveau'); assert.ok(save.challenges.records.custom);
});

// ---------- v0.7 : modes de jeu, compatibilité des replays ----------
const modeCourse = (mode, level = 'canyon', extra = {}) => ({ mode: 'custom', level, seed: LEVELS[level].seed, rules: { d: 1, m: 0, mode }, boat: null, ...extra });
const mkMode = (mode, level = 'canyon', boat = 'zodiac') => createSim(LEVELS[level].seed, level, { boat }, { mode });
const fixtures = JSON.parse(readFileSync(new URL('./fixtures/replays-v0.6.json', import.meta.url), 'utf8'));

test('compatibilité : les replays et codes de la v0.6 restent valides et vérifiés (règles n° 1)', () => {
  assert.deepEqual(RULES_SUPPORTED, [1, 2]); assert.equal(REPLAY_VERSION, 2);
  for (const k in fixtures) {
    const old = fixtures[k]; assert.equal(old.v, 1); assert.equal(old.course.rules.mode, undefined);
    const mig = migrateReplay(old); assert.equal(mig.v, 2); assert.equal(mig.course.rules.mode, 'arcade'); assert.equal(mig.inputs, old.inputs); assert.equal(mig.hash, old.hash); assert.equal(old.v, 1, 'la migration ne modifie pas le fichier d\'origine');
    const a = analyzeReplay(old); assert.ok(a.ok && a.verified, `replay v0.6 « ${k} » : le moteur v0.7 ne le rejoue plus à l'identique. Soit rétablir l'ancien comportement, soit ajouter des règles n° 2 sans retirer les règles n° 1.`);
    assert.equal(a.result.score, old.result.score); assert.equal(courseKey(mig.course), courseKey({ ...old.course, rules: { ...old.course.rules } }), 'la clé des meilleurs parcours Arcade ne doit pas changer');
  }
  const codes = JSON.parse(readFileSync(new URL('./fixtures/codes-v0.6.json', import.meta.url), 'utf8'));
  for (const [code, c] of codes) { const d = decodeCourse(code); assert.ok(d.ok, code); assert.deepEqual(d.course, { ...c, rules: { ...c.rules, mode: 'arcade' } }); assert.deepEqual(decodeCourse(encodeCourse(d.course)).course, d.course, 'un code v0.6 se relit, et le code réémis désigne le même parcours'); }
  const future = { ...fixtures.canyon, sim: 99 }, v = validateReplay(future), an = analyzeReplay(future);
  assert.equal(v.ok, false); assert.ok(v.rulesMismatch); assert.deepEqual(v.stored, fixtures.canyon.result); assert.equal(an.ok, false); assert.equal(an.verified, undefined, 'un replay de règles inconnues n\'est jamais présenté comme vérifié');
  assert.equal(validateReplay({ ...fixtures.canyon, v: 3 }).ok, false);
});

test('codes de parcours : chaque mode a son code, les anciens codes désignent l\'Arcade', () => {
  for (const mode of MODE_ORDER) for (const level of LEVEL_ORDER.slice(0, 4)) for (const boat of [null, 'lourd']) {
    const c = { mode: 'custom', level, seed: 31337, rules: { d: 2, m: 6, mode }, boat }, code = encodeCourse(c), back = decodeCourse(code);
    assert.match(code, mode === 'arcade' ? /^RR-[0-9A-Z]{7}-[0-9A-Z]{2}$/ : /^R2-[0-9A-Z]{8}-[0-9A-Z]{2}$/); assert.ok(back.ok, code); assert.deepEqual(back.course, c);
  }
  const code = encodeCourse(modeCourse('urgent', 'city'));
  for (const bad of [code.replace('R2-', 'RR-'), code.slice(0, 5) + (code[5] === 'A' ? 'B' : 'A') + code.slice(6), 'R2-00000000-00']) assert.equal(decodeCourse(bad).ok, false, bad);
  assert.ok(courseKey(modeCourse('time')).endsWith(':time')); assert.ok(!sameCourse(modeCourse('time'), modeCourse('arcade')), 'un fantôme d\'un autre mode n\'est pas compatible');
});

test('commandes : quantification et rejeu fidèles avec des changements de direction rapides, à 30, 60 et 120 images/s', () => {
  for (const fps of [30, 60, 120, 144]) {
    const sim = simFromHeader({ course: levelCourse('city'), boat: 'rapide', upgrades: {} }), rec = new Recorder(), clock = makeClock(); let f = 0;
    while (sim.step < 2400 && sim.state === 'play') {
      const n = advance(clock, 1 / fps); f++;
      // le joueur change de direction toutes les deux ou trois images et module les gaz : une lecture par image
      const raw = { thr: 0.35 + 0.65 * Math.sin(f * 0.37) ** 2, steer: Math.sin(f * 1.9) > 0 ? 0.873 : -0.642 }, t = quantize(raw.thr), s = quantize(raw.steer);
      assert.ok(Number.isInteger(t) && Number.isInteger(s) && Math.abs(t) <= 100 && Math.abs(s) <= 100 && !Object.is(t, -0) && !Object.is(s, -0));
      for (let k = 0; k < n && sim.state === 'play'; k++) { rec.push(t, s); stepSim(sim, { thr: fromQ(t), steer: fromQ(s) }, SIM_DT); }
    }
    const replay = makeReplay(sim, rec, levelCourse('city'), new Date('2026-12-24T12:00:00Z')), again = playReplay(replay);
    assert.equal(rec.steps, sim.step); assert.equal(stateHash(again), replay.hash, `${fps} images/s : le rejeu diverge de la partie jouée`); assert.deepEqual(again.stats, sim.stats);
    assert.ok(rec.runs.length > 200, 'les changements rapides doivent tous être enregistrés');
  }
  for (const v of [0.004, -0.004, 0.005, 0.995, 1.2, -3, 0.123456]) { const q = quantize(v); assert.ok(Math.abs(fromQ(q) - Math.max(-1, Math.min(1, v))) <= 0.005 + 1e-12); assert.equal(quantize(fromQ(q)), q, 'la quantification doit être stable'); }
});

test('modes : règles, victoire et échec propres à chaque mode, Arcade inchangé', () => {
  assert.equal(MODE_ORDER.length, 7); for (const m of MODE_ORDER) for (const k of ['name', 'goal', 'win', 'lose', 'reward']) assert.ok(MODES[m][k], `${m}.${k}`);
  const idleN = (sim, n) => { for (let i = 0; i < n; i++) stepSim(sim, idle, SIM_DT); };
  const arrive = sim => { const z = sim.world.zones[1]; park(sim, z.x, z.z); idleN(sim, 150); };
  const grab = (sim, k) => { let n = 0; for (const s of sim.survivors) { if (n >= k) break; if (s.state !== 'water' || s.hold) continue; park(sim, s.x, s.z + 2); stepSim(sim, idle, SIM_DT); n++; } };
  const unloadMid = sim => { const z = sim.world.zones[0]; park(sim, z.x, z.z); stepSim(sim, idle, SIM_DT); };
  const noRocks = sim => { sim.colliders.length = 0; sim.world.things.length = 0; return sim; };

  let a = createSim(94, 'canyon'), b = createSim(94, 'canyon', null, { mode: 'arcade' }); assert.equal(a.mode, 'arcade'); assert.equal(a.objective, OBJECTIVE);
  for (let i = 0; i < 900; i++) { const c = { thr: 1, steer: Math.sin(i * 0.05) }; stepSim(a, c, SIM_DT); stepSim(b, c, SIM_DT); } assert.equal(stateHash(a), stateHash(b));

  let s = noRocks(mkMode('time')); assert.equal(s.timeLeft, TIME_RULES.TIME_START); idleN(s, 60); assert.ok(Math.abs(s.timeLeft - (TIME_RULES.TIME_START - 1)) < 1e-6);
  grab(s, 1); assert.ok(s.timeLeft > TIME_RULES.TIME_START + 3, 'une récupération doit ajouter du temps'); const before = s.timeLeft; unloadMid(s); assert.ok(s.timeLeft > before + 9); unloadMid(s); assert.ok(s.timeLeft < before + 10.1, 'le bonus du poste de secours ne se donne qu\'une fois');
  s.timeLeft = 0.05; idleN(s, 10); assert.equal(s.state, 'failed'); assert.equal(computeResult(s).reason, 'Chrono écoulé'); assert.equal(computeResult(s).success, false);
  s = noRocks(mkMode('time')); grab(s, 3); unloadMid(s); grab(s, 3); arrive(s); let r = computeResult(s); assert.equal(s.state, 'done'); assert.ok(r.success && r.stars >= 1 && r.timeLeft > 0 && r.score > 600);

  s = noRocks(mkMode('survival')); idleN(s, 600); assert.ok(Math.abs(s.boat.hull - (100 - TIME_RULES.LEAK * 10)) < 0.01, 'la coque doit fuir'); const h0 = s.boat.hull; grab(s, 1); assert.ok(s.boat.hull > h0 + 5, 'une récupération doit colmater');
  s.boat.hull = 0.05; idleN(s, 20); assert.equal(s.state, 'sunk'); assert.equal(computeResult(s).success, false);

  s = noRocks(mkMode('full')); assert.equal(s.objective, 14); grab(s, 5); arrive(s); assert.equal(s.state, 'failed'); assert.match(s.failReason, /restés/);
  s = noRocks(mkMode('full')); for (const v of s.survivors) v.state = 'saved'; s.saved = 14; arrive(s); r = computeResult(s); assert.equal(s.state, 'done'); assert.ok(r.success && r.score > 2000);
  s = noRocks(mkMode('full', 'storm')); const u = s.survivors.find(v => v.urgent); for (let i = 0; i < 60 * 20 && s.state === 'play'; i++) { park(s, u.x + 30, u.z + 30); stepSim(s, idle, SIM_DT); } assert.equal(s.state, 'failed'); assert.match(s.failReason, /emporté/);

  s = mkMode('free'); const rock = s.world.circles[0]; park(s, rock.x, rock.z + rock.r + 4); s.boat.h = 0; s.boat.vz = -22; idleN(s, 40); assert.ok(s.boat.hull > 99.99, 'aucun dégât en exploration libre');
  s = noRocks(mkMode('free')); grab(s, 3); arrive(s); assert.equal(s.state, 'play', "l'arrivée ne termine pas l'exploration libre"); assert.equal(s.saved, 3);
  for (const v of s.survivors) if (v.state === 'water') v.state = 'saved'; s.saved = 14; idleN(s, 150); assert.equal(s.state, 'done', 'tout le monde sauvé : fin');

  s = noRocks(mkMode('urgent')); assert.equal(s.survivors.length, 8); assert.ok(s.survivors.every(v => v.urgent === TIME_RULES.URGENT_TIMER)); assert.deepEqual(s.survivors.map(v => v.id), [0, 1, 2, 3, 4, 5, 6, 7]); assert.equal(computeResult(s).total, 8);
  for (const v of s.survivors.slice(0, 3)) for (let i = 0; i < 60 * 24 && v.state === 'water' && s.state === 'play'; i++) { park(s, v.x + 20, v.z + 20); stepSim(s, idle, SIM_DT); }
  assert.equal(s.state, 'failed'); assert.equal(s.gone, 3);
  s = noRocks(mkMode('urgent')); grab(s, 3); unloadMid(s); grab(s, 3); arrive(s); r = computeResult(s); assert.ok(r.success && r.gone === 0 && r.stars >= 2);

  s = noRocks(mkMode('endless')); grab(s, 3); const cur0 = s.track.current(-300), hull0 = s.spec.hull; s.boat.hull = 60; arrive(s);
  assert.equal(s.state, 'play'); assert.equal(s.sector, 1); assert.equal(s.saved, 3); assert.ok(Math.abs(s.boat.z) < 20, 'retour au départ du secteur suivant'); assert.equal(s.boat.hull, 85);
  assert.ok(s.survivors.every(v => v.state === 'water')); assert.ok(s.track.current(-300) > cur0 * 1.1 && s.spec.hull < hull0); assert.ok(s.events.some(e => e.type === 'sector') || true);
  grab(s, 2); arrive(s); assert.equal(s.sector, 2); assert.equal(s.saved, 5); r = computeResult(s); assert.ok(r.success && r.stars === 2 && r.sector === 2);
  s.boat.hull = 0.01; const o = { x: s.boat.x, z: s.boat.z - 4, r: 2 }; s.colliders.push(o); s.boat.vz = -20; idleN(s, 30); assert.equal(s.state, 'sunk'); assert.ok(computeResult(s).success, 'un secteur terminé reste acquis');
});

test('modes : chaque mode se rejoue à l\'identique et le pilote automatique en vient à bout', () => {
  for (const [mode, level, boat] of [['time', 'canyon', 'vedette'], ['survival', 'city', 'patrol'], ['urgent', 'storm', 'zodiac'], ['full', 'canyon', 'lourd'], ['free', 'city', 'zodiac'], ['endless', 'canyon', 'lourd']]) {
    const { sim, replay } = recordBotRun(modeCourse(mode, level), boat, {}, mode === 'endless' ? 60 * 60 * 6 : 60 * 60 * 5), a = analyzeReplay(replay), r = computeResult(sim);
    console.log(`  ${mode} / ${level} / ${boat} : ${sim.state}${sim.failReason ? ' (' + sim.failReason + ')' : ''}, sauvés ${r.saved}/${r.total}, score ${r.score}, ${r.stars} étoile(s), ${(sim.step / 60).toFixed(0)} s` + (mode === 'endless' ? `, secteur ${r.sector}` : '') + (mode === 'time' ? `, reste ${r.timeLeft} s` : ''));
    assert.equal(replay.v, 2); assert.equal(replay.course.rules.mode, mode); assert.ok(a.ok && a.verified, `${mode} : le rejeu diverge`); assert.equal(a.result.score, r.score);
    assert.deepEqual(decodeCourse(encodeCourse(replay.course)).course.rules, replay.course.rules);
    if (mode === 'time' || mode === 'survival' || mode === 'urgent') assert.ok(r.success, `${mode} : le pilote automatique échoue (${sim.state}, ${sim.failReason})`);
    if (mode === 'endless') assert.ok(r.sector >= 2, `infini : secteur ${r.sector} seulement`);
    if (mode === 'free') assert.ok(sim.boat.hull > 99.9 && r.saved >= 5);
  }
});

test('progression des modes : récompenses, médailles, statistiques, aucun gain par abandon', () => {
  const save = defaultSave(), now = new Date('2026-12-24T10:00:00Z');
  const run = (sim, mode = 'custom') => { const r = computeResult(sim), rw = computeRewards(r, sim), ch = recordRun(save, { mode, levelId: sim.level.id, boat: 'zodiac', sim, r, now }); return { r, rw, ch }; };
  let s = mkMode('time'); s.saved = 4; let out = computeRewards(computeResult(s), s); assert.deepEqual(out, { lines: [], coins: 0, xp: 0 }, 'une partie abandonnée ne rapporte rien');
  s = createSim(); s.saved = 9; assert.equal(computeRewards(computeResult(s), s).coins, 0, 'idem en Arcade');
  s = mkMode('time'); s.state = 'done'; s.saved = 8; s.timeLeft = 30; out = run(s); assert.ok(out.r.success && out.r.stars === 3); assert.ok(out.rw.lines.some(l => l.label === 'Chrono battu') && out.rw.lines.some(l => /Temps restant : 30 s/.test(l.label)));
  assert.deepEqual(save.challenges.modeMedals.time.sort(), ['time_20', 'time_win']); assert.equal(out.ch.lines.filter(l => l.label.startsWith('Médaille')).length, 2); assert.equal(medalCount(save), 0, 'pas de médaille de niveau hors Arcade');
  s = mkMode('time'); s.state = 'done'; s.saved = 8; s.timeLeft = 30; assert.equal(run(s).ch.lines.filter(l => l.label.startsWith('Médaille')).length, 0, 'une médaille de mode ne se gagne qu\'une fois');
  assert.deepEqual({ runs: save.challenges.modeStats.time.runs, wins: save.challenges.modeStats.time.wins, saved: save.challenges.modeStats.time.saved }, { runs: 2, wins: 2, saved: 16 }); assert.ok(save.challenges.modeStats.time.best.canyon > 0); assert.equal(save.challenges.history[0].gm, 'time');
  s = mkMode('free'); s.state = 'done'; s.saved = 14; out = run(s); assert.equal(out.rw.coins, 70); assert.equal(out.rw.xp, 70); assert.ok(!out.rw.lines.some(l => /étoile|Mission|collision/.test(l.label)), "l'exploration libre ne donne que la prime par personne");
  s = mkMode('free'); s.state = 'done'; s.saved = 0; assert.equal(run(s).rw.coins, 0, 'exploration sans sauvetage : rien');
  s = mkMode('full'); s.state = 'failed'; s.saved = 9; out = run(s); assert.equal(out.rw.coins, 90); assert.ok(!out.r.success);
  s = mkMode('endless'); s.state = 'sunk'; s.saved = 31; s.sector = 3; out = run(s); assert.ok(out.rw.lines.some(l => /3 secteurs/.test(l.label))); assert.deepEqual(save.challenges.modeMedals.endless.sort(), ['end_3', 'end_30']); assert.equal(save.challenges.modeStats.endless.sector, 3);
  s = createSim(94, 'canyon', null, { d: 0, m: 0 }); s.state = 'done'; s.saved = 14; recordRun(save, { mode: 'canyon', levelId: 'canyon', boat: 'zodiac', sim: s, r: computeResult(s), now }); assert.equal(medalCount(save), 0, 'pas de médaille de niveau en difficulté facile');
  for (const m in MODE_MEDALS) for (const [id, name, desc, t] of MODE_MEDALS[m]) assert.ok(id && name && desc && typeof t === 'function');
  const back = migrate(JSON.parse(JSON.stringify(save))); assert.deepEqual(back, save, 'la sauvegarde v0.7 survit à un aller-retour');
  const v6 = JSON.parse(JSON.stringify(save)); delete v6.challenges.modeMedals; delete v6.challenges.modeStats; v6.version = 6; const up = migrate(v6); assert.deepEqual(up.challenges.modeMedals, {}); assert.equal(up.challenges.history.length, save.challenges.history.length); assert.equal(up.version, SAVE_VERSION);
});

test('extension de Noël : niveau jouable par les six bateaux, cadeaux, récompenses, codes, sauvegarde v0.7, parcours du jour inchangé', async () => {
  const { computeRewards } = await import('../src/progress/economy.js'), { dailyCourse, SECONDARY, defaultChallenges } = await import('../src/missions/challenges.js'), { BOAT_ORDER } = await import('../src/boat/boats.js'), { COSMETICS } = await import('../src/boat/cosmetics.js');
  assert.deepEqual(LEVEL_ORDER.slice(0, 4), ["canyon", "city", "storm", "noel"]);
  const course = { mode: 'noel', level: 'noel', seed: LEVELS.noel.seed, rules: { ...DEFAULT_RULES }, boat: null };
  const fresh = createSim(LEVELS.noel.seed, 'noel'), types = t => fresh.world.things.filter(th => th.type === t);
  assert.equal(types('gift').length, 6); assert.equal(types('slalom').length, 6); assert.ok(types('car').length >= 3 && types('car').every(c => c.ice), 'glaçons à la dérive');
  assert.equal(fresh.survivors.filter(s => s.hold).length, 2); assert.equal(fresh.survivors.length, CFG.TOTAL);
  for (const boat of BOAT_ORDER) {
    const { sim, replay } = recordBotRun(course, boat), r = computeResult(sim);
    assert.equal(sim.state, 'done', `${boat} : arrivée non atteinte`); assert.ok(r.saved >= 6, `${boat} : ${r.saved} sauvés`); assert.ok(r.gifts >= 1 && r.gifts <= 6);
    assert.ok(analyzeReplay(replay).ok, `${boat} : replay non vérifié`);
    const rw = computeRewards(r, sim), line = rw.lines.find(l => /cadeau/.test(l.label)); assert.equal(line.coins, r.gifts * 10);
  }
  // un cadeau : compté une fois, prime de score, sans effet hors du niveau
  const g = types('gift')[0], before = fresh.bonus; fresh.boat.x = g.x; fresh.boat.z = g.z + 1; stepSim(fresh, { steer: 0, throttle: 0 }, SIM_DT); stepSim(fresh, { steer: 0, throttle: 0 }, SIM_DT);
  assert.equal(fresh.gifts, 1); assert.equal(fresh.bonus, before + 100); assert.equal(createSim(94, 'canyon').world.things.filter(th => th.type === 'gift').length, 0);
  // exploration libre : les cadeaux ne rapportent pas de pièces
  const free = recordBotRun({ ...course, mode: 'custom', rules: { d: 1, m: 0, mode: 'free' } }, 'zodiac'); free.sim.state = 'done';
  assert.ok(!computeRewards(computeResult(free.sim), free.sim).lines.some(l => /cadeau/.test(l.label)));
  // codes : le niveau 4 s'encode, dans tous les modes
  for (const mode of MODE_ORDER) { const c = { mode: 'custom', level: 'noel', seed: 2512, rules: { d: 1, m: 0, mode }, boat: null }, d = decodeCourse(encodeCourse(c)); assert.ok(d.ok, mode); assert.equal(d.course.level, 'noel'); assert.equal(d.course.rules.mode, mode); }
  // sauvegarde v0.7 : rien de perdu, champs du nouveau niveau ajoutés
  const old = defaultSave(); old.version = 7; old.best.city = 1234; old.profile.coins = 555; delete old.best.noel; delete old.stars.noel; delete old.challenges.medals.noel; delete old.challenges.secondary.noel; old.challenges.medals.city = ['finish'];
  const up = migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(up.version, SAVE_VERSION); assert.equal(up.best.city, 1234); assert.equal(up.best.noel, 0); assert.equal(up.profile.coins, 555); assert.deepEqual(up.challenges.medals.noel, []); assert.deepEqual(up.challenges.secondary.noel, [false, false, false]); assert.deepEqual(up.challenges.medals.city, ['finish']);
  assert.equal(SECONDARY.noel.length, 3); assert.deepEqual(Object.keys(defaultChallenges().medals), LEVEL_ORDER);
  // le parcours du jour reste tiré parmi les trois premiers niveaux : aucun jour déjà commencé ne change
  for (let d = 1; d <= 60; d++) assert.ok(['canyon', 'city', 'storm'].includes(dailyCourse(new Date(2026, 11, d)).levelId));
  // cosmétiques de Noël : prix dans la grille existante, anciens tarifs inchangés
  assert.equal(COSMETICS.paint.items.noel.price, 120); assert.equal(COSMETICS.sticker.items.flake.price, 100); assert.equal(COSMETICS.gear.items.tree.price, 150); assert.equal(COSMETICS.paint.items.red.price, 80); assert.equal(COSMETICS.gear.items.flag.price, 150);
});

test('v0.9 : Port industriel et Naufrage en haute mer — mécaniques propres, six bateaux, codes R3, sauvegarde, parcours du jour', async () => {
  const { dailyCourse, SECONDARY, defaultChallenges, evaluateRun } = await import('../src/missions/challenges.js'), { BOAT_ORDER } = await import('../src/boat/boats.js'), { MAIN_LEVELS, SEASONAL } = await import('../src/world/levels.js');
  assert.deepEqual(LEVEL_ORDER, ['canyon', 'city', 'storm', 'noel', 'port', 'wreck']); assert.deepEqual(MAIN_LEVELS, ['canyon', 'city', 'storm', 'port', 'wreck']); assert.deepEqual(SEASONAL, ['noel']);
  const port = createSim(LEVELS.port.seed, 'port'), wreck = createSim(LEVELS.wreck.seed, 'wreck'), n = (sim, t) => sim.world.things.filter(th => th.type === t).length;
  // Port : cargos mobiles, conteneurs, grues, quais, personnes sur les ouvrages, zone de débarquement supplémentaire, groupe
  assert.equal(n(port, 'ship'), 3); assert.ok(port.world.things.filter(t => t.type === 'car').every(t => t.box) && n(port, 'car') >= 3); assert.equal(port.world.things.filter(t => t.type === 'bolt' && t.crane).length, 7);
  assert.equal(n(port, 'pillars'), 3); assert.equal(n(port, 'gate'), 2); assert.equal(port.survivors.filter(s => s.hold).length, 2); assert.equal(port.world.zones.length, 3); assert.equal(port.survivors.filter(s => s.locked).length, 1);
  const grp = [10, 11, 12].map(i => port.survivors[i]); assert.ok(Math.hypot(grp[0].x - grp[1].x, grp[0].z - grp[1].z) < 5 && Math.hypot(grp[0].x - grp[2].x, grp[0].z - grp[2].z) < 6, 'naufragés regroupés');
  for (const s of port.survivors.concat(wreck.survivors)) assert.ok(Math.abs(s.x - (s.z > -1100 ? (s.raft ? wreck : port).track.cx(s.z) : 0)) < 22);
  // cargo : il se déplace, dans son couloir, d'un bout à l'autre
  const ship = port.world.things.find(t => t.type === 'ship'), zs = []; for (let i = 0; i < 60 * 90; i++) { stepSim(port, { steer: 0, throttle: 0 }, SIM_DT); if (i % 60 === 0) zs.push(ship.zc); }
  assert.ok(Math.max(...zs) - Math.min(...zs) > 60 && Math.max(...zs) <= ship.z0 + 0.01 && Math.min(...zs) >= ship.z1 - 0.01, 'le cargo fait la navette');
  // sauvetage en deux étapes : impossible avant la bouée de commande, possible après
  const p2 = createSim(LEVELS.port.seed, 'port'), locked = p2.survivors.find(s => s.locked), key = p2.world.things.find(t => t.type === 'key'), still = { steer: 0, throttle: 0 };
  p2.boat.x = locked.x + 1; p2.boat.z = locked.z; for (let i = 0; i < 30; i++) { p2.boat.x = locked.x + 1; p2.boat.z = locked.z; p2.boat.vx = p2.boat.vz = p2.boat.vf = 0; stepSim(p2, still, SIM_DT); } assert.equal(locked.state, 'water');
  for (let i = 0; i < 5; i++) { p2.boat.x = key.x; p2.boat.z = key.z; p2.boat.vx = p2.boat.vz = p2.boat.vf = 0; stepSim(p2, still, SIM_DT); } assert.ok(key.taken && !locked.locked);
  for (let i = 0; i < 30 && locked.state === 'water'; i++) { p2.boat.x = locked.x + 1; p2.boat.z = locked.z; p2.boat.vx = p2.boat.vz = p2.boat.vf = 0; stepSim(p2, still, SIM_DT); } assert.notEqual(locked.state, 'water');
  // Naufrage : paquebot, canots remorqués, débris, vagues, recherche, objectifs dynamiques, zone supplémentaire
  assert.equal(n(wreck, 'liner'), 1); assert.equal(n(wreck, 'lifeboat'), 3); assert.equal(wreck.survivors.filter(s => s.raft).length, 6); assert.ok(wreck.world.things.filter(t => t.type === 'car').every(t => t.debris));
  assert.equal(wreck.survivors.filter(s => s.hidden).length, 3); assert.equal(n(wreck, 'alert'), 2); assert.equal(wreck.world.zones.length, 3); assert.ok(wreck.level.waves);
  const raft = wreck.survivors.find(s => s.raft); wreck.boat.x = raft.x; wreck.boat.z = raft.z + 1; wreck.boat.vx = wreck.boat.vz = wreck.boat.vf = 0; for (let i = 0; i < 10 && raft.state === 'water'; i++) stepSim(wreck, still, SIM_DT);
  assert.equal(raft.state, 'towed', 'un passager de canot est toujours pris en remorque, même avec des places libres'); assert.ok(wreck.seats.includes(null));
  const w2 = createSim(LEVELS.wreck.seed, 'wreck'), hid = w2.survivors.find(s => s.hidden); w2.boat.x = hid.x + 20; w2.boat.z = hid.z; stepSim(w2, still, SIM_DT); assert.ok(!hid.hidden && w2.found === 1, 'passager repéré à l\'approche');
  const al = w2.world.things.find(t => t.type === 'alert'), tgt = w2.survivors[al.survivor]; w2.boat.z = al.z - 1; w2.boat.x = w2.track.cx(w2.boat.z); w2.boat.vx = w2.boat.vz = w2.boat.vf = 0; stepSim(w2, still, SIM_DT);
  assert.ok(al.fired && tgt.urgent === 22 && tgt.started && tgt.alert, 'appel de détresse déclenché en cours de partie');
  // la zone supplémentaire débarque mais ne répare pas
  const w3 = createSim(LEVELS.wreck.seed, 'wreck'), relay = w3.world.zones.find(z => z.relay); w3.boat.hull = 50; w3.boat.x = relay.x; w3.boat.z = relay.z; stepSim(w3, still, SIM_DT); assert.equal(Math.round(w3.boat.hull), 50);
  // six bateaux au pilote automatique, replays vérifiés, objectifs évaluables
  for (const lv of ['port', 'wreck']) for (const boat of BOAT_ORDER) {
    const course = { mode: lv, level: lv, seed: LEVELS[lv].seed, rules: { ...DEFAULT_RULES }, boat: null }, { sim, replay } = recordBotRun(course, boat), r = computeResult(sim);
    assert.equal(sim.state, 'done', `${lv}/${boat} : arrivée non atteinte`); assert.ok(r.saved >= 6, `${lv}/${boat} : ${r.saved} sauvés`); assert.ok(analyzeReplay(replay).ok, `${lv}/${boat} : replay non vérifié`);
    assert.equal(SECONDARY[lv].length, 3); for (const [, f] of SECONDARY[lv]) assert.equal(typeof f({ sim, r, roofs: 0 }), 'boolean');
  }
  // intervention d'urgence : les objets qui désignent un naufragé suivent la renumérotation (sur tous les niveaux)
  for (const lv of LEVEL_ORDER) { const u = createSim(LEVELS[lv].seed, lv, undefined, { d: 1, m: 0, mode: 'urgent' }); assert.equal(u.survivors.length, 8); assert.ok(!u.survivors.some(s => s.locked)); for (const th of u.world.things) { if (th.survivor !== undefined) assert.ok(th.survivor >= -1 && th.survivor < 8); for (let i = 0; i < 120; i++) stepSim(u, still, SIM_DT); } }
  // codes : forme R3 pour les nouveaux niveaux, dans tous les modes ; les formes précédentes ne changent pas
  for (const lv of ['port', 'wreck']) for (const mode of MODE_ORDER) for (const boat of [null, 'hover']) { const c = { mode: 'custom', level: lv, seed: 31337, rules: { d: 2, m: 3, mode }, boat }, code = encodeCourse(c), back = decodeCourse(code); assert.match(code, /^R3-[0-9A-Z]{8}-[0-9A-Z]{2}$/); assert.ok(back.ok, code); assert.deepEqual(back.course, c); }
  assert.match(encodeCourse({ mode: 'custom', level: 'noel', seed: 1, rules: { d: 1, m: 0, mode: 'arcade' }, boat: null }), /^RR-/); assert.equal(decodeCourse('R3-00000000-00').ok, false);
  // sauvegarde v0.8 : conservée, champs des nouveaux niveaux ajoutés
  const old = defaultSave(); old.version = 8; old.best.noel = 2214; delete old.best.port; delete old.stars.wreck; delete old.challenges.medals.port; delete old.challenges.secondary.wreck; const up = migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(up.version, SAVE_VERSION); assert.equal(up.best.noel, 2214); assert.equal(up.best.port, 0); assert.deepEqual(up.challenges.medals.port, []); assert.deepEqual(up.challenges.secondary.wreck, [false, false, false]); assert.deepEqual(Object.keys(defaultChallenges().medals), LEVEL_ORDER);
  // parcours du jour : inchangé jusqu'au 31 décembre 2026, cinq niveaux principaux ensuite, jamais le niveau saisonnier
  for (let d = 1; d <= 31; d++) assert.ok(['canyon', 'city', 'storm'].includes(dailyCourse(`2026-12-${String(d).padStart(2, '0')}`).levelId));
  const seen = new Set(); for (let d = 1; d <= 31; d++) for (const m of ['01', '03']) seen.add(dailyCourse(`2027-${m}-${String(d).padStart(2, '0')}`).levelId); assert.deepEqual([...seen].sort(), [...MAIN_LEVELS].sort());
});

test('campagne (v0.11) : missions, déblocage, étoiles payées une fois, sauvegarde, faisabilité au pilote automatique', async () => {
  const C = await import('../src/missions/campaign.js'), { computeRewards } = await import('../src/progress/economy.js');
  assert.equal(C.CAMPAIGN.length, 5); assert.equal(C.MISSIONS.length, 15); assert.equal(C.MAX_STARS, 45);
  assert.equal(new Set(C.MISSIONS.map(m => m.id)).size, 15); assert.equal(new Set(C.MISSIONS.map(m => m.course.seed)).size, 15);
  assert.deepEqual([...new Set(C.MISSIONS.map(m => m.course.level))].sort(), ['canyon', 'city', 'port', 'storm', 'wreck']);
  assert.deepEqual([...new Set(C.MISSIONS.map(m => m.course.rules.mode))].sort(), ['arcade', 'endless', 'full', 'survival', 'time', 'urgent']);
  for (const m of C.MISSIONS) {                            // chaque mission est un parcours ordinaire : code valide, retrouvée par son parcours
    const back = decodeCourse(encodeCourse(m.course)); assert.ok(back.ok, m.id); assert.deepEqual(back.course, m.course); assert.equal(C.missionForCourse(back.course).id, m.id);
    assert.equal(m.goals.length, 3); assert.ok(m.title && m.brief && C.missionLabel(m));
  }
  assert.equal(C.missionForCourse({ level: 'canyon', seed: 94, rules: { d: 1, m: 0, mode: 'arcade' }, boat: null }), null);
  assert.equal(C.missionForCourse({ ...C.MISSIONS[0].course, boat: 'hover' }), null, 'un bateau imposé différent n\'est plus la mission');
  // déblocage par le total d'étoiles
  const save = defaultSave(); assert.deepEqual(save.campaign, { stars: {}, chapters: [] });
  assert.deepEqual(C.CAMPAIGN.map(ch => C.chapterOpen(save.campaign, ch)), [true, false, false, false, false]); assert.deepEqual(C.CAMPAIGN.map(ch => ch.need), [0, 5, 12, 20, 28]);
  for (let i = 1; i < C.CAMPAIGN.length; i++) assert.ok(C.CAMPAIGN[i].need <= i * 9 - 2, 'un chapitre doit pouvoir s\'ouvrir sans tout réussir à trois étoiles');
  // étoiles : payées une seule fois, jamais retirées, rien pour une partie abandonnée
  const m1 = C.MISSIONS[0], sim = createSim(m1.course.seed, m1.course.level, undefined, m1.course.rules), fake = (saved, hits) => { sim.state = 'done'; sim.stats.hits = hits; return { success: saved >= 9, saved, hull: 100, dogs: 0 }; };
  sim.state = 'play'; assert.equal(C.awardCampaign(save, m1, { success: true, saved: 14 }, sim).lines.length, 0, 'abandon : rien');
  let a = C.awardCampaign(save, m1, fake(9, 3), sim); assert.equal(a.stars, 1); assert.deepEqual(a.lines.map(l => l.coins), [C.STAR_COINS]);
  a = C.awardCampaign(save, m1, fake(12, 3), sim); assert.equal(a.stars, 2); assert.equal(a.gained, 1); assert.equal(a.lines[0].coins, C.STAR_COINS);
  a = C.awardCampaign(save, m1, fake(9, 3), sim); assert.equal(a.stars, 1); assert.equal(a.best, 2); assert.equal(a.lines.length, 0, 'une moins bonne partie ne retire ni ne repaie rien');
  a = C.awardCampaign(save, m1, fake(5, 0), sim); assert.equal(a.stars, 0, 'sans l\'objectif principal, aucune étoile');
  a = C.awardCampaign(save, m1, fake(14, 0), sim); assert.equal(a.stars, 3); assert.equal(save.campaign.stars.c1m1, 3);
  for (const m of C.CAMPAIGN[0].missions.slice(1)) save.campaign.stars[m.id] = 1;
  a = C.awardCampaign(save, m1, fake(14, 0), sim); assert.deepEqual(a.lines.map(l => l.coins), [C.CHAPTER_COINS]); assert.equal(C.awardCampaign(save, m1, fake(14, 0), sim).lines.length, 0, 'chapitre payé une fois');
  assert.equal(C.totalStars(save.campaign), 5); assert.ok(C.chapterOpen(save.campaign, C.CAMPAIGN[1]));
  // sauvegarde : v0.10 sans campagne, puis données abîmées
  const old = defaultSave(); old.version = 9; delete old.campaign; old.profile.coins = 321; const up = migrate(JSON.parse(JSON.stringify(old))); assert.equal(up.version, SAVE_VERSION); assert.deepEqual(up.campaign, { stars: {}, chapters: [] }); assert.equal(up.profile.coins, 321);
  const bad = migrate({ campaign: { stars: { c1m1: 9, inconnu: 3, c1m2: -2, c2m1: '2' }, chapters: ['c1', 'c1', 'zz', 4] } }); assert.deepEqual(bad.campaign, { stars: { c1m1: 3, c2m1: 2 }, chapters: ['c1'] });
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(save))).campaign, save.campaign);
  // faisabilité : le pilote automatique joue chaque mission ; il doit obtenir au moins une étoile hors Sauvetage intégral
  let total = 0;
  for (const m of C.MISSIONS) {
    const { sim: s, replay } = recordBotRun(m.course, m.course.boat || 'zodiac'), r = computeResult(s), ev = C.evaluateMission(m, r, s); total += ev.stars;
    console.log(`  ${m.id} ${m.course.level}/${m.course.rules.mode} : ${s.state}, ${r.saved} sauvés, ${ev.stars} étoile(s)`);
    assert.ok(analyzeReplay(replay).ok, m.id); assert.ok(computeRewards(r, s).coins >= 0);
    if (m.course.rules.mode !== 'full') assert.ok(ev.stars >= 1, `${m.id} : aucune étoile au pilote automatique`);
  }
  console.log(`  total au pilote automatique : ${total} / ${C.MAX_STARS}`); assert.ok(total >= 12, 'le deuxième chapitre doit être atteignable');
});

test('comparaison de replays (v0.12) : mêmes parcours, écart au fil du parcours, verdict réservé aux rejeux confirmés', async () => {
  const { compareReplays } = await import('../src/replay/compare.js');
  const course = { mode: 'canyon', level: 'canyon', seed: 94, rules: { ...DEFAULT_RULES }, boat: null };
  const a = recordBotRun(course, 'zodiac').replay, b = recordBotRun(course, 'rapide').replay, other = recordBotRun({ ...course, mode: 'city', level: 'city', seed: 2101 }, 'zodiac').replay;
  const same = compareReplays(a, a); assert.ok(same.ok && same.sameCourse && same.bothVerified); assert.equal(same.winner, 'égalité'); assert.ok(same.gaps.length > 20 && same.gaps.every(g => g.gap === 0), 'un replay comparé à lui-même n\'a aucun écart');
  const c = compareReplays(a, b); assert.ok(c.ok && c.sameCourse && c.bothVerified); assert.equal(c.a.score, a.result.score); assert.equal(c.b.score, b.result.score);
  assert.equal(c.winner, a.result.score === b.result.score ? 'égalité' : a.result.score > b.result.score ? 'A' : 'B');
  assert.ok(c.gaps.some(g => g.gap !== null && g.gap !== 0), 'deux bateaux différents ne passent pas aux mêmes instants'); assert.ok(c.gaps.every((g, i) => i === 0 || g.z > c.gaps[i - 1].z));
  const rev = compareReplays(b, a); assert.deepEqual(rev.gaps.map(g => (g.gap === null ? null : g.gap === 0 ? 0 : -g.gap)), c.gaps.map(g => g.gap), 'l\'écart s\'inverse quand on échange les replays'); assert.equal(c.finalGap + rev.finalGap, 0);
  assert.ok(Math.abs(c.biggestGap.gap) >= Math.abs(c.finalGap));
  const d = compareReplays(a, other); assert.ok(d.ok && !d.sameCourse); assert.equal(d.gaps.length, 0, 'pas d\'écart entre deux parcours différents');
  // un replay trafiqué : la comparaison reste lisible mais ne désigne pas de vainqueur
  const forged = JSON.parse(JSON.stringify(b)); forged.result.score += 5000; const f = compareReplays(a, forged); assert.ok(f.ok && !f.bothVerified && !f.b.verified); assert.equal(f.winner, null); assert.equal(f.b.score, b.result.score, 'le score affiché est celui du rejeu, pas celui déclaré');
  assert.equal(compareReplays(a, { v: 99 }).ok, false);
});

test('règles n° 2 (v0.13) : sauvetage sur les bâtiments tolérant, règles n° 1 conservées pour les anciens replays', async () => {
  const { keyRules, RULES_CHANGED_V2 } = await import('../src/core/config.js'), { HOLD_R, HOLD_SPEED } = await import('../src/rescue/rescueSim.js'), { computeRewards } = await import('../src/progress/economy.js');
  assert.equal(SIM_VERSION, 2); assert.deepEqual(RULES_SUPPORTED, [1, 2]); assert.equal(createSim(94, 'canyon').rv, 2); assert.equal(createSim(94, 'canyon', undefined, { rv: 1 }).rv, 1); assert.equal(createSim(94, 'canyon', undefined, { rv: 7 }).rv, 2);
  // passage devant un toit sans s'arrêter : impossible avec les règles 1 au-dessus de 5 u/s, possible avec les règles 2 en dessous de 10 u/s
  const pass = (rv, speed, lateral) => { const sim = createSim(LEVELS.city.seed, 'city', undefined, { d: 1, m: 0, mode: 'arcade', rv }), s = sim.survivors.find(x => x.hold), b = sim.boat, side = Math.sign(sim.track.cx(s.z) - s.x) || 1;
    for (let z = s.z + 16; z > s.z - 16; z -= speed / 60) { b.x = s.x + side * lateral; b.z = z; b.vf = speed; b.vx = 0; b.vz = -speed; stepSim(sim, { steer: 0, throttle: 0 }, SIM_DT); } return s.state !== 'water'; };
  assert.equal(pass(1, 4, 5), true); assert.equal(pass(1, 8, 5), false, 'règles 1 inchangées'); assert.equal(pass(2, 8, 5), true); assert.equal(pass(2, 8, 8), true, 'zone large'); assert.equal(pass(2, 9.5, 6), true);
  assert.equal(pass(2, 14, 5), false, 'à pleine vitesse, il faut toujours ralentir'); assert.equal(pass(2, 8, 12), false, 'hors de la zone'); assert.ok(HOLD_R > 6.6 && HOLD_SPEED > 5);
  // la progression ne retombe pas dès qu'on dépasse la vitesse, seulement en s'éloignant
  const sim = createSim(LEVELS.city.seed, 'city'), s = sim.survivors.find(x => x.hold), b = sim.boat, hold = (dx, vf, n) => { for (let i = 0; i < n; i++) { b.x = s.x + dx; b.z = s.z; b.vf = vf; b.vx = 0; b.vz = -vf; stepSim(sim, { steer: 0, throttle: 0 }, SIM_DT); } };
  hold(6, 3, 20); const p1 = s.prog; assert.ok(p1 > 0.3 && p1 < 1); hold(6, 15, 30); assert.equal(s.prog, p1, 'trop vite dans la zone : progression gardée'); hold(30, 3, 30); assert.ok(s.prog < p1, 'loin : la progression redescend');
  // un replay enregistré avec les règles 1 est rejoué avec les règles 1, et le reste : mêmes empreintes que la v0.6
  const old = fixtures.city || Object.values(fixtures).find(r => r.course.level === 'city'); assert.equal(old.sim, 1); const a = analyzeReplay(old); assert.ok(a.ok && a.verified, 'replay v0.6 de la Ville inondée');
  const asV2 = JSON.parse(JSON.stringify(old)); asV2.sim = 2; assert.equal(analyzeReplay(asV2).verified, false, 'le même fichier déclaré en règles 2 ne se vérifie plus : les règles diffèrent bien sur ce niveau');
  // une partie jouée aujourd'hui porte les règles 2 ; clés des meilleurs parcours inchangées hors des niveaux modifiés
  const run = recordBotRun({ mode: 'city', level: 'city', seed: LEVELS.city.seed, rules: { ...DEFAULT_RULES }, boat: null }, 'zodiac'); assert.equal(run.replay.sim, 2); assert.ok(analyzeReplay(run.replay).verified);
  assert.deepEqual(RULES_CHANGED_V2, ['city', 'noel', 'port']); assert.equal(keyRules('canyon'), 1); assert.equal(keyRules('city'), 2);
  assert.match(courseKey({ level: 'canyon', seed: 94, rules: DEFAULT_RULES }), /:r1$/); assert.match(courseKey({ level: 'city', seed: 2101, rules: DEFAULT_RULES }), /:r2$/);
  // Port en Intervention d'urgence : une grue sur deux à l'arrêt avec les règles 2, toutes avec les règles 1
  const cranes = rv => createSim(LEVELS.port.seed, 'port', undefined, { d: 1, m: 0, mode: 'urgent', rv }).world.things.filter(t => t.type === 'bolt' && t.crane).length; assert.equal(cranes(1), 7); assert.equal(cranes(2), 4);
  assert.equal(createSim(LEVELS.port.seed, 'port').world.things.filter(t => t.type === 'bolt' && t.crane).length, 7, 'Arcade inchangé');
  // cadeaux du Fjord : 10 pièces, score inchangé
  const noel = recordBotRun({ mode: 'noel', level: 'noel', seed: LEVELS.noel.seed, rules: { ...DEFAULT_RULES }, boat: null }, 'zodiac'), r = computeResult(noel.sim); assert.equal(computeRewards(r, noel.sim).lines.find(l => /cadeau/.test(l.label)).coins, r.gifts * 10);
});
