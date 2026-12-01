// Synthesized sound effects with the Web Audio API (no asset files).
let ac = null;
let master = null;
let noiseBuf = null;
let muted = false;

export function initAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.45;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
  } catch {
    ac = null;
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = muted ? 0 : 0.45;
}
export const isMuted = () => muted;

function getNoise() {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function noise(dur, freq, vol, type = 'lowpass', freqEnd = null, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = getNoise();
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

function tone(freq, dur, type, vol, freqEnd = null, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  coin: (streak = 0) => {
    const f = 988 * Math.pow(2, Math.min(streak, 12) / 24);
    tone(f, 0.07, 'square', 0.05);
    tone(f * 1.5, 0.12, 'square', 0.04, null, 0.05);
  },
  power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.12, null, i * 0.06)),
  shieldPop: () => { noise(0.25, 3000, 0.4, 'highpass'); tone(700, 0.2, 'sine', 0.2, 200); },
  // thorny vine: leafy rustle + a little "boing" snap
  thorn: () => { noise(0.2, 2200, 0.3, 'bandpass', 600); tone(520, 0.18, 'triangle', 0.1, 180); },
  crash: () => { noise(0.6, 1200, 0.8, 'lowpass', 60); tone(110, 0.5, 'sawtooth', 0.2, 30); },
  bump: () => { noise(0.12, 400, 0.4, 'lowpass', 80); },
  smash: () => { noise(0.3, 2500, 0.5, 'lowpass', 200); tone(300, 0.15, 'square', 0.08, 80); },
  near: () => { tone(660, 0.08, 'triangle', 0.1); tone(990, 0.12, 'triangle', 0.1, null, 0.07); },
  level: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, null, i * 0.08)),
  // jungle bird chirp as a warning
  warn: () => { tone(1800, 0.06, 'sine', 0.08, 2600); tone(2000, 0.07, 'sine', 0.08, 2800, 0.09); },
  // distant rolling thunder
  thunder: () => { noise(1.6, 300, 0.5, 'lowpass', 60); noise(0.4, 900, 0.25, 'lowpass', 120, 0.05); },
  // python lunge: long snake hiss
  hiss: () => { noise(0.6, 5000, 0.22, 'highpass', 3500); },
  click: () => tone(600, 0.05, 'triangle', 0.08),
  start: () => { tone(330, 0.12, 'triangle', 0.12); tone(660, 0.2, 'triangle', 0.12, null, 0.1); },
};

// Goofy "wah wah wah waaah" on crash.
export function sadTrombone() {
  if (!ac) return;
  const notes = [[392, 0.28], [370, 0.28], [349, 0.28], [330, 0.9]];
  let d = 0;
  for (const [f, len] of notes) {
    const t = ac.currentTime + d;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = len > 0.5 ? 6 : 0;
    lg.gain.value = 8;
    lfo.connect(lg).connect(o.frequency);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.linearRampToValueAtTime(500, t + len);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.04);
    g.gain.setValueAtTime(0.12, t + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(master);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
    d += len;
  }
}

// ---------------------------------------------------------------------------
// Background music: an original, upbeat jungle groove sequenced live with Web Audio.
// A catchy marimba hook that comes back every few bars, with freshly improvised
// phrases in between (over a pentatonic scale, so it never sounds wrong and never
// loops exactly), warm pads, a bouncy bass, kick, clap, hi-hats and hand drums.
// A low-pass filter keeps the top end smooth so it drives without being shrill.
// In the menu (or after a crash) only pads, marimba and a soft shaker play.
// The tempo climbs with run speed and each biome shifts the key.
// ---------------------------------------------------------------------------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// 8 bars: Cmaj7  Am7  Fmaj7  G6  |  Em7  Am7  Dm7  G7
const CHORDS = [
  [48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 52],
  [40, 43, 47, 50], [45, 48, 52, 55], [38, 41, 45, 48], [43, 47, 50, 53],
];
// the hook: bars 0-1 state it, bars 4-5 answer it; the other bars are improvised
const HOOK = {
  0: [76, 0, 0, 79, 0, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0],
  1: [72, 0, 0, 74, 0, 0, 76, 0, 79, 0, 0, 0, 76, 0, 0, 0],
  4: [76, 0, 0, 79, 0, 0, 81, 0, 79, 0, 76, 0, 74, 0, 0, 0],
  5: [72, 0, 0, 74, 0, 0, 72, 0, 69, 0, 0, 0, 72, 0, 0, 0],
};
const SCALE = [64, 67, 69, 72, 74, 76, 79, 81]; // C major pentatonic
// bass: semitone offsets from the chord root (-1 = rest), bouncy and syncopated
const BASS = [0, -1, 12, 0, -1, 0, 7, -1, 0, -1, 12, 0, -1, 7, 10, 12];

let musicGain = null;
let musicTone = null;
let musicOn = true;
let timer = null;
let nextTime = 0;
let step = 0;
let bpm = 96;
let key = 0;
let full = false; // bass + percussion on during a run
let seed = 12345;
let melIdx = 4;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function note(time, freq, dur, type, vol, dest, attack = 0.005) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, time);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + dur + 0.05);
}

// wooden mallet: a sine with a short bright overtone
function marimba(time, freq, vol, dest) {
  note(time, freq, 0.5, 'sine', vol, dest, 0.004);
  note(time, freq * 3.98, 0.05, 'sine', vol * 0.3, dest, 0.002);
  note(time, freq * 2, 0.16, 'triangle', vol * 0.2, dest, 0.003);
}

// hand drum: pitch drops quickly after the hit
function drum(time, freq, dur, vol, dest) {
  const o = ac.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq * 1.5, time);
  o.frequency.exponentialRampToValueAtTime(freq, time + 0.03);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + dur + 0.05);
}

function hit(time, dur, freq, vol, type, dest) {
  const src = ac.createBufferSource();
  src.buffer = getNoise();
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(time, Math.random());
  src.stop(time + dur + 0.02);
}

function playStep(s, time) {
  const bar = Math.floor(s / 16) % 8;
  const i = s % 16;
  const chord = CHORDS[bar];
  const sixteenth = 60 / bpm / 4;
  const out = musicGain;
  const k = key;

  // warm pad under everything, held for the bar
  if (i === 0) {
    chord.forEach((m) => {
      note(time, mtof(m + 12 + k), sixteenth * 16, 'sine', full ? 0.015 : 0.022, out, 0.3);
      note(time, mtof(m + 12 + k) * 1.003, sixteenth * 16, 'triangle', 0.008, out, 0.4);
    });
  }

  // melody: the hook on its bars, improvised eighth-note phrases elsewhere
  const hook = HOOK[bar];
  if (hook) {
    if (hook[i]) {
      melIdx = Math.max(0, SCALE.indexOf(hook[i]));
      marimba(time, mtof(hook[i] + k), full ? 0.1 : 0.065, out);
    }
  } else if (i % 2 === 0) {
    const chance = (bar === 7 && i >= 8 ? 0.15 : full ? 0.65 : 0.45) * (i % 4 === 0 ? 1.2 : 1);
    if (rnd() < chance) {
      melIdx = Math.max(0, Math.min(SCALE.length - 1, melIdx + Math.round((rnd() - 0.5) * 4)));
      marimba(time, mtof(SCALE[melIdx] + k), full ? 0.08 : 0.06, out);
    }
  }

  // shaker
  if (i % 2 === 0) hit(time, 0.045, 7500, full ? (i % 4 === 2 ? 0.04 : 0.02) : 0.018, 'highpass', out);

  if (!full) return;

  // plucked arpeggio on the off-beat eighths for drive
  if (i % 4 === 2) note(time, mtof(chord[(i >> 2) % chord.length] + 24 + k), sixteenth * 1.5, 'triangle', 0.028, out, 0.003);
  // bass
  const b = BASS[i];
  if (b >= 0) note(time, mtof(chord[0] - 12 + b + k), sixteenth * 1.7, 'triangle', 0.15, out, 0.006);
  // kick: 1, 3 and a push into beat 3
  if (i % 4 === 0 || (i === 14 && bar % 2 === 1)) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    g.gain.setValueAtTime(0.22, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    o.connect(g).connect(out);
    o.start(time);
    o.stop(time + 0.22);
  }
  // clap on 2 and 4
  if (i === 4 || i === 12) { hit(time, 0.12, 1600, 0.09, 'bandpass', out); hit(time + 0.012, 0.08, 2200, 0.05, 'bandpass', out); }
  // drum fill rolling into the next 8 bars
  if (bar === 7 && i >= 12) drum(time, 220 + (i - 12) * 40, 0.12, 0.1, out);
  // hand drums
  if (i === 3 || i === 11) drum(time, 180, 0.2, 0.12, out);
  if (i === 7 || i === 14 || (i === 15 && bar % 2 === 1)) drum(time, i === 15 ? 400 : 340, 0.1, 0.09, out);
}

function schedule() {
  while (nextTime < ac.currentTime + 0.12) {
    playStep(step, nextTime);
    nextTime += 60 / bpm / 4;
    step = (step + 1) % 128;
  }
}

export const music = {
  // Starts (or resumes) the loop. `restart` jumps back to the first bar.
  start(restart = false) {
    if (!ac) return;
    if (restart) step = 0;
    if (timer) return;
    if (!musicGain) {
      // everything passes through a low-pass filter so the music stays soft and warm
      musicTone = ac.createBiquadFilter();
      musicTone.type = 'lowpass';
      musicTone.frequency.value = 5000;
      musicTone.connect(master);
      musicGain = ac.createGain();
      musicGain.connect(musicTone);
    }
    musicGain.gain.cancelScheduledValues(ac.currentTime);
    musicGain.gain.setValueAtTime(musicOn ? 0.75 : 0, ac.currentTime);
    nextTime = ac.currentTime + 0.05;
    timer = setInterval(schedule, 25);
  },
  stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  },
  setMode(play) { full = play; },
  setTempo(v) { bpm = v; },
  setKey(semitones) { key = semitones; },
  get playing() { return !!timer; },
  setEnabled(on) {
    musicOn = on;
    if (musicGain) musicGain.gain.setTargetAtTime(on ? 0.75 : 0, ac.currentTime, 0.05);
  },
  get enabled() { return musicOn; },
};

// Continuous coconut-water spray that follows the thrust button.
let jet = null;
export const thrustSound = {
  set(on) {
    if (!ac) return;
    if (!jet) {
      const src = ac.createBufferSource();
      src.buffer = getNoise();
      src.loop = true;
      const f = ac.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 2500;
      f.Q.value = 0.5;
      const g = ac.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(master);
      src.start();
      jet = { g, f };
    }
    const t = ac.currentTime;
    jet.g.gain.setTargetAtTime(on ? 0.06 : 0, t, on ? 0.03 : 0.08);
    jet.f.frequency.setTargetAtTime(on ? 3500 : 2000, t, 0.1);
  },
};
