// Point d'entrée : lance le jeu et, hors des cadres isolés, enregistre le service
// worker (installation PWA facultative et jeu hors ligne).
import { startGame } from './core/game.js';

try { startGame(); }
catch (err) {
  console.error(err);
  const el = document.getElementById('fatal');
  if (el) { el.hidden = false; el.textContent = 'Impossible de démarrer le jeu : ' + (err && err.message ? err.message : err) + '. WebGL est peut-être indisponible sur cet appareil.'; }
}

if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
