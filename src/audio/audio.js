// Audio (Web Audio API) : moteur, bruit d'eau proportionnel à la vitesse, effets.
export function createAudio() {
  let ctx = null, master = null, eng1 = null, eng2 = null, engGain = null, waterGain = null, volume = 0.7;
  const tone = (f, d, type = 'sine', vol = 0.14, when = 0, slide = 0) => {
    if (!ctx || volume <= 0) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
      o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
    } catch (_) {}
  };
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const burst = (d, vol, freq) => {
    if (!ctx || volume <= 0) return;
    try {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      s.buffer = api._noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d);
    } catch (_) {}
  };
  const api = {
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
        api._noise = noiseBuf();
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
        engGain = ctx.createGain(); engGain.gain.value = 0; lp.connect(engGain); engGain.connect(master);
        eng1 = ctx.createOscillator(); eng1.type = 'sawtooth'; eng2 = ctx.createOscillator(); eng2.type = 'square';
        eng1.connect(lp); eng2.connect(lp); eng1.start(); eng2.start();
        const ws = ctx.createBufferSource(); ws.buffer = api._noise; ws.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
        waterGain = ctx.createGain(); waterGain.gain.value = 0; ws.connect(bp); bp.connect(waterGain); waterGain.connect(master); ws.start();
      } catch (_) { ctx = null; }
    },
    setVolume(v) { volume = v; if (master) master.gain.value = v; },
    engine(speed, thr, active) {
      if (!ctx) return;
      const sp = Math.min(1, Math.abs(speed) / 24), t = ctx.currentTime;
      engGain.gain.setTargetAtTime(active ? 0.025 + sp * 0.03 + Math.abs(thr) * 0.02 : 0, t, 0.08);
      eng1.frequency.setTargetAtTime(48 + sp * 95 + Math.abs(thr) * 14, t, 0.08); eng2.frequency.setTargetAtTime(24 + sp * 47.5, t, 0.08);
      waterGain.gain.setTargetAtTime(active ? 0.012 + sp * 0.07 : 0, t, 0.15);
    },
    sfx(name) {
      if (name === 'pickup') { tone(660, 0.12); tone(880, 0.16, 'sine', 0.14, 0.09); }
      else if (name === 'hit') { burst(0.3, 0.5, 300); tone(90, 0.25, 'square', 0.16, 0, -40); }
      else if (name === 'bump') burst(0.12, 0.2, 500);
      else if (name === 'lost') tone(420, 0.35, 'triangle', 0.16, 0, -220);
      else if (name === 'unload') { tone(523, 0.14); tone(659, 0.14, 'sine', 0.14, 0.12); tone(784, 0.28, 'sine', 0.14, 0.24); }
      else if (name === 'repair') { tone(392, 0.1, 'triangle'); tone(587, 0.2, 'triangle', 0.14, 0.1); }
      else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', 0.14, i * 0.13));
      else if (name === 'sunk') tone(220, 0.9, 'sawtooth', 0.14, 0, -160);
      else if (name === 'splash') burst(0.25, 0.25, 1400);
      else if (name === 'turbo') { burst(0.5, 0.3, 700); tone(220, 0.5, 'sawtooth', 0.12, 0, 440); }
      else if (name === 'zap') { tone(1200, 0.18, 'square', 0.1, 0, -900); burst(0.15, 0.3, 3000); }
      else if (name === 'thunder') { burst(1.1, 0.6, 140); burst(0.2, 0.4, 2500); }
      else if (name === 'jump') tone(300, 0.35, 'triangle', 0.14, 0, 500);
      else if (name === 'sos') [0, 0.22, 0.44].forEach(w => tone(980, 0.12, 'square', 0.09, w));
    },
  };
  return api;
}
