// Certification automatisée de la simulation (node --test tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, OBJECTIVE } from '../src/core/config.js';
import { createSim, stepSim, counts } from '../src/core/sim.js';
import { makeTrack } from '../src/world/track.js';
import { generateWorld, dockSlot } from '../src/world/worldgen.js';
import { computeResult, progress } from '../src/missions/mission.js';
import { stepTow } from '../src/towing/towSim.js';
import { runBot } from './bot.mjs';
import { LEVELS, LEVEL_ORDER } from '../src/world/levels.js';
import { stepThings } from '../src/world/thingsSim.js';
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
