// Stockage local des replays (dernier, meilleurs, importé) et de la partie en cours
// (pour la reprendre après une interruption du navigateur). Tout est protégé : sans
// stockage disponible, le jeu fonctionne sans replays persistants.
import { courseKey, validateReplay } from './record.js';
const KEY = 'wrr_replays', RUN = 'wrr_run', MAX_BEST = 10;

export function loadReplays() {
  const st = { best: {}, last: null, imported: null };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      for (const k in raw.best || {}) if (validateReplay(raw.best[k]).ok) st.best[k] = raw.best[k];      // les replays d'anciennes règles sont écartés
      if (validateReplay(raw.last).ok) st.last = raw.last;
      if (validateReplay(raw.imported).ok) st.imported = raw.imported;
    }
  } catch (_) {}
  return st;
}
export function storeReplays(st) {
  const keys = Object.keys(st.best).sort((a, b) => (st.best[b].date > st.best[a].date ? 1 : -1));
  for (const k of keys.slice(MAX_BEST)) delete st.best[k];
  for (let tries = 0; tries < 6; tries++) {
    try { localStorage.setItem(KEY, JSON.stringify(st)); return true; }
    catch (_) { const ks = Object.keys(st.best); if (!ks.length) return false; delete st.best[ks[ks.length - 1]]; }       // quota : on allège
  }
  return false;
}
// Enregistre un replay terminé ; renvoie true s'il devient le meilleur de son parcours.
export function addReplay(st, replay) {
  st.last = replay;
  const k = courseKey(replay.course), cur = st.best[k], better = !replay.result.sunk && (!cur || replay.result.score > cur.result.score);
  if (better) st.best[k] = replay;
  return better;
}
export function loadRun() { try { const r = JSON.parse(localStorage.getItem(RUN) || 'null'); return r && validateReplay(r).ok ? r : null; } catch (_) { return null; } }
export function storeRun(r) { try { localStorage.setItem(RUN, JSON.stringify(r)); } catch (_) {} }
export function clearRun() { try { localStorage.removeItem(RUN); } catch (_) {} }
