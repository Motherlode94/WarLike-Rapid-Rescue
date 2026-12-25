// Carte de résultat exportable en image (v0.12) et écran de comparaison de deux replays.
// La carte dit ce qu'elle est : un résultat local, que seul un rejeu peut confirmer — jamais un score « vérifié » par un serveur.
import { compareReplays } from '../replay/compare.js';
import { courseLabel } from './replayUI.js';

const W = 1200, H = 630, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };

export function drawResultCard(canvas, d) {
  canvas.width = W; canvas.height = H; const x = canvas.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f3a5c'); g.addColorStop(1, '#0a1c28'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(95,179,201,.12)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(W / 2, H + 40 - i * 46, 900 - i * 120, 60, 0, Math.PI, 2 * Math.PI); x.fill(); }
  x.fillStyle = '#ff7a1a'; x.fillRect(0, 0, W, 10);
  x.textBaseline = 'alphabetic'; x.fillStyle = '#9fc4d6'; x.font = `600 26px ${FONT}`; x.fillText('WARLIKE — RAPID RESCUE', 60, 76);
  x.fillStyle = '#ffffff'; x.font = `800 58px ${FONT}`; x.fillText(fit(x, d.title, W - 120), 60, 150);
  x.fillStyle = '#cfe2ec'; x.font = `500 30px ${FONT}`; x.fillText(fit(x, d.label, W - 120), 60, 198);
  x.fillStyle = '#ffffff'; x.font = `800 150px ${FONT}`; x.fillText(String(d.score), 60, 380); const sw = x.measureText(String(d.score)).width;
  x.fillStyle = '#9fc4d6'; x.font = `600 30px ${FONT}`; x.fillText('points', 72 + sw, 380);
  x.font = `700 72px ${FONT}`; for (let i = 0; i < 3; i++) { x.fillStyle = i < d.stars ? '#f5b301' : 'rgba(255,255,255,.22)'; x.fillText('★', 60 + i * 78, 470); }
  const cells = [['Sauvés', d.total > 0 ? `${d.saved} / ${d.total}` : String(d.saved)], ['Temps', mmss(d.time)], ['Coque', `${Math.max(0, Math.round(d.hull))} %`], ['Bateau', d.boat]];
  cells.forEach(([k, v], i) => { const cx = 700, cy = 300 + i * 62; x.fillStyle = '#9fc4d6'; x.font = `500 26px ${FONT}`; x.fillText(k, cx, cy); x.fillStyle = '#ffffff'; x.font = `700 34px ${FONT}`; x.fillText(fit(x, v, 300), cx + 150, cy); });
  x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, H - 96, W, 96);
  x.fillStyle = '#ffffff'; x.font = `700 30px ${FONT}`; x.fillText(`Code du parcours : ${d.code}`, 60, H - 50);
  x.fillStyle = '#9fc4d6'; x.font = `500 20px ${FONT}`; x.fillText(`Résultat local, à confirmer par le replay — version ${d.version} — ${d.date}`, 60, H - 20);
  x.textAlign = 'right'; x.fillStyle = '#cfe2ec'; x.font = `500 22px ${FONT}`; x.fillText('warlike-rapid-rescue.pages.dev', W - 60, H - 50); x.textAlign = 'left';
  return canvas;
}
function fit(x, text, max) { let t = String(text); while (t.length > 4 && x.measureText(t).width > max) t = t.slice(0, -2); return t === String(text) ? t : t.trimEnd() + '…'; }
const toBlob = canvas => new Promise(res => canvas.toBlob(res, 'image/png'));

// Partage par la feuille de partage du système si elle accepte les fichiers, sinon téléchargement.
export async function exportCanvas(canvas, name, text) {
  const blob = await toBlob(canvas); if (!blob) return 'échec';
  try { const file = new File([blob], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return 'partagé'; } } catch (e) { if (e && e.name === 'AbortError') return 'annulé'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return 'téléchargé';
}
export const exportResultCard = d => exportCanvas(drawResultCard(document.createElement('canvas'), d), `rapid-rescue-${d.code}.png`, `${d.score} points sur ${d.label} — code ${d.code}`);

// ---------- Comparaison ----------
export function drawGapChart(canvas, cmp) {
  const w = canvas.width = 900, h = canvas.height = 300, x = canvas.getContext('2d'), pts = cmp.gaps.filter(g => g.gap !== null), m = { l: 60, r: 20, t: 20, b: 40 };
  x.fillStyle = '#0d1b24'; x.fillRect(0, 0, w, h); if (!pts.length) return canvas;
  const max = Math.max(1, ...pts.map(p => Math.abs(p.gap))), X = z => m.l + (z / cmp.length) * (w - m.l - m.r), Y = g => m.t + (1 - (g + max) / (2 * max)) * (h - m.t - m.b);
  x.strokeStyle = '#3a4a55'; x.lineWidth = 1; x.beginPath(); x.moveTo(m.l, Y(0)); x.lineTo(w - m.r, Y(0)); x.stroke();
  x.fillStyle = '#9fb0bb'; x.font = `13px ${FONT}`; x.fillText(`+${max.toFixed(1)} s`, 8, Y(max) + 12); x.fillText('0', 40, Y(0) + 4); x.fillText(`−${max.toFixed(1)} s`, 8, Y(-max)); x.fillText('départ', m.l, h - 12); x.textAlign = 'right'; x.fillText('arrivée', w - m.r, h - 12); x.textAlign = 'left';
  x.fillText('au-dessus : A en retard sur B', m.l + 90, h - 12);
  x.strokeStyle = '#ff7a1a'; x.lineWidth = 3; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(X(p.z), Y(p.gap)) : x.moveTo(X(p.z), Y(p.gap)))); x.stroke();
  return canvas;
}
export function openCompare(ra, rb) {
  const cmp = compareReplays(ra, rb); let panel = document.getElementById('compare'); if (panel) panel.remove();
  panel = el('div', 'position:fixed;inset:0;z-index:58;background:rgba(8,16,22,.97);color:#eef3f6;overflow:auto;padding:16px;font:14px/1.4 system-ui,sans-serif'); panel.id = 'compare';
  const box = el('div', 'max-width:760px;margin:0 auto'), close = el('button', 'float:right;padding:9px 14px;border-radius:9px;border:1px solid #3a4a55;background:transparent;color:inherit;font:inherit', 'Fermer'); close.id = 'closeCompare'; close.onclick = () => panel.remove();
  box.append(close, el('h2', 'margin:0 0 8px', 'Comparaison de deux replays'));
  if (!cmp.ok) box.append(el('p', 'color:#ff9d8a', cmp.reason));
  else {
    box.append(el('p', 'margin:0 0 10px;color:#9fb0bb', cmp.sameCourse ? `Même parcours : ${courseLabel(cmp.course)}.` : 'Parcours différents : les résultats sont mis côte à côte, sans écart au fil du parcours.'));
    const t = el('table', 'width:100%;border-collapse:collapse;margin-bottom:10px'), row = (k, a, b, hi) => { const tr = el('tr'); [k, a, b].forEach((v, i) => { const td = el(i ? 'td' : 'th', `text-align:${i ? 'right' : 'left'};padding:6px 8px;border-bottom:1px solid #1e2b34;${i && hi === i ? 'color:#3ddc84;font-weight:700' : ''}`, String(v)); tr.append(td); }); t.append(tr); };
    const A = cmp.a, B = cmp.b, better = (a, b, low) => (a === b ? 0 : (low ? a < b : a > b) ? 1 : 2);
    row('', 'A', 'B'); row('Score', A.score, B.score, better(A.score, B.score)); row('Étoiles', '★'.repeat(A.stars) || '—', '★'.repeat(B.stars) || '—', better(A.stars, B.stars)); row('Personnes sauvées', A.saved, B.saved, better(A.saved, B.saved));
    row('Durée', mmss(A.time), mmss(B.time), better(A.time, B.time, true)); row('Coque finale', A.hull + ' %', B.hull + ' %', better(A.hull, B.hull)); row('Collisions', A.collisions, B.collisions, better(A.collisions, B.collisions, true)); row('Personnes perdues', A.lost, B.lost, better(A.lost, B.lost, true));
    row('Rejeu', A.verified ? 'confirmé' : 'non confirmé', B.verified ? 'confirmé' : 'non confirmé'); box.append(t);
    box.append(el('p', 'margin:0 0 10px;font-weight:700', cmp.winner === null ? 'Pas de verdict : au moins un des deux replays n\'est pas confirmé par son rejeu.' : cmp.winner === 'égalité' ? 'Égalité au score.' : `Meilleur score : replay ${cmp.winner}.`));
    if (cmp.sameCourse && cmp.gaps.some(g => g.gap !== null)) {
      const cv = drawGapChart(el('canvas', 'width:100%;border-radius:10px'), cmp); cv.id = 'gapChart'; box.append(cv);
      const f = cmp.finalGap, bg = cmp.biggestGap; box.append(el('p', 'color:#9fb0bb', `Écart au dernier point commun : ${f === 0 ? 'aucun' : `A ${f > 0 ? 'en retard' : 'en avance'} de ${Math.abs(f).toFixed(1)} s`}. Plus grand écart : ${Math.abs(bg.gap).toFixed(1)} s à ${bg.z} unités du départ.`));
    }
  }
  panel.append(box); document.body.appendChild(panel); return cmp;
}
