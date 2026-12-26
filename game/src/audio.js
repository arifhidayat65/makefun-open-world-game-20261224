// Sunspire Wilds — every sound synthesized with WebAudio: bow twang,
// monster pops, quest chimes, rain hiss and a slow wandering pad that
// follows the time of day. No audio files, no network.
let ctx = null, master = null, rainGain = null, muted = false, padTimer = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  // Looping filtered noise = rain, faded in only while it rains.
  const len = ctx.sampleRate * 2, buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
  rainGain = ctx.createGain(); rainGain.gain.value = 0;
  src.connect(filter).connect(rainGain).connect(master); src.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, freq = 1600) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur), buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master); src.start();
}

export const sfx = {
  shoot() { noise(0.12, 0.1, 2400); tone(660, 0.1, 'triangle', 0.05, -320); },
  hit() { tone(190, 0.09, 'square', 0.07, -70); },
  kill() { tone(520, 0.16, 'triangle', 0.13, 260); tone(780, 0.2, 'sine', 0.1, 0, 0.07); },
  hurt() { tone(140, 0.18, 'sawtooth', 0.1, -60); },
  gather() { tone(880, 0.1, 'sine', 0.09, 220); },
  talk() { tone(440, 0.07, 'triangle', 0.06, 60); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.12, 0, i * 0.1)); },
  shard() { [784, 988, 1318].forEach((f, i) => tone(f, 0.3, 'sine', 0.12, 0, i * 0.09)); },
  brazier() { noise(0.5, 0.14, 500); tone(262, 0.5, 'triangle', 0.1, 130); },
  dash() { noise(0.16, 0.07, 1200); },
  potion() { tone(392, 0.14, 'sine', 0.1, 196); tone(587, 0.18, 'sine', 0.09, 0, 0.1); },
  craft() { tone(587, 0.12, 'triangle', 0.1); tone(880, 0.16, 'triangle', 0.1, 0, 0.09); },
  level() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.26, 'triangle', 0.12, 0, i * 0.09)); },
  discover() { tone(659, 0.2, 'sine', 0.1); tone(988, 0.28, 'sine', 0.09, 0, 0.12); },
  dead() { tone(330, 0.7, 'triangle', 0.13, -180); },
  won() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, 'triangle', 0.13, 0, i * 0.14)); },
  ui() { tone(700, 0.06, 'triangle', 0.06); },
};

/** Called each frame: rain level + a soft chord pad every few seconds. */
export function ambience(weather, daylightLevel, dt) {
  if (!ctx) return;
  if (rainGain) rainGain.gain.value += ((weather === 'rain' ? 0.05 : 0) - rainGain.gain.value) * Math.min(1, dt * 2);
  padTimer -= dt;
  if (padTimer <= 0 && !muted) {
    padTimer = 6;
    const roots = daylightLevel > 0.5 ? [262, 330, 392] : [220, 262, 330];
    roots.forEach((f) => tone(f, 5.6, 'sine', 0.022));
    tone(roots[0] * 2, 3.4, 'triangle', 0.012, 0, 1.2);
  }
}
