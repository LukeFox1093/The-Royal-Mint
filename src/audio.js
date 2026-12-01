// ===== Synthesised audio (no external files) =====
(function () {
  const A = RMS.audio = { vol: 0.8, music: 0.4 };
  let ctx = null, master, sfx, mus, furnaceNode = null, furnaceGain = null, musicTimer = null;
  A.init = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.connect(master); mus = ctx.createGain(); mus.connect(master);
    A.setVol(A.vol, A.music); A.startMusic();
  };
  A.setVol = (v, m) => { A.vol = v; A.music = m; if (!ctx) return; sfx.gain.value = v; mus.gain.value = m * 0.35; };
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let nb = null;
  const noise = (dur, f, q, g, type = 'bandpass', t0 = 0) => {
    if (!ctx) return; nb = nb || noiseBuf(); const s = ctx.createBufferSource(); s.buffer = nb; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = ctx.createGain(); const t = ctx.currentTime + t0; gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(gn); gn.connect(sfx); s.start(t); s.stop(t + dur + 0.05);
  };
  const tone = (f, dur, g, type = 'sine', t0 = 0, dest) => {
    if (!ctx) return; const o = ctx.createOscillator(), gn = ctx.createGain(), t = ctx.currentTime + t0; o.type = type; o.frequency.value = f;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(dest || sfx); o.start(t); o.stop(t + dur + 0.05);
  };
  A.play = (name, k = 1) => {
    if (!ctx) return;
    switch (name) {
      case 'strike': noise(0.08, 2500, 1, 0.9 * k); [880, 1320, 2210, 3170].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), 0.6 - i * 0.1, 0.18 * k / (i + 1), 'sine')); tone(140, 0.15, 0.4 * k, 'triangle'); break;
      case 'pickup': noise(0.05, 900, 2, 0.25); tone(320, 0.06, 0.05, 'triangle'); break;
      case 'place': noise(0.07, 400, 1.5, 0.35); tone(180, 0.08, 0.08, 'triangle'); break;
      case 'metal': tone(1800, 0.25, 0.08); tone(2700, 0.2, 0.05); noise(0.04, 3000, 2, 0.2); break;
      case 'coin': [2600, 3400, 4100].forEach((f, i) => tone(f, 0.35, 0.06, 'sine', i * 0.05)); break;
      case 'pour': noise(1.6, 700, 0.6, 0.35, 'lowpass'); noise(1.2, 3000, 3, 0.08); break;
      case 'sizzle': noise(0.8, 5000, 1, 0.15, 'highpass'); break;
      case 'file': for (let i = 0; i < 4; i++) noise(0.12, 3500, 2, 0.25, 'bandpass', i * 0.16); break;
      case 'bellows': noise(0.6, 300, 0.7, 0.5, 'lowpass'); break;
      case 'ignite': noise(0.9, 600, 0.5, 0.6, 'lowpass'); break;
      case 'chest': noise(0.25, 250, 2, 0.35); tone(110, 0.2, 0.1, 'sawtooth'); break;
      case 'page': noise(0.18, 2200, 0.8, 0.18); break;
      case 'cash': [1500, 1900, 2400, 3000].forEach((f, i) => tone(f, 0.3, 0.07, 'sine', i * 0.07)); break;
      case 'cart': for (let i = 0; i < 5; i++) noise(0.12, 200, 1, 0.3, 'lowpass', i * 0.13); break;
      case 'error': tone(160, 0.18, 0.12, 'square'); break;
      case 'click': tone(900, 0.04, 0.06, 'triangle'); break;
      case 'success': [523, 659, 784].forEach((f, i) => tone(f, 0.5, 0.08, 'triangle', i * 0.1)); break;
    }
  };
  A.furnace = (level) => { // continuous roar 0..1
    if (!ctx) return;
    if (!furnaceNode) { nb = nb || noiseBuf(); furnaceNode = ctx.createBufferSource(); furnaceNode.buffer = nb; furnaceNode.loop = true; const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 380; furnaceGain = ctx.createGain(); furnaceGain.gain.value = 0; furnaceNode.connect(fl); fl.connect(furnaceGain); furnaceGain.connect(sfx); furnaceNode.start(); }
    furnaceGain.gain.setTargetAtTime(level * 0.35, ctx.currentTime, 0.3);
  };
  // gentle procedural lute-like music
  A.startMusic = () => {
    if (!ctx || musicTimer) return; const scale = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15]; let step = 0; const root = 196;
    const prog = [0, 5, 3, 4];
    musicTimer = setInterval(() => {
      if (A.music <= 0.001) return; const bar = Math.floor(step / 8) % 4, chordRoot = [0, 3, 5, 4][bar];
      const deg = (step % 8 === 0) ? chordRoot : chordRoot + [0, 2, 4, 2, 7, 4, 2, 4][step % 8];
      const semis = scale[deg % scale.length] + (deg >= scale.length ? 12 : 0);
      tone(root * Math.pow(2, semis / 12), 1.2, 0.08, 'triangle', 0, mus); if (step % 8 === 0) tone(root / 2 * Math.pow(2, scale[chordRoot] / 12), 2.4, 0.07, 'sine', 0, mus);
      step++; void prog;
    }, 420);
  };
})();

