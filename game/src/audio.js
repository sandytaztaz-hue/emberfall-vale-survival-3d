// Emberfall Vale — all sound synthesized with WebAudio. No audio files, no network.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 800;
    const g = c.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }
  return {
    chop() { noise(0.09, 0.25, 500); tone(120, 0.08, 'square', 0.08, 60); },
    gather() { tone(660, 0.12, 'sine', 0.1, 880); },
    craft() { tone(440, 0.1, 'triangle', 0.12); setTimeout(() => tone(660, 0.14, 'triangle', 0.12), 90); },
    howl() { tone(320, 0.9, 'sawtooth', 0.05, 520); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.15, 90); },
    coin() { tone(880, 0.1, 'sine', 0.1, 1320); },
    fire() { noise(0.4, 0.08, 300); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    startCrackle() {
      if (crackleTimer) return;
      crackleTimer = setInterval(() => { if (!muted) noise(0.05, 0.03, 1200); }, 350);
    },
    stopCrackle() { if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; } },
  };
}
