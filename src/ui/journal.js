// Écran « Missions » : missions du jour, objectifs de la semaine, médailles et objectifs
// secondaires, carnet de collection, historique des records.
import { LEVELS, LEVEL_ORDER } from '../world/levels.js';
import { BOATS, BOAT_ORDER } from '../boat/boats.js';
import { MEDALS, MEDAL_ORDER, SECONDARY, DISCOVERIES, PAR_TIME, DAILY_COINS, WEEKLY_COINS, DAILY_COURSE_COINS, MEDAL_COINS,
         missionLabel, refreshChallenges, dailyCourse, medalCount, MODE_MEDALS } from '../missions/challenges.js';
import { MODES, MODE_ORDER } from '../missions/modes.js';
import { GRADES, gradeFor } from '../progress/economy.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mmss = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
const MODE = { canyon: 'Canyon', city: 'Ville inondée', storm: 'Archipel en tempête', noel: 'Fjord de Noël', port: 'Port industriel', wreck: 'Naufrage en haute mer', random: 'Aléatoire', daily: 'Parcours du jour', custom: 'Personnalisé' };

export function createJournal(save, extra = {}) {
  let tab = 'missions';
  const body = $('journalBody');
  const task = (label, p, n, done, coins) => {
    const row = el('div', 'task' + (done ? ' done' : '')), bar = el('div', 'taskBar'), fill = el('div'); fill.style.width = Math.round(Math.min(1, p / n) * 100) + '%'; bar.appendChild(fill);
    const top = el('div', 'taskTop'); top.append(el('span', null, label), el('b', null, done ? 'Terminé' : `${p} / ${n}`));
    row.append(top, bar, el('small', null, done ? `${coins} pièces reçues` : `Récompense : ${coins} pièces`)); return row;
  };
  const head = t => el('div', 'lbl', t);

  function missions() {
    const c = refreshChallenges(save), d = dailyCourse();
    body.append(head('Parcours du jour'), task(`${LEVELS[d.levelId].name} — parcours n° ${d.seed}${c.daily.best ? ` (meilleur : ${c.daily.best})` : ''}`, c.daily.done ? 1 : 0, 1, c.daily.done, DAILY_COURSE_COINS));
    body.append(head('Missions du jour (facultatives)')); for (const m of c.missions.daily) body.append(task(missionLabel(m), m.p, m.n, m.done, DAILY_COINS));
    body.append(head('Objectifs de la semaine')); for (const m of c.missions.weekly) body.append(task(missionLabel(m), m.p, m.n, m.done, WEEKLY_COINS));
    body.append(el('p', 'tabNote', 'Les missions changent chaque jour à minuit (temps universel), les objectifs chaque lundi. Manquer un jour ne fait rien perdre.'));
  }
  function medals() {
    const c = save.challenges;
    body.append(el('p', 'tabNote', `${medalCount(save)} médaille${medalCount(save) > 1 ? 's' : ''} sur ${LEVEL_ORDER.length * MEDAL_ORDER.length}. Chaque médaille rapporte ${MEDAL_COINS} pièces, une seule fois.`));
    for (const id of LEVEL_ORDER) {
      body.append(head(`${LEVELS[id].num} · ${LEVELS[id].name}`));
      const grid = el('div', 'medals');
      for (const m of MEDAL_ORDER) { const has = c.medals[id].includes(m), b = el('div', 'medal' + (has ? ' on' : '')); b.append(el('i', null, has ? '★' : '☆'), el('b', null, MEDALS[m].name), el('small', null, m === 'time' ? `Réussir en moins de ${mmss(PAR_TIME[id])}` : MEDALS[m].desc)); grid.appendChild(b); }
      body.appendChild(grid);
      SECONDARY[id].forEach(([label], i) => body.append(el('div', 'side' + (c.secondary[id][i] ? ' on' : ''), (c.secondary[id][i] ? '✓ ' : '○ ') + label)));
    }
    modeMedals();
  }
  function modeMedals() {
    const c = save.challenges; body.append(head('Médailles des modes de jeu'));
    const grid = el('div', 'medals');
    for (const m of MODE_ORDER) for (const [id, name, desc] of MODE_MEDALS[m] || []) { const has = (c.modeMedals[m] || []).includes(id), b = el('div', 'medal' + (has ? ' on' : '')); b.append(el('i', null, has ? '★' : '☆'), el('b', null, name), el('small', null, `${MODES[m].name} : ${desc}`)); grid.appendChild(b); }
    body.appendChild(grid);
  }
  function modeStats() {
    const c = save.challenges; body.append(head('Statistiques par mode'));
    for (const m of MODE_ORDER) { const st = c.modeStats[m]; if (!st) continue; const row = el('div', 'rec'); row.append(el('b', null, MODES[m].name), el('span', null, `${st.runs} partie${st.runs > 1 ? 's' : ''}, ${st.wins} réussite${st.wins > 1 ? 's' : ''}, ${st.saved} sauvés · records : ${Object.entries(st.best).map(([lv, sc]) => `${LEVELS[lv] ? LEVELS[lv].name : lv} ${sc}`).join(', ') || '—'}${st.sector ? ` · secteur ${st.sector + 1}` : ''}${st.timeLeft ? ` · ${st.timeLeft} s d'avance` : ''}`)); body.appendChild(row); }
  }
  function notebook() {
    const c = save.challenges, p = save.profile, g = gradeFor(p.xp);
    const chips = (title, items) => { body.append(head(title)); const box = el('div', 'chips'); for (const [name, on] of items) box.appendChild(el('span', on ? 'on' : '', on ? name : '???')); body.appendChild(box); };
    body.append(el('p', 'tabNote', `${p.totals.saved} personnes et ${p.totals.animals} animaux sauvés · ${p.totals.coins} pièces gagnées · ${save.runs} parties`));
    chips(`Découvertes (${Object.keys(DISCOVERIES).filter(k => c.seen.includes(k)).length} / 20)`, Object.entries(DISCOVERIES).map(([k, n]) => [n, c.seen.includes(k)]));
    chips(`Bateaux (${Object.keys(p.boats).length} / ${BOAT_ORDER.length})`, BOAT_ORDER.map(id => [BOATS[id].name, !!p.boats[id]]));
    chips(`Grades (${g.index + 1} / ${GRADES.length})`, GRADES.map(([n], i) => [n, i <= g.index]));
  }
  function records() {
    const c = save.challenges;
    modeStats();
    body.append(head('Meilleurs scores par bateau'));
    const keys = Object.keys(c.records);
    if (!keys.length) body.append(el('p', 'tabNote', 'Aucune partie enregistrée pour le moment.'));
    for (const k of keys) { const row = el('div', 'rec'); row.append(el('b', null, MODE[k] || k), el('span', null, Object.entries(c.records[k]).sort((a, b) => b[1] - a[1]).map(([boat, sc]) => `${BOATS[boat] ? BOATS[boat].name : boat} ${sc}`).join(' · '))); body.appendChild(row); }
    body.append(head('Dernières parties'));
    for (const h of c.history) { const row = el('div', 'rec'); row.append(el('b', null, `${h.d.slice(5, 10).split('-').reverse().join('/')} ${h.d.slice(11)}`), el('span', null, `${h.gm && h.gm !== 'arcade' ? MODES[h.gm].name + ', ' : ''}${MODE[h.mode] || h.mode} · ${BOATS[h.boat] ? BOATS[h.boat].name : h.boat} · ${h.sunk ? 'coulé' : h.saved + ' sauvés, ' + '★'.repeat(h.stars) + '☆'.repeat(3 - h.stars)} · ${mmss(h.time)} · ${h.score} pts`)); body.appendChild(row); }
  }
  function render() {
    body.textContent = '';
    document.querySelectorAll('#journalTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    ({ missions, medals, notebook, records, ...Object.fromEntries(Object.entries(extra).map(([k, fn]) => [k, () => fn(body)])) })[tab]();
  }
  document.querySelectorAll('#journalTabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  return { render, open(t) { if (t) tab = t; render(); } };
}

// Objectifs secondaires du niveau, affichés dans l'écran de pause.
export function renderSecondary(save, levelId, mode) {
  const box = $('pauseSide'); box.textContent = '';
  if (!SECONDARY[levelId] || mode !== levelId) return;
  box.appendChild(el('div', 'lbl', 'Objectifs secondaires'));
  SECONDARY[levelId].forEach(([label], i) => box.appendChild(el('div', 'side' + (save.challenges.secondary[levelId][i] ? ' on' : ''), (save.challenges.secondary[levelId][i] ? '✓ ' : '○ ') + label)));
}
