// Garage : choix du bateau avec aperçu 3D, améliorations et apparence.
// L'aperçu est le vrai modèle du jeu ; game.js fait tourner la caméra autour.
import { BOATS, BOAT_ORDER, UPGRADES, UPGRADE_ORDER, NO_UPGRADES, boatStats, statBars, upgradeCost } from '../boat/boats.js';
import { COSMETICS, COSMETIC_SLOTS } from '../boat/cosmetics.js';
import { GRADES, gradeFor } from '../progress/economy.js';
import { buyBoat, selectBoat, buyUpgrade, chooseCosmetic } from '../save/profile.js';

const $ = id => document.getElementById(id);
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function renderWallet(save, coinsId, gradeId, xpId) {
  const p = save.profile, g = gradeFor(p.xp);
  $(coinsId).textContent = fmt(p.coins); $(gradeId).textContent = g.name; $(xpId).style.width = Math.round(g.progress * 100) + '%';
  $(xpId).parentElement.title = g.next ? `${p.xp} / ${g.next} XP — prochain grade : ${g.nextName}` : 'Grade maximal';
}

export function createGarage(save, handlers) {
  let viewing = save.profile.boat, tab = 'boat';
  const p = () => save.profile;
  const done = res => { if (res.ok) handlers.persist(); else handlers.deny(res.reason); render(); };

  function renderBoat() {
    const b = BOATS[viewing], owned = !!p().boats[viewing], stats = boatStats(viewing, p().boats[viewing] || NO_UPGRADES), base = boatStats(viewing);
    $('bName').textContent = b.name; $('bDesc').textContent = b.desc; $('bIndex').textContent = `${BOAT_ORDER.indexOf(viewing) + 1} / ${BOAT_ORDER.length}`;
    const bars = $('bStats'); bars.textContent = '';
    const baseBars = statBars(base);
    statBars(stats).forEach(([label, v], i) => {
      const row = el('div', 'bar'), track = el('div', 'barTrack'), fill = el('div', 'barFill');
      fill.style.width = Math.round(baseBars[i][1] * 100) + '%';
      track.appendChild(fill);
      if (v > baseBars[i][1] + 0.005) { const plus = el('div', 'barPlus'); plus.style.left = Math.round(baseBars[i][1] * 100) + '%'; plus.style.width = Math.round((v - baseBars[i][1]) * 100) + '%'; track.appendChild(plus); }
      row.append(el('span', null, label), track); bars.appendChild(row);
    });
    $('bFacts').textContent = `${stats.seats} places · ${stats.tow} bouées${b.hover ? ' · survole courants et récifs' : ''}`;
    const act = $('bAction'), note = $('bNote'), grade = gradeFor(p().xp).index; note.textContent = '';
    act.disabled = false; act.className = 'go';
    if (owned && p().boat === viewing) { act.textContent = 'Bateau sélectionné'; act.disabled = true; act.className = 'go alt'; }
    else if (owned) { act.textContent = 'Choisir ce bateau'; act.onclick = () => done(selectBoat(save, viewing)); }
    else if (grade < b.grade) { act.textContent = `Grade requis : ${GRADES[b.grade][0]}`; act.disabled = true; act.className = 'go alt'; note.textContent = `Prix : ${fmt(b.price)} pièces`; }
    else { act.textContent = `Acheter — ${fmt(b.price)} pièces`; act.onclick = () => done(buyBoat(save, viewing)); if (p().coins < b.price) { act.disabled = true; note.textContent = `Il vous manque ${fmt(b.price - p().coins)} pièces`; } }
  }
  function renderUpgrades() {
    const box = $('tabUp'); box.textContent = '';
    const up = p().boats[viewing];
    box.appendChild(el('p', 'tabHead', `Améliorations : ${BOATS[viewing].name}`));
    if (!up) { box.appendChild(el('p', 'tabNote', 'Achetez ce bateau pour pouvoir l\'améliorer.')); return; }
    for (const key of UPGRADE_ORDER) {
      const U = UPGRADES[key], lvl = up[key], row = el('div', 'upRow'), info = el('div', 'upInfo');
      const pips = el('div', 'pips'); for (let i = 0; i < U.max; i++) pips.appendChild(el('i', i < lvl ? 'on' : ''));
      info.append(el('b', null, U.name), pips, el('small', null, U.desc));
      const btn = el('button', 'buy');
      if (lvl >= U.max) { btn.textContent = 'Maximum'; btn.disabled = true; }
      else { const cost = upgradeCost(viewing, key, lvl); btn.textContent = `${fmt(cost)} pièces`; btn.disabled = p().coins < cost; btn.onclick = () => done(buyUpgrade(save, viewing, key)); }
      row.append(info, btn); box.appendChild(row);
    }
  }
  function renderLook() {
    const box = $('tabLook'); box.textContent = '';
    for (const slot of COSMETIC_SLOTS) {
      box.appendChild(el('div', 'lbl', COSMETICS[slot].name));
      const grid = el('div', 'swatches');
      for (const id in COSMETICS[slot].items) {
        const it = COSMETICS[slot].items[id], owned = p().owned[slot].includes(id), on = p().cosmetics[slot] === id;
        const b = el('button', 'sw' + (on ? ' on' : ''));
        if (it.color != null) { const dot = el('i'); dot.style.background = '#' + it.color.toString(16).padStart(6, '0'); b.appendChild(dot); }
        b.append(el('span', null, it.name), el('small', null, on ? 'Équipé' : owned ? 'Possédé' : `${fmt(it.price)} pièces`));
        b.disabled = !owned && p().coins < it.price; b.onclick = () => done(chooseCosmetic(save, slot, id));
        grid.appendChild(b);
      }
      box.appendChild(grid);
    }
  }
  function render() {
    renderWallet(save, 'gCoins', 'gGrade', 'gXp');
    document.querySelectorAll('#garTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('tabBoat').hidden = tab !== 'boat'; $('tabUp').hidden = tab !== 'up'; $('tabLook').hidden = tab !== 'look';
    renderBoat(); if (tab === 'up') renderUpgrades(); if (tab === 'look') renderLook();
    handlers.onPreview(viewing);
  }
  const step = d => { viewing = BOAT_ORDER[(BOAT_ORDER.indexOf(viewing) + d + BOAT_ORDER.length) % BOAT_ORDER.length]; render(); };
  $('prevBoat').addEventListener('click', () => step(-1)); $('nextBoat').addEventListener('click', () => step(1));
  document.querySelectorAll('#garTabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  $('garBack').addEventListener('click', () => handlers.onClose());

  return {
    open() { viewing = p().boat; tab = 'boat'; $('garage').hidden = false; render(); },
    close() { $('garage').hidden = true; },
    get viewing() { return viewing; }, step, render,
    panelRect() { return $('garPanel').getBoundingClientRect(); },
  };
}
