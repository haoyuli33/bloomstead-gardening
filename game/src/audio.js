// The whole soundscape, synthesised with WebAudio — no audio files, no network. A
// soft pentatonic tune loops under the garden; each tool has its own sound, coins chime,
// crows caw. AudioContext is created on the first user gesture; M mutes everything.

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const TUNE = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 4, 2, 0, -1];

export function createAudio() {
  return {
    ctx: null,
    master: null,
    musicGain: null,
    muted: false,
    musicTimer: null,
    tuneStep: 0,
    started: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.musicGain = audio.ctx.createGain();
    audio.musicGain.gain.value = 0.16;
    audio.musicGain.connect(audio.master);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (!ensureContext(audio)) return;
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  if (!audio.started) {
    audio.started = true;
    startMusic(audio);
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.5, audio.ctx.currentTime, 0.05);
  }
}

function tone(audio, freq, dur, type, vol, when, slideTo) {
  if (!audio.ctx || !audio.master) return;
  const t0 = audio.ctx.currentTime + (when ?? 0);
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol ?? 0.2, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(audio, dur, vol, filterFreq, when) {
  if (!audio.ctx || !audio.master) return;
  const t0 = audio.ctx.currentTime + (when ?? 0);
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = audio.ctx.createBufferSource();
  source.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq ?? 1200;
  filter.Q.value = 0.8;
  const gain = audio.ctx.createGain();
  gain.gain.value = vol ?? 0.2;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  source.start(t0);
}

function startMusic(audio) {
  if (audio.musicTimer !== null) return;
  const stepMs = 420;
  audio.musicTimer = window.setInterval(() => {
    if (!audio.ctx || audio.muted) return;
    const note = TUNE[audio.tuneStep % TUNE.length];
    audio.tuneStep += 1;
    if (note < 0) return;
    const freq = PENTA[note % PENTA.length];
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.5, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
    osc.connect(gain);
    gain.connect(audio.musicGain);
    osc.start(t0);
    osc.stop(t0 + 0.6);
    // A soft fifth underneath every fourth note.
    if (audio.tuneStep % 4 === 0) {
      const low = audio.ctx.createOscillator();
      const lowGain = audio.ctx.createGain();
      low.type = 'sine';
      low.frequency.value = freq / 2;
      lowGain.gain.setValueAtTime(0, t0);
      lowGain.gain.linearRampToValueAtTime(0.25, t0 + 0.05);
      lowGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      low.connect(lowGain);
      lowGain.connect(audio.musicGain);
      low.start(t0);
      low.stop(t0 + 0.95);
    }
  }, stepMs);
}

export const sfx = {
  hoe(audio) { noise(audio, 0.16, 0.35, 300); tone(audio, 110, 0.12, 'triangle', 0.25, 0, 70); },
  plant(audio) { tone(audio, 620, 0.09, 'sine', 0.2, 0, 880); noise(audio, 0.08, 0.12, 2400, 0.02); },
  water(audio) { noise(audio, 0.5, 0.16, 900); noise(audio, 0.4, 0.1, 1600, 0.08); },
  harvest(audio) { tone(audio, 440, 0.08, 'sine', 0.22, 0, 660); tone(audio, 660, 0.1, 'sine', 0.18, 0.07, 880); },
  fertilise(audio) { noise(audio, 0.2, 0.2, 500); tone(audio, 180, 0.15, 'triangle', 0.18, 0.05, 120); },
  coin(audio) { tone(audio, 1046, 0.12, 'sine', 0.22); tone(audio, 1318, 0.18, 'sine', 0.2, 0.09); },
  error(audio) { tone(audio, 160, 0.14, 'square', 0.08, 0, 120); },
  click(audio) { tone(audio, 700, 0.05, 'sine', 0.14); },
  crow(audio) { tone(audio, 900, 0.14, 'sawtooth', 0.1, 0, 420); tone(audio, 820, 0.12, 'sawtooth', 0.09, 0.16, 380); },
  slug(audio) { tone(audio, 300, 0.1, 'sine', 0.2, 0, 620); },
  shoo(audio) { noise(audio, 0.25, 0.2, 2000); tone(audio, 500, 0.12, 'triangle', 0.15, 0.02, 900); },
  day(audio) { tone(audio, 523, 0.16, 'sine', 0.2); tone(audio, 659, 0.16, 'sine', 0.2, 0.14); tone(audio, 784, 0.3, 'sine', 0.2, 0.28); },
  festival(audio) {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(audio, f, 0.25, 'triangle', 0.2, i * 0.16));
  },
};
