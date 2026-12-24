// HUD : progression, sauvés / objectif, à bord, remorqués, coque, vitesse, temps, messages.
import { CFG, OBJECTIVE } from '../core/config.js';
import { counts } from '../core/sim.js';
import { progress } from '../missions/mission.js';

const $ = id => document.getElementById(id);
export const fmtTime = t => { const s = Math.floor(t); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export function createHud() {
  let toastT = 0; const last = {};
  const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
  $('nObj').textContent = OBJECTIVE;
  return {
    show(v) { $('hud').hidden = !v; },
    toast(text) { const el = $('toast'); el.textContent = text; el.style.opacity = 1; toastT = 2.6; },
    flashWhite() { const f = $('bolt'); f.style.transition = 'none'; f.style.opacity = 0.75; requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; }); },
    flash() { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); },
    update(sim, dt) {
      const c = counts(sim), b = sim.boat;
      set('nSaved', c.saved); set('nObj', sim.objective > 0 ? sim.objective : '∞'); set('nSeats', c.seats); set('nAb', c.aboard); set('nTow', c.towed); set('nSea', c.water);
      set('time', fmtTime(sim.time)); set('speed', Math.round(Math.abs(b.vf) * CFG.KMH));
      $('nSaved').parentElement.classList.toggle('ok', sim.objective > 0 && c.saved >= sim.objective);
      const p = progress(sim) * 100;
      $('progFill').style.width = p + '%'; $('progBoat').style.left = p + '%';
      const hull = Math.round(b.hull);
      if (last.hull !== hull) { last.hull = hull; const hf = $('hullfill'); hf.style.width = hull + '%'; hf.style.background = hull > 50 ? 'var(--safe)' : hull > 25 ? 'var(--accent)' : 'var(--danger)'; }
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
    },
    setGhost(text, ahead) { const g = $('ghostDelta'); if (last.ghost !== text) { last.ghost = text; g.textContent = text; g.hidden = !text; } g.classList.toggle('ahead', !!ahead); },
    setMode(text, alert) { const g = $('modeInfo'); if (last.mode !== text) { last.mode = text; g.textContent = text; g.hidden = !text; } g.classList.toggle('alert', !!alert); },
    setMidTick(frac) { $('progMid').style.left = frac * 100 + '%'; },
  };
}
