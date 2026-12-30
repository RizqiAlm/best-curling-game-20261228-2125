// audio.js — procedural granite-and-broom sound, no audio files.
// Granite rumble while a stone slides, broom scrub while sweeping, and a
// clean clack when stones meet. Created lazily on the first user gesture.

let ctx = null;
let rumbleGain = null;
let scrubGain = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const noise = makeNoiseBuffer(ctx);
  rumbleGain = loopedNoise(ctx, noise, 140, 0);
  scrubGain = loopedNoise(ctx, noise, 2400, 0);
  return ctx;
}

function makeNoiseBuffer(audioCtx) {
  const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04; // brown-ish, like granite on pebble
    data[i] = last * 3.2;
  }
  return buffer;
}

function loopedNoise(audioCtx, buffer, filterFreq, initialGain) {
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = filterFreq < 500 ? 'lowpass' : 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = audioCtx.createGain();
  gain.gain.value = initialGain;
  source.connect(filter).connect(gain).connect(audioCtx.destination);
  source.start();
  return gain;
}

export function unlockAudio() {
  const audioCtx = ensureContext();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

// Called every frame with the thrown stone's speed and sweeping state.
export function updateStoneSound(speed, sweeping) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const rumble = Math.min(0.5, speed / 900);
  rumbleGain.gain.setTargetAtTime(speed > 6 ? rumble : 0, t, 0.08);
  scrubGain.gain.setTargetAtTime(sweeping && speed > 6 ? 0.16 : 0, t, 0.05);
}

export function playClack(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(2100, t);
  osc.frequency.exponentialRampToValueAtTime(900, t + 0.07);
  gain.gain.setValueAtTime(Math.min(0.4, 0.1 + strength * 0.3), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.14);
}

export function playEndChime(good) {
  if (!ctx || muted) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.45);
  });
}

export function toggleMute() {
  muted = !muted;
  if (muted && ctx) {
    rumbleGain.gain.value = 0;
    scrubGain.gain.value = 0;
  }
  return muted;
}
