// Menus : accueil, pause, paramètres, fin de partie.
import { fmtTime } from './hud.js';
const $ = id => document.getElementById(id);
const SCREENS = ['menu', 'pause', 'settings', 'end'];

export function createMenus(save, handlers) {
  let back = 'menu';
  const show = name => { for (const s of SCREENS) $(s).hidden = s !== name; };
  const refreshSeg = () => document.querySelectorAll('.seg').forEach(seg => {
    const v = save.settings[seg.dataset.setting];
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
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
    showEnd(r, info) {
      $('eTitle').textContent = r.sunk ? 'Bateau coulé' : r.success ? (r.stars === 3 ? 'Sauvetage parfait' : 'Mission réussie') : 'Objectif non atteint';
      $('eStars').textContent = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
      $('eSaved').textContent = `${r.saved} / ${r.total}`; $('eObj').textContent = `objectif ${r.objective}`;
      $('eTime').textContent = fmtTime(r.time); $('eHull').textContent = r.hull + ' %'; $('eScore').textContent = r.score;
      $('eInfo').textContent = info; show('end');
    },
  };
}
