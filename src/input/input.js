// Entrées : clavier, tactile (joystick virtuel, boutons, glissement simplifié) et manette.
// read() renvoie toujours { thr: -1..1, steer: -1..1 } (steer > 0 = gauche).
import { clamp } from '../core/config.js';

const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
export const isTouch = () => (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window;

export function createInput(onPause) {
  const keys = { up: false, down: false, left: false, right: false };
  const btn = { up: false, down: false, left: false, right: false };
  const touch = { steer: 0, active: false };
  let mode = 'joystick', padPrev = false;
  const pad = document.getElementById('pad'), joyZone = document.getElementById('joyZone'), base = document.getElementById('joyBase'),
        knob = document.getElementById('joyKnob'), swipe = document.getElementById('swipeZone');

  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onPause(); return; }
    const k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) { keys[k] = false; e.preventDefault(); } });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  pad.querySelectorAll('button[data-k]').forEach(b => {
    const k = b.dataset.k, set = v => e => { e.preventDefault(); btn[k] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', set(true));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  // Joystick virtuel : il apparaît là où le pouce se pose.
  const drag = (zone, onStart, onMove, onEnd) => {
    let id = null, sx = 0, sy = 0;
    zone.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; try { zone.setPointerCapture(id); } catch (_) {} onStart(sx, sy); e.preventDefault(); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === id) onMove(e.clientX - sx, e.clientY - sy); });
    const end = e => { if (e.pointerId === id) { id = null; onEnd(); } };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  };
  drag(joyZone,
    (x, y) => { base.style.display = 'block'; base.style.left = x + 'px'; base.style.top = y + 'px'; knob.style.transform = 'translate(-50%,-50%)'; touch.active = true; },
    dx => { const v = clamp(dx / 52, -1, 1); knob.style.transform = `translate(calc(-50% + ${v * 44}px),-50%)`; touch.steer = -v; },
    () => { base.style.display = 'none'; touch.steer = 0; touch.active = false; });
  drag(swipe, () => { touch.active = true; }, dx => { touch.steer = -clamp(dx / 70, -1, 1); }, () => { touch.steer = 0; touch.active = false; });

  return {
    setMode(m) { mode = m; pad.className = 'm-' + m; touch.steer = 0; },
    show(v) { pad.style.display = v && isTouch() ? 'block' : 'none'; if (!v) { for (const k in btn) btn[k] = false; touch.steer = 0; pad.querySelectorAll('.on').forEach(b => b.classList.remove('on')); base.style.display = 'none'; } },
    read() {
      let thr = (keys.up || btn.up ? 1 : 0) - (keys.down || btn.down ? 1 : 0);
      let steer = (keys.left || btn.left ? 1 : 0) - (keys.right || btn.right ? 1 : 0) + touch.steer;
      if (mode === 'swipe' && isTouch() && thr === 0) thr = 1;          // pilotage simplifié : gaz automatiques
      // Manette (API Gamepad) : stick gauche, gâchettes, Start pour la pause
      const gps = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const gp of gps) {
        if (!gp || !gp.connected) continue;
        const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.15) steer -= ax;
        const gas = Math.max(gp.buttons[7]?.value || 0, gp.buttons[0]?.pressed ? 1 : 0), brake = Math.max(gp.buttons[6]?.value || 0, gp.buttons[1]?.pressed ? 1 : 0);
        if (gas > 0.05 || brake > 0.05) thr = gas - brake;
        const st = !!gp.buttons[9]?.pressed; if (st && !padPrev) onPause(); padPrev = st;
        break;
      }
      return { thr: clamp(thr, -1, 1), steer: clamp(steer, -1, 1) };
    },
  };
}
