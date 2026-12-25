// Écran de la campagne : chapitres, missions, étoiles, objectifs. Construit à la volée, comme l'assistant de certification.
import { CAMPAIGN, MAX_STARS, STAR_COINS, CHAPTER_COINS, totalStars, chapterOpen, missionLabel, defaultCampaign } from '../missions/campaign.js';
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };

export function createCampaignUI({ save, play }) {
  const camp = () => (save().campaign = save().campaign || defaultCampaign());
  const card = el('button'); card.className = 'lvl wide'; card.id = 'openCampaign';
  const num = el('span', 'background:#f5b301;color:#1b1300', '★'); num.className = 'lvlNum'; const title = el('b', null, 'Campagne'), sub = el('small'), best = el('span'); best.className = 'lvlBest'; card.append(num, title, sub, best);
  const levels = document.getElementById('levels'); levels.insertBefore(card, levels.firstChild);
  const panel = el('div', 'position:fixed;inset:0;z-index:55;background:#081016;color:#eef3f6;overflow:auto;padding:16px;font:14px/1.4 system-ui,sans-serif'); panel.id = 'campaign'; panel.hidden = true; document.body.appendChild(panel);
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  function refresh() { const c = camp(), n = totalStars(c), next = CAMPAIGN.find(ch => !chapterOpen(c, ch)); sub.textContent = `${CAMPAIGN.length} chapitres, ${CAMPAIGN.length * 3} missions à travers tous les niveaux et modes`; best.textContent = `${n} / ${MAX_STARS} étoiles` + (next ? ` — prochain chapitre à ${next.need}` : ''); }
  function render() {
    const c = camp(), n = totalStars(c); panel.textContent = ''; const box = el('div', 'max-width:760px;margin:0 auto'); box.id = 'campBox';
    const head = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px'); const close = el('button', 'padding:9px 14px;border-radius:9px;border:1px solid #3a4a55;background:transparent;color:inherit;font:inherit', 'Retour'); close.id = 'closeCampaign'; close.onclick = () => { panel.hidden = true; refresh(); };
    head.append(el('h2', 'margin:0', 'Campagne'), close); const top = el('div'); top.className = 'campHead'; box.append(top); top.append(head, el('p', 'margin:0 0 12px;color:#9fb0bb', `${n} étoile${n > 1 ? 's' : ''} sur ${MAX_STARS}. Chaque étoile rapporte ${STAR_COINS} pièces une seule fois, chaque chapitre terminé ${CHAPTER_COINS}. Rien n'est limité dans le temps.`));
    for (const ch of CAMPAIGN) {
      const open = chapterOpen(c, ch), sec = el('div', `border:1px solid #2a3943;border-radius:14px;padding:10px 12px;margin-bottom:10px;${open ? '' : 'opacity:.55'}`); sec.dataset.chapter = ch.id; sec.dataset.open = open ? '1' : '0';
      sec.append(el('div', 'font-weight:700;font-size:16px;margin-bottom:4px', `${ch.title}${c.chapters.includes(ch.id) ? ' — terminé' : ''}${open ? '' : ` — ${ch.need} étoiles requises (il en manque ${ch.need - n})`}`));
      for (const m of ch.missions) {
        const got = c.stars[m.id] || 0, row = el('div', 'display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;padding:8px 0;border-top:1px solid #1e2b34'); row.dataset.mission = m.id;
        const left = el('div'); left.append(el('b', null, m.title), el('span', 'color:#f5b301;margin-left:8px;letter-spacing:2px', stars(got)), el('div', 'color:#9fb0bb;font-size:13px', `${missionLabel(m)} — ${m.brief}`),
          el('div', 'color:#9fb0bb;font-size:12px', m.goals.map(([label], i) => `${got > i ? '✓' : '○'} ${label}`).join('  ·  ')));
        const go = el('button', `padding:10px 16px;border-radius:999px;border:0;font:inherit;font-weight:700;background:${open ? '#ff7a1a' : '#2a3943'};color:${open ? '#1b0d00' : '#9fb0bb'}`, got ? 'Rejouer' : 'Jouer'); go.disabled = !open;
        go.onclick = () => { panel.hidden = true; play({ ...m.course, rules: { ...m.course.rules } }); };
        row.append(left, go); sec.append(row);
      }
      box.append(sec);
    }
    panel.append(box);
  }
  card.addEventListener('click', () => { render(); panel.hidden = false; });
  refresh();
  return { refresh, open() { render(); panel.hidden = false; }, close() { panel.hidden = true; } };
}
