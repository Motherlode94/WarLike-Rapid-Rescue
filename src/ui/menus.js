// Menus : accueil, pause, paramètres, fin de partie.
import { fmtTime } from './hud.js';
const $ = id => document.getElementById(id);
const SCREENS = ['menu', 'pause', 'settings', 'end'];

export function createMenus(save, handlers) {
  let back = 'menu';
  const show = name => { for (const s of SCREENS) $(s).hidden = s !== name; };
  const refreshSeg = () => document.querySelectorAll('.seg[data-setting]').forEach(seg => {
    const v = save.settings[seg.dataset.setting];
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  document.querySelectorAll('.seg[data-setting] button').forEach(b => b.addEventListener('click', () => {
    const key = b.parentElement.dataset.setting; save.settings[key] = b.dataset.v; refreshSeg(); handlers.onSetting(key);
  }));
  const vol = $('vol'); vol.value = Math.round(save.settings.volume * 100);
  vol.addEventListener('input', () => { save.settings.volume = vol.value / 100; handlers.onSetting('volume'); });
  const on = (id, fn) => $(id).addEventListener('click', fn);
  document.querySelectorAll('.lvl').forEach(b => b.addEventListener('click', () => handlers.onPlay(b.dataset.level)));
  on('openSettings', () => { back = 'menu'; show('settings'); }); on('pauseSettings', () => { back = 'pause'; show('settings'); });
  on('closeSettings', () => show(back));
  on('resume', () => handlers.onResume()); on('restart', () => handlers.onRestart()); on('quit', () => handlers.onQuit());
  on('again', () => handlers.onRestart()); on('next', () => handlers.onNext()); on('endQuit', () => handlers.onQuit());
  refreshSeg();

  return {
    show, hide() { show(null); },
    // Sélecteur de niveaux : étoiles et record de chaque niveau
    setBest(sv) { document.querySelectorAll('.lvl').forEach(b => { const k = b.dataset.level, st = sv.stars[k] || 0; b.querySelector('.lvlBest').textContent = sv.best[k] ? `${'★'.repeat(st)}${'☆'.repeat(3 - st)}  ${sv.best[k]} pts` : 'Pas encore joué'; }); },
    setStorageWarning(v) { $('storageWarn').hidden = !v; },
    showEnd(r, info, rw, up, save) {
      $('eTitle').textContent = r.sunk ? 'Bateau coulé' : r.success ? (r.stars === 3 ? 'Sauvetage parfait' : 'Mission réussie') : 'Objectif non atteint';
      $('eStars').textContent = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
      $('eSaved').textContent = `${r.saved} / ${r.total}`; $('eObj').textContent = `objectif ${r.objective}`;
      $('eTime').textContent = fmtTime(r.time); $('eHull').textContent = r.hull + ' %'; $('eScore').textContent = r.score;
      $('eInfo').textContent = info;
      const box = $('eRewards'); box.textContent = '';
      for (const l of rw.lines) { const row = document.createElement('div'); const a = document.createElement('span'), b = document.createElement('b'); a.textContent = l.label; b.textContent = '+' + l.coins; row.append(a, b); box.appendChild(row); }
      const tot = document.createElement('div'); tot.className = 'tot'; const ta = document.createElement('span'), tb = document.createElement('b'); ta.textContent = `Pièces de secours (total : ${save.profile.coins})`; tb.textContent = '+' + rw.coins; tot.append(ta, tb); box.appendChild(tot);
      const xp = document.createElement('div'); xp.className = 'xp'; xp.textContent = up.gradeUp ? `+${rw.xp} XP — nouveau grade : ${up.gradeUp} !` : `+${rw.xp} XP`; box.appendChild(xp);
      show('end');
    },
  };
}
