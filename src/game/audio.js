// Synthesized sound effects with the Web Audio API (no asset files).
let ac = null;
// touch devices (phones and tablets) get lighter audio settings
const LITE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
let master = null;
let noiseBuf = null;
let muted = false;

export function initAudio() {
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      // Phones get a slightly larger audio buffer: with the smallest one, a busy frame
      // makes the sound crackle and drop out.
      try { ac = new AC({ latencyHint: LITE ? 'balanced' : 'interactive' }); } catch { ac = new AC(); }
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.45;
      // A limiter at the end: when many notes and effects stack up, small phone speakers
      // would otherwise clip and sound distorted.
      const limit = ac.createDynamicsCompressor();
      limit.threshold.value = -10;
      limit.knee.value = 6;
      limit.ratio.value = 12;
      limit.attack.value = 0.003;
      limit.release.value = 0.2;
      master.connect(limit).connect(ac.destination);
    }
    // 'suspended' before the first tap, 'interrupted' on iPhone after a call or app switch
    if (ac.state !== 'running') ac.resume();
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
// Background music: an original jungle groove sequenced live with Web Audio.
// Marimba melody, bongos + congas, shaker, wood-block clave and a bouncy bass.
// In the menu (or after a crash) only the marimba, pads and shaker play;
// during a run the full percussion kicks in. Tempo follows the run speed and
// each biome shifts the key so every zone sounds a little different.
// ---------------------------------------------------------------------------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]]; // C Am F G
const MEL_A = [
  [72, 0, 76, 79, 0, 76, 0, 72, 74, 0, 76, 0, 79, 0, 0, 0],
  [81, 0, 79, 76, 0, 72, 0, 76, 74, 0, 72, 0, 69, 0, 0, 0],
  [72, 0, 74, 77, 0, 74, 0, 72, 77, 0, 81, 0, 79, 0, 77, 0],
  [79, 0, 74, 0, 76, 0, 79, 0, 81, 79, 76, 74, 74, 0, 0, 0],
];
const MEL_B = [
  [84, 0, 84, 0, 81, 0, 79, 0, 81, 84, 0, 79, 0, 76, 0, 0],
  [81, 0, 81, 0, 79, 0, 76, 0, 79, 81, 0, 76, 0, 72, 0, 0],
  [77, 0, 81, 0, 84, 0, 81, 0, 77, 0, 81, 0, 84, 86, 84, 0],
  [83, 0, 79, 0, 74, 0, 79, 0, 83, 0, 86, 0, 84, 0, 0, 0],
];
const FORM = [MEL_A, MEL_A, MEL_B, MEL_A];
// bass: semitone offsets from the chord root (-1 = rest), syncopated
const BASS = [0, -1, -1, 12, -1, -1, 7, -1, 0, -1, 0, 12, -1, -1, 7, -1];
const LOW_CONGA = [3, 6, 11, 14];
const BONGO = [2, 7, 10, 12, 15];
const CLAVE = [0, 3, 6, 10, 12];

let musicGain = null;
let musicOn = true;
let timer = null;
let nextTime = 0;
let step = 0;
let bpm = 112;
let key = 0;
let full = false; // percussion + bass on during a run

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

// wooden mallet sound: a sine plus a short bright overtone
function marimba(time, freq, vol, dest) {
  note(time, freq, 0.45, 'sine', vol, dest, 0.003);
  note(time, freq * 3.98, 0.06, 'sine', vol * 0.45, dest, 0.002);
  if (!LITE) note(time, freq * 2, 0.18, 'triangle', vol * 0.25, dest, 0.003); // fewer voices on phones
}

// hand drum: pitch drops quickly after the hit
function drum(time, freq, dur, vol, dest) {
  const o = ac.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq * 1.7, time);
  o.frequency.exponentialRampToValueAtTime(freq, time + 0.025);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + dur + 0.05);
  hit(time, 0.015, 3000, vol * 0.25, 'bandpass', dest); // slap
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
  const bar = Math.floor(s / 16) % 16;
  const i = s % 16;
  const chord = CHORDS[bar % 4];
  const mel = FORM[Math.floor(bar / 4)][bar % 4][i];
  const sixteenth = 60 / bpm / 4;
  const out = musicGain;
  const k = key;

  if (mel) marimba(time, mtof(mel + k), full ? 0.11 : 0.08, out);
  // shaker on every eighth, accented off-beats
  if (i % 2 === 0) hit(time, 0.045, 6500, i % 4 === 2 ? 0.05 : 0.025, 'highpass', out);

  if (!full) {
    // soft pad chord at the start of each bar
    if (i === 0) chord.forEach((m) => note(time, mtof(m + 12 + k), sixteenth * 14, 'sine', 0.025, out, 0.25));
    return;
  }

  // marimba chord stabs
  if (i === 4 || i === 12) chord.forEach((m) => marimba(time, mtof(m + 12 + k), 0.035, out));
  // bass
  const b = BASS[i];
  if (b >= 0) note(time, mtof(chord[0] - 12 + b + k), sixteenth * 1.8, 'triangle', 0.2, out);
  // soft kick
  if (i === 0 || i === 8) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    g.gain.setValueAtTime(0.3, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    o.connect(g).connect(out);
    o.start(time);
    o.stop(time + 0.22);
  }
  if (LOW_CONGA.includes(i)) drum(time, 180, 0.22, 0.2, out);
  if (BONGO.includes(i)) drum(time, i === 15 ? 420 : 360, 0.1, 0.13, out);
  if (CLAVE.includes(i) && bar % 2 === 0) note(time, 1250, 0.05, 'triangle', 0.06, out, 0.001);
}

function schedule() {
  // If the timer was held up (a busy frame, the phone throttling timers), don't fire all the
  // missed notes at once in a burst: skip ahead and carry on in time.
  if (nextTime < ac.currentTime - 0.05) nextTime = ac.currentTime + 0.02;
  // Notes are booked a quarter-second ahead so short hiccups on phones can't cause gaps.
  while (nextTime < ac.currentTime + 0.25) {
    playStep(step, nextTime);
    nextTime += 60 / bpm / 4;
    step = (step + 1) % 256;
  }
}

export const music = {
  // Starts (or resumes) the loop. `restart` jumps back to the first bar.
  start(restart = false) {
    if (!ac) return;
    if (restart) step = 0;
    if (timer) return;
    if (!musicGain) {
      musicGain = ac.createGain();
      musicGain.connect(master);
    }
    musicGain.gain.cancelScheduledValues(ac.currentTime);
    musicGain.gain.setValueAtTime(musicOn ? 0.8 : 0, ac.currentTime);
    if (ac.state !== 'running') ac.resume();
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
    if (musicGain) musicGain.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05);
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
