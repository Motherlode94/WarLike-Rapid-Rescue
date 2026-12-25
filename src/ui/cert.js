// Assistant de certification sur appareil réel (adresse ?cert, ou bouton dans les paramètres).
// Il ne certifie rien tout seul : il guide une personne à travers les essais physiques, relève ce que
// l'appareil permet de constater automatiquement, et exporte un rapport daté à archiver.
import { downloadText } from './replayUI.js';
import { VERSION } from '../core/config.js';

const STEPS = [
  ['levels', 'Jouer une partie complète sur les six niveaux', 'Profil graphique automatique. Notez tout ralentissement ou à-coup.'],
  ['modes', 'Jouer au moins une partie de chaque mode', 'Dont l\'Intervention d\'urgence sur le Port industriel, jamais réussie par le pilote automatique.'],
  ['touch', 'Essayer les trois commandes tactiles', 'Joystick, boutons, glissement — dans les paramètres.', 'touch'],
  ['rotate', 'Jouer en portrait puis en paysage', 'Tourner l\'appareil en pleine partie.', 'rotate'],
  ['interrupt', 'Interrompre une partie puis y revenir', 'Verrouiller l\'écran dix secondes, changer d\'application, puis recharger la page : pause et reprise doivent être proposées.', 'interrupt'],
  ['pwa', 'Installer le jeu et le lancer depuis l\'écran d\'accueil', 'Menu du navigateur, « Ajouter à l\'écran d\'accueil ».', 'standalone'],
  ['offline', 'Couper le réseau et relancer le jeu', 'Mode avion, puis ouvrir le jeu installé.', 'offline'],
  ['pad', 'Brancher une manette', 'Stick gauche, gâchettes, Start.', 'pad'],
  ['replay', 'Exporter un replay ici, l\'importer sur un autre navigateur', 'Il doit s\'afficher « vérifié ».'],
  ['perf', 'Lancer « Banc simulation » puis « Banc rendu »', 'Panneau de mesures (?fps). Les relevés sont joints au rapport.'],
  ['glide', 'Reproduire un glissement ou un à-coup du bateau', 'Notez le niveau, le bateau et l\'endroit ; le journal de la partie est joint au rapport.'],
];
const KEY = 'wrr_cert';
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };

export function createCert({ stage, perf, runHeader }) {
  let state = {}; try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { state = {}; }
  const seen = state.seen = state.seen || {}, res = state.results = state.results || {}, notes = state.notes = state.notes || {};
  let panel = null;                                      // créé plus bas ; les constats peuvent arriver avant (lancement hors ligne ou installé)
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* stockage indisponible */ } };
  // Constats automatiques : ils indiquent qu'un événement a eu lieu, pas que l'essai est réussi.
  const mark = k => { if (!seen[k]) { seen[k] = new Date().toISOString(); persist(); if (panel && !panel.hidden) render(); } };
  addEventListener('touchstart', () => mark('touch'), { passive: true });
  addEventListener('gamepadconnected', () => mark('pad'));
  addEventListener('orientationchange', () => mark('rotate')); let portrait = innerHeight > innerWidth; addEventListener('resize', () => { const p = innerHeight > innerWidth; if (p !== portrait) { portrait = p; mark('rotate'); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mark('interrupt'); });
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) mark('standalone');
  if (navigator.onLine === false) mark('offline');

  const device = () => {
    let gpu = 'inconnu'; try { const gl = stage.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (_) { /* contexte indisponible */ }
    return { userAgent: navigator.userAgent, screen: `${screen.width}×${screen.height}`, window: `${innerWidth}×${innerHeight}`, pixelRatio: devicePixelRatio, touchPoints: navigator.maxTouchPoints || 0, gpu,
             standalone: !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone), online: navigator.onLine, serviceWorker: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
             memoryGb: navigator.deviceMemory || null, cores: navigator.hardwareConcurrency || null, quality: stage.qualityName };
  };
  const report = () => ({ kind: 'rapport de certification sur appareil', game: VERSION, date: new Date().toISOString(), device: device(),
    steps: STEPS.map(([id, label, , auto]) => ({ id, label, result: res[id] || 'non testé', note: notes[id] || '', observed: auto ? seen[auto] || null : undefined })),
    complete: STEPS.every(([id]) => res[id] === 'réussi'), measures: perf.report(runHeader()) });

  panel = el('div', 'position:fixed;inset:0;z-index:60;background:rgba(8,16,22,.96);color:#eef3f6;overflow:auto;padding:16px;font:14px/1.4 system-ui,sans-serif'); panel.id = 'cert'; panel.hidden = true; document.body.appendChild(panel);
  const btn = (text, fn, on) => { const b = el('button', `margin:4px 6px 0 0;padding:9px 12px;border-radius:9px;border:1px solid ${on ? '#3ddc84' : '#3a4a55'};background:${on ? 'rgba(61,220,132,.2)' : 'transparent'};color:inherit;font:inherit`, text); b.onclick = fn; return b; };
  function render() {
    panel.textContent = ''; const box = el('div', 'max-width:720px;margin:0 auto');
    box.append(el('h2', 'margin:0 0 4px', 'Certification sur cet appareil'), el('p', 'margin:0 0 10px;color:#9fb0bb', `Version ${VERSION}. Faites chaque essai, notez le résultat, puis exportez le rapport. Les mentions « constaté » sont relevées par l'appareil ; elles ne valent pas réussite.`));
    const d = device(); box.append(el('p', 'margin:0 0 12px;font-size:12px;color:#9fb0bb', `${d.screen}, densité ${d.pixelRatio}, ${d.touchPoints} point${d.touchPoints > 1 ? 's' : ''} tactile${d.touchPoints > 1 ? 's' : ''}, ${d.gpu}. ${d.standalone ? 'Lancé comme application installée' : 'Lancé dans le navigateur'}, ${d.online ? 'en ligne' : 'hors ligne'}.`));
    for (const [id, label, help, auto] of STEPS) {
      const row = el('div', 'border:1px solid #2a3943;border-radius:12px;padding:10px 12px;margin-bottom:8px'); row.dataset.step = id;
      row.append(el('b', null, label), el('div', 'color:#9fb0bb;font-size:13px', help + (auto ? (seen[auto] ? ' — constaté sur cet appareil.' : ' — pas encore constaté.') : '')));
      for (const r of ['réussi', 'échec', 'non testé']) row.append(btn(r[0].toUpperCase() + r.slice(1), () => { res[id] = r; persist(); render(); }, (res[id] || 'non testé') === r));
      const note = el('input', 'display:block;width:100%;margin-top:6px;padding:8px;border-radius:8px;border:1px solid #3a4a55;background:#0d1b24;color:inherit;font:inherit'); note.placeholder = 'Remarque (facultatif)'; note.value = notes[id] || ''; note.onchange = () => { notes[id] = note.value.slice(0, 300); persist(); };
      row.append(note); box.append(row);
    }
    const done = STEPS.filter(([id]) => res[id] === 'réussi').length;
    box.append(el('p', 'margin:10px 0', `${done} essai${done > 1 ? 's' : ''} réussi${done > 1 ? 's' : ''} sur ${STEPS.length}. L'appareil n'est certifié qu'avec tous les essais réussis et le rapport archivé.`));
    const ex = btn('Exporter le rapport', () => downloadText(`rapid-rescue-certification-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(report(), null, 1))); ex.id = 'certExport';
    const close = btn('Fermer', () => { panel.hidden = true; }); close.id = 'certClose';
    box.append(ex, btn('Tout effacer', () => { for (const k of Object.keys(res)) delete res[k]; for (const k of Object.keys(notes)) delete notes[k]; persist(); render(); }), close); panel.append(box);
  }
  return { open() { render(); panel.hidden = false; }, report, get open_() { return !panel.hidden; } };
}
