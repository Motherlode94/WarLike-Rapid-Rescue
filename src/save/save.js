// Sauvegarde locale (paramètres, records, progression). Le stockage peut être absent ou
// refusé (navigation privée, cadre isolé) : tout est protégé et le jeu fonctionne sans.
import { migrate } from './profile.js';
const KEY = 'wrr_save_v2';      // clé conservée depuis la v0.2 : les anciennes sauvegardes sont migrées

export function loadSave() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) { const old = +localStorage.getItem('wrr_best') || 0; if (old) raw = { best: { canyon: old } }; }   // record de la v0.1
  } catch (_) {}
  return migrate(raw);
}
export function storeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (_) { return false; } }
