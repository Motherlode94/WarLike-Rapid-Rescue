// Interface des replays (liste, import, export, lecteur, résumé avec carte) et des codes
// de parcours (création, copie, import).
import { LEVELS, LEVEL_ORDER } from '../world/levels.js';
import { BOATS, BOAT_ORDER } from '../boat/boats.js';
import { SIM_DT } from '../core/clock.js';
import { courseKey } from '../replay/record.js';
import { encodeCourse, decodeCourse, DIFFICULTIES, MODIFIERS } from '../replay/code.js';
import { MODES, MODE_ORDER } from '../missions/modes.js';
const SHORT = { zodiac: 'Pneumatique', vedette: 'Vedette', rapide: 'Rapide', patrol: 'Patrouilleur', lourd: 'Lourd', hover: 'Aéroglisseur' };

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

export async function copyText(text) { try { await navigator.clipboard.writeText(text); return true; } catch (_) { return false; } }
export function downloadText(name, text) {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return true; }
  catch (_) { return false; }
}
export function courseLabel(c) {
  const mods = MODIFIERS.filter(([bit]) => c.rules.m & bit).map(([, n]) => n.toLowerCase());
  return (c.rules.mode && c.rules.mode !== 'arcade' ? MODES[c.rules.mode].name + ' — ' : '') + `${LEVELS[c.level].name} n° ${c.seed}` + (c.rules.d !== 1 ? `, ${DIFFICULTIES[c.rules.d].toLowerCase()}` : '') + (mods.length ? `, ${mods.join(', ')}` : '') + (c.boat ? `, ${BOATS[c.boat].name} imposé` : '');
}
const replayLine = r => `${r.result.failed ? 'échec, ' + r.result.saved + ' sauvés' : r.result.sunk ? 'coulé' : r.result.saved + ' sauvés, ' + r.result.score + ' pts'} · ${mmss(r.result.time)} · ${BOATS[r.boat].name} · ${r.date.slice(8, 10)}/${r.date.slice(5, 7)}`;

// Onglet « Replays » de l'écran Missions.
let pick = null;                                         // premier replay choisi pour une comparaison
export function renderReplays(body, api) {
  const st = api.store(), row = (title, r) => {
    const box = el('div', 'task'), top = el('div', 'taskTop'); top.append(el('span', null, title), el('b', null, r.result.sunk ? '—' : '★'.repeat(r.result.stars) + '☆'.repeat(3 - r.result.stars)));
    const btns = el('div', 'rowBtns'), watch = el('button', 'buy', 'Regarder'), exp = el('button', 'buy alt', 'Exporter');
    watch.onclick = () => api.watch(r); exp.onclick = () => api.exportReplay(r); btns.append(watch, exp);
    const cmp = el('button', 'buy alt', pick === r ? 'Choisi — annuler' : pick ? 'Comparer avec le choisi' : 'Comparer'); cmp.dataset.cmp = '1';
    cmp.onclick = () => { if (pick === r) pick = null; else if (!pick) pick = r; else { const a = pick; pick = null; api.compare(a, r); } api.refresh(); }; btns.append(cmp);
    box.append(top, el('small', null, `${courseLabel(r.course)} — ${replayLine(r)}`), btns); body.appendChild(box);
  };
  body.append(el('div', 'lbl', 'Dernière partie'));
  if (st.last) row('Dernier parcours', st.last); else body.append(el('p', 'tabNote', 'Terminez une partie pour enregistrer un replay.'));
  const best = Object.values(st.best).sort((a, b) => (b.date > a.date ? 1 : -1));
  if (best.length) { body.append(el('div', 'lbl', 'Meilleurs parcours')); for (const r of best) row(r.course.mode === 'daily' ? 'Parcours du jour' : LEVELS[r.course.level].name, r); }
  body.append(el('div', 'lbl', 'Replay importé'));
  if (st.imported) row('Parcours importé', st.imported);
  const ta = el('textarea', 'paste'); ta.id = 'importText'; ta.placeholder = 'Collez ici le contenu d\'un fichier de replay'; ta.rows = 3;
  const file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.id = 'importFile';
  const go = el('button', 'buy', 'Importer'), msg = el('p', 'tabNote'); msg.id = 'importMsg';
  const run = text => { const res = api.importText(text); msg.textContent = res.ok ? (res.verified ? 'Replay importé et vérifié par rejeu.' : 'Replay importé, mais le rejeu ne confirme pas son résultat.') : res.reason; if (res.ok) api.refresh(); };
  go.onclick = () => run(ta.value); file.onchange = () => { const f = file.files[0]; if (f) f.text().then(run); };
  const btns = el('div', 'rowBtns'); btns.append(go, file); body.append(ta, btns, msg);
  body.append(el('p', 'tabNote', 'Le fantôme affiché en course se choisit dans les paramètres : meilleur, dernier, importé ou référence.'));
}

// Lecteur de replay : barre de commandes, résumé et carte.
export function createReplayViewer(h) {
  const SPEEDS = [1, 2, 4, 8]; let a = null, mapT = 0;
  $('rPlay').onclick = () => h.toggle(); $('rRestart').onclick = () => h.seek(0); $('rClose').onclick = () => h.close();
  $('rSpeed').onclick = () => h.speed(SPEEDS[(SPEEDS.indexOf(h.state().speed) + 1) % SPEEDS.length]);
  $('rSeek').addEventListener('change', e => h.seek(+e.target.value));
  $('rInfo').onclick = () => { $('rsum').hidden = !$('rsum').hidden; };

  function drawMap(step) {
    const cv = $('rMap'), x = cv.getContext('2d'), W = cv.width, H = cv.height, t = a.track, z0 = 30, z1 = t.endZ - 30, sy = H / (z0 - z1), sx = W / 150, X = wx => W / 2 + wx * sx, Y = wz => (z0 - wz) * sy;
    x.clearRect(0, 0, W, H); x.fillStyle = '#1a7fa3'; x.beginPath();
    for (let z = z0; z >= z1; z -= 8) x.lineTo(X(t.cx(z) - t.hw(z)), Y(z)); for (let z = z1; z <= z0; z += 8) x.lineTo(X(t.cx(z) + t.hw(z)), Y(z)); x.fill();
    x.strokeStyle = '#3ddc84'; x.lineWidth = 2; for (const zn of a.zones) { x.beginPath(); x.arc(X(zn.x), Y(zn.z), 5, 0, 7); x.stroke(); }
    x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i < a.path.length; i += 3) x.lineTo(X(a.path[i]), Y(a.path[i + 1])); x.stroke();
    for (const e of a.rescues) if (e.type === 'pickup') { x.fillStyle = '#ffe14d'; x.beginPath(); x.arc(X(e.x), Y(e.z), 2.5, 0, 7); x.fill(); }
    x.strokeStyle = '#ff4d4d'; x.lineWidth = 2; for (const e of a.collisions) { const px = X(e.x), py = Y(e.z); x.beginPath(); x.moveTo(px - 3, py - 3); x.lineTo(px + 3, py + 3); x.moveTo(px + 3, py - 3); x.lineTo(px - 3, py + 3); x.stroke(); }
    const i = Math.min(a.path.length / 3 - 1, Math.floor(step / 6)) * 3; x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(X(a.path[i]), Y(a.path[i + 1]), 4, 0, 7); x.fill();
  }
  return {
    open(replay, analysis) {
      a = analysis; $('rbar').hidden = false; $('rsum').hidden = true; $('rSeek').max = analysis.steps; $('rSeek').value = 0;
      const r = analysis.result, box = $('rSumBody'); box.textContent = '';
      box.append(el('p', analysis.verified ? 'ok' : 'warn', analysis.verified ? 'Replay vérifié : le rejeu reproduit exactement le résultat enregistré.' : analysis.reason));
      box.append(el('div', 'lbl', 'Résultat'), el('p', null, `${courseLabel(replay.course)} — ${BOATS[replay.boat].name}. ${r.sunk ? 'Bateau coulé' : r.success ? 'Mission réussie' : 'Objectif non atteint'} : ${r.saved} / ${r.total} sauvés, ${r.score} points, ${mmss(r.time)}, coque ${r.hull} %.`));
      const list = (title, items, fmt, empty) => { box.append(el('div', 'lbl', title)); if (!items.length) box.append(el('p', 'tabNote', empty)); for (const e of items) box.append(el('div', 'ev', `${mmss(e.t)}  ${fmt(e)}`)); };
      list('Sauvetages', analysis.rescues, e => ({ pickup: e.towed ? 'naufragé remorqué' : 'naufragé à bord', unload: `${e.n} personne${e.n > 1 ? 's' : ''} débarquée${e.n > 1 ? 's' : ''}`, lost: 'bouée perdue', gone: 'naufragé emporté' })[e.type], 'Aucun sauvetage.');
      list('Collisions', analysis.collisions, e => ({ hit: 'choc', shock: 'décharge électrique', bolt: 'foudre' })[e.type] + (e.damage ? ` (−${e.damage} % de coque)` : ''), 'Aucune collision.');
      drawMap(0);
    },
    close() { $('rbar').hidden = true; $('rsum').hidden = true; },
    update(step, st, now) {
      $('rPlay').textContent = st.playing ? '❚❚' : (step >= a.steps ? '↺' : '▶'); $('rSpeed').textContent = '×' + st.speed;
      $('rTime').textContent = `${mmss(step * SIM_DT)} / ${mmss(a.steps * SIM_DT)}`;
      if (document.activeElement !== $('rSeek')) $('rSeek').value = step;
      if (!$('rsum').hidden && now - mapT > 250) { mapT = now; drawMap(step); }
    },
  };
}

// Écran « Modes de jeu » : mode, niveau, bateau, difficulté, modificateurs, objectifs,
// records, récompenses, et code de parcours (création, copie, import).
export function createCourseUI(h) {
  const c = { mode: 'custom', level: 'canyon', seed: LEVELS.canyon.seed, rules: { d: 1, m: 0, mode: 'arcade' }, boat: null };
  const seg = (id, items, get, set) => { const box = $(id); box.textContent = ''; items.forEach(([v, label]) => { const b = el('button', get(v) ? 'on' : '', label); b.onclick = () => { set(v); render(); }; box.appendChild(b); }); };
  // Un parcours standard (Arcade, règles normales, graine du niveau, bateau libre) compte pour les records et médailles du niveau.
  const course = () => { const std = c.rules.mode === 'arcade' && c.rules.d === 1 && c.rules.m === 0 && c.seed === LEVELS[c.level].seed && !c.boat; return { ...c, mode: std ? c.level : 'custom', rules: { ...c.rules } }; };
  function render() {
    const save = h.save(), M = MODES[c.rules.mode], st = save.challenges.modeStats[c.rules.mode], owned = BOAT_ORDER.filter(id => save.profile.boats[id]);
    seg('ccMode', MODE_ORDER.map(id => [id, MODES[id].name]), v => c.rules.mode === v, v => { c.rules.mode = v; });
    seg('ccLevel', LEVEL_ORDER.map(id => [id, LEVELS[id].name]), v => c.level === v, v => { if (c.seed === LEVELS[c.level].seed) c.seed = LEVELS[v].seed; c.level = v; });
    seg('ccDiff', DIFFICULTIES.map((n, i) => [i, n]), v => c.rules.d === v, v => { c.rules.d = v; });
    seg('ccMods', MODIFIERS, v => !!(c.rules.m & v), v => { c.rules.m ^= v; });
    seg('ccMine', owned.map(id => [id, SHORT[id]]), v => !c.boat && save.profile.boat === v, v => { c.boat = null; h.selectBoat(v); });
    seg('ccBoat', [[null, 'Libre'], ...BOAT_ORDER.map(id => [id, SHORT[id]])], v => c.boat === v, v => { c.boat = v; });
    $('ccSeed').value = c.seed; $('ccCode').value = encodeCourse(course());
    $('ccNote').textContent = c.boat ? `Bateau imposé par le code : ${BOATS[c.boat].name}, sans améliorations, même si vous ne le possédez pas.` : `Vous jouerez avec : ${BOATS[save.profile.boat].name} (changez-le ci-dessus ou au garage).`;
    const info = $('ccInfo'); info.textContent = '';
    const line = (k, v) => { const p = el('p'); p.append(el('b', null, k + ' : '), document.createTextNode(v)); info.appendChild(p); };
    line('Objectif', M.goal); line('Victoire', M.win); line('Échec', M.lose); line('Récompenses', M.reward);
    const best = c.rules.mode === 'arcade' ? save.best[c.level] : st && st.best[c.level];
    line('Record personnel', best ? `${best} points sur ${LEVELS[c.level].name}` + (st ? ` — ${st.wins} réussite${st.wins > 1 ? 's' : ''} sur ${st.runs} partie${st.runs > 1 ? 's' : ''}` + (st.sector ? `, secteur ${st.sector + 1} atteint` : '') : '') : 'aucune partie dans ce mode sur ce niveau');
  }
  $('ccSeed').addEventListener('change', () => { c.seed = Math.max(0, Math.min(99999, Math.floor(+$('ccSeed').value || 0))); render(); });
  $('ccRandom').onclick = () => { c.seed = Math.floor(Math.random() * 100000); render(); };
  $('ccCopy').onclick = async () => { $('ccCode').select(); h.toast((await copyText($('ccCode').value)) ? 'Code copié' : 'Copie impossible ici : sélectionnez le code à la main'); };
  $('ccLoad').onclick = () => {
    const res = decodeCourse($('ccImport').value); $('ccMsg').textContent = res.ok ? `Code valide : ${courseLabel(res.course)}.` : res.reason; $('ccMsg').className = res.ok ? 'ok' : 'warn';
    if (res.ok) { Object.assign(c, res.course, { rules: { ...res.course.rules } }); render(); }
  };
  $('ccPlay').onclick = () => h.play(course());
  return { open() { $('ccMsg').textContent = ''; render(); }, get course() { return course(); }, key: () => courseKey(c), render };
}
