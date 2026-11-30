// Minimal WebAudio synth: cannon boom, splash, coin, creak.
// Silent by default (screenshots stay clean); starts only after a user
// gesture, and ?sound=1 enables it for human play.
export function createAudio() {
  let ctx = null;
  let enabled = false;
  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noiseBurst(dur, freq, gain) {
    if (!enabled) return; // never create a context while muted: no warnings
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }
  function blip(f0, f1, dur, type, gain) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), c.currentTime + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    setEnabled(v) { enabled = v; if (v) ensure(); },
    get enabled() { return enabled; },
    boom() { noiseBurst(0.35, 320, 0.5); blip(140, 40, 0.3, 'sine', 0.4); },
    splash() { noiseBurst(0.25, 900, 0.22); },
    coin() { blip(880, 1320, 0.12, 'triangle', 0.2); },
    click() { blip(660, 660, 0.05, 'square', 0.08); },
  };
}
