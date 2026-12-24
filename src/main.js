// Point d'entrée : lance le jeu et, hors des cadres isolés, enregistre le service
// worker (installation PWA facultative et jeu hors ligne).
import { startGame } from './core/game.js';
import { webglSupport } from './rendering/stage.js';

try { startGame(); }
catch (err) {
  console.error(err);
  const el = document.getElementById('fatal');
  if (el) {
    const s = webglSupport(), framed = window.top !== window;
    el.hidden = false;
    el.textContent = `Impossible de démarrer le jeu : ${err && err.message ? err.message : err}. ` +
      (s.webgl2 || s.webgl1
        ? 'Le navigateur accepte pourtant WebGL : rechargez la page.'
        : `Ce navigateur refuse tout contexte WebGL ici (WebGL 2 : non, WebGL 1 : non). ${framed ? "L'aperçu intégré peut bloquer l'accélération graphique : ouvrez le jeu dans un onglet du navigateur. " : ''}Sinon, vérifiez que l'accélération matérielle est activée, puis redémarrez le navigateur.`);
    const b = document.createElement('button'); b.textContent = 'Recharger'; b.style.cssText = 'margin-left:10px;border:0;border-radius:8px;padding:4px 10px;background:#fff;color:#000;font-weight:700';
    b.onclick = () => location.reload(); el.appendChild(b);
  }
}

const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
if ('serviceWorker' in navigator && (location.protocol === 'https:' || local) && window.top === window) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
