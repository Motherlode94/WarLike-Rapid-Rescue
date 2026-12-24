// Sauvegarde locale : paramètres et meilleurs scores. Le stockage peut être absent
// ou refusé (navigation privée, cadre isolé) : tout est protégé et le jeu fonctionne sans.
const KEY = 'wrr_save_v2';
const DEFAULTS = { settings: { quality: 'auto', controls: 'joystick', camera: 'normal', volume: 0.7 }, best: { canyon: 0, city: 0, storm: 0, random: 0 }, stars: { canyon: 0, city: 0, storm: 0, random: 0 }, runs: 0 };

export function loadSave() {
  const s = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) {
      Object.assign(s.settings, raw.settings); Object.assign(s.best, raw.best); Object.assign(s.stars, raw.stars); s.runs = raw.runs | 0;
      if (s.best.classic) { s.best.canyon = Math.max(s.best.canyon, s.best.classic); delete s.best.classic; }   // sauvegardes de la v0.2
    }
    else { const old = +localStorage.getItem('wrr_best') || 0; if (old) s.best.canyon = old; }   // reprise du record de la v0.1
  } catch (_) {}
  return s;
}
export function storeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (_) { return false; } }
