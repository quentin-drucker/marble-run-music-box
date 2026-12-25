// Everything you hear, scheduled ahead on the audio clock. That clock also drives the picture.
import { lastBefore } from './track.js';

export const VOICES = { marimba: 'Marimba', box: 'Music box', glass: 'Glass bells', keys: 'Electric piano', synth: 'Synth', chip: '8-bit' };
let ctx, music, chime, marble, wet, noise, muffle, echo, run = null, rate = 1;
export const live = { muffle: false, echo: false };
export const levels = { music: 0.8, marble: 0.5, keys: 0.75 };

export function wake() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const squash = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4, attack: 0.004, release: 0.2 });
    squash.connect(ctx.destination);
    muffle = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.6 }); muffle.connect(squash);
    echo = new GainNode(ctx, { gain: 0 }); // two bouncing repeats
    const wait = new DelayNode(ctx, { delayTime: 0.31, maxDelayTime: 1 }), back = new GainNode(ctx, { gain: 0.48 });
    muffle.connect(echo).connect(wait).connect(back).connect(wait); wait.connect(squash);
    music = new GainNode(ctx); chime = new GainNode(ctx); marble = new GainNode(ctx);
    for (const g of [music, chime, marble]) g.connect(muffle);
    const len = ctx.sampleRate * 2.2, room = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    wet = new GainNode(ctx, { gain: 0.22 });
    wet.connect(new ConvolverNode(ctx, { buffer: room })).connect(music); chime.connect(wet);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', pump);
    setInterval(pump, 100); // keeps feeding notes when the tab is hidden and frames stop
    applyLevels();
  }
  return ctx;
}
export function applyLevels() {
  if (!ctx) return;
  music.gain.setTargetAtTime(levels.music ** 2 * 1.2, ctx.currentTime, 0.03);
  chime.gain.setTargetAtTime(levels.keys ** 2 * 1.75, ctx.currentTime, 0.03);
  run?.ring.gain.setTargetAtTime(1 - 0.4 * levels.keys, ctx.currentTime, 0.03);
  marble.gain.setTargetAtTime(levels.marble ** 2, ctx.currentTime, 0.03);
}

export function applyLive() {
  if (!ctx) return;
  muffle.frequency.setTargetAtTime(live.muffle ? 420 : 20000, ctx.currentTime, live.muffle ? 0.08 : 0.2);
  echo.gain.setTargetAtTime(live.echo ? 0.6 : 0, ctx.currentTime, 0.05);
}

function tone(out, type, freq, t, peak, decay, attack = 0.002) {
  if (freq > 16000) return;
  const g = new GainNode(ctx, { gain: 0 }), o = new OscillatorNode(ctx, { type, frequency: freq });
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(peak * 0.001, t + attack + decay);
  o.connect(g).connect(out); o.start(t); o.stop(t + attack + decay + 0.02);
}
/** A key being hit: bright, up where the ear picks it out, with the knock of a hard mallet. */
function ping(out, voice, t, pitch, vel) {
  let m = pitch; while (m < 67) m += 12; while (m > 90) m -= 12;
  const f = 440 * 2 ** ((m - 69) / 12), v = 0.55 + 0.45 * vel;
  strike(out, voice, t, m, v, 0.3);
  tone(out, 'sine', f * 3, t, 0.12 * v, 0.16, 0.001); tone(out, 'triangle', f * 2, t, 0.07 * v, 0.32, 0.001); tick(out, t, v * 0.5);
}
/**
 * A key played along with a recording: the note at the song's own tuning, with the brightness of the song's own note.
 * Its overtones are whole multiples, so nothing in it can sound sour. A drum hit with no note in it gets a wooden tock.
 */
function join(out, t, q, midi, ring) {
  while (midi < 66.5) midi += 12; while (midi > 90.5) midi -= 12;
  const f = 440 * 2 ** ((midi - 69) / 12), v = 0.55 + 0.45 * q.vel, clear = q.tone < 0.3 ? 0 : Math.min(1, q.tone * 1.4), long = Math.max(0.18, Math.min(1.3, ring * 1.1));
  if (clear) { tone(out, 'sine', f, t, 0.36 * v * clear, long); q.tint.forEach((a, i) => tone(out, 'sine', f * (i + 2), t, 0.3 * v * clear * Math.max(a, [0.16, 0.05, 0.06, 0][i]), long / (i + 2), 0.001)); }
  tick(out, t, v * (clear ? 0.5 : 1.3));
}
/** One struck note. Bars ring at the overtones of real tuned bars, not a plucked string's. */
function strike(out, voice, t, midi, vel, dur) {
  const f = 440 * 2 ** ((midi - 69) / 12), long = 2 ** ((69 - midi) / 24), a = vel * 0.3;
  if (voice === 'marimba') {
    tone(out, 'sine', f, t, a * 1.25, 1.1 * long); tone(out, 'sine', f * 3.98, t, a * 0.34 * vel, 0.28 * long, 0.001); tone(out, 'sine', f * 9.9, t, a * 0.13 * vel, 0.07, 0.001);
  } else if (voice === 'box') {
    const up = f * 2;
    tone(out, 'sine', up, t, a * 0.75, 1.9 * long, 0.001); tone(out, 'triangle', f, t, a * 0.35, 0.9 * long, 0.001); tone(out, 'sine', up * 5.4, t, a * 0.1, 0.22, 0.001);
  } else if (voice === 'glass') {
    tone(out, 'sine', f, t, a * 0.85, 2.1 * long, 0.003); tone(out, 'sine', f * 1.004, t, a * 0.3, 2.4 * long, 0.01); tone(out, 'sine', f * 2.756, t, a * 0.3, 0.9 * long, 0.001); tone(out, 'sine', f * 5.404, t, a * 0.12, 0.35, 0.001);
  } else if (voice === 'keys') {
    tone(out, 'sine', f, t, a * 0.95, 1.7 * long, 0.004); tone(out, 'sine', f * 2, t, a * 0.22 * vel, 0.9 * long, 0.003); tone(out, 'sine', f * 7, t, a * 0.07 * vel, 0.12, 0.001);
  } else if (voice === 'synth' || voice === 'pad') {
    const pad = voice === 'pad', len = Math.max(0.12, dur), cut = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 1 }), g = new GainNode(ctx, { gain: 0 });
    cut.frequency.setValueAtTime(pad ? 900 : Math.min(9000, f * 9), t); if (!pad) cut.frequency.exponentialRampToValueAtTime(Math.max(700, f * 2.2), t + Math.min(0.5, len));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * (pad ? 0.3 : 0.42), t + (pad ? Math.min(0.05, len / 3) : 0.005)); g.gain.setValueAtTime(a * (pad ? 0.3 : 0.42), t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len + 0.1);
    cut.connect(g).connect(out);
    for (const by of pad ? [0.996, 1.004] : [0.994, 1, 1.006]) { const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f * by }); o.connect(cut); o.start(t); o.stop(t + len + 0.12); }
  } else if (voice === 'sub') {
    const len = Math.max(0.12, dur); tone(out, 'sine', f, t, a * 1.35, len * 2.2, 0.006); tone(out, 'triangle', f * 2, t, a * 0.4, len * 1.4, 0.004);
  } else if (voice === 'kick') {
    const o = new OscillatorNode(ctx, { frequency: 150 }), g = new GainNode(ctx, { gain: 0 }); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(47, t + 0.09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.62, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.3); o.connect(g).connect(out); o.start(t); o.stop(t + 0.32);
  } else if (voice === 'clap' || voice === 'hat') {
    const hat = voice === 'hat', s = new AudioBufferSourceNode(ctx, { buffer: noise }), b = new BiquadFilterNode(ctx, { type: hat ? 'highpass' : 'bandpass', frequency: hat ? 7500 : 1700, Q: 0.8 }), g = new GainNode(ctx, { gain: 0 }), end = t + (hat ? 0.05 : 0.17);
    g.gain.setValueAtTime(vel * (hat ? 0.3 : 0.75), t); g.gain.exponentialRampToValueAtTime(0.0005, end); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(end + 0.01);
  } else {
    const soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: Math.min(9000, f * 7) });
    soft.connect(out);
    const len = Math.min(1.4, Math.max(0.16, dur * 1.3));
    if (midi < 57) tone(soft, 'triangle', f, t, a * 1.2, len); else { tone(soft, 'square', f, t, a * 0.36, len); tone(soft, 'square', f * 1.003, t, a * 0.18, len); }
  }
}
function tick(out, t, vel) {
  const s = new AudioBufferSourceNode(ctx, { buffer: noise }), g = new GainNode(ctx, { gain: 0 });
  const b = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2300 + Math.random() * 900, Q: 2.4 });
  g.gain.setValueAtTime(0.55 * (0.4 + vel), t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
  s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + 0.06);
}
function rumble(out, t, end) {
  if (end - t < 0.08) return;
  const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), g = new GainNode(ctx, { gain: 0 });
  const b = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 520, Q: 1.1 });
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, Math.min(end - 0.03, t + 0.12)); g.gain.setValueAtTime(0.16, end - 0.03); g.gain.linearRampToValueAtTime(0, end);
  s.connect(b).connect(g).connect(out); s.start(t); s.stop(end + 0.01);
}
export function playNote(voice, midi) { wake(); strike(music, voice === 'song' ? 'box' : voice, ctx.currentTime + 0.005, midi, 0.9, 0.3); }

/** Starts song + marble sounds from song time `at`. `speed` slows or hurries the whole performance. */
export function start(song, track, at, voice, speed = 1) {
  stop(); wake(); rate = speed;
  const bus = new GainNode(ctx), ring = new GainNode(ctx), knock = new GainNode(ctx), bell = new GainNode(ctx);
  ring.gain.value = 1 - 0.4 * levels.keys; bell.connect(chime); bus.connect(music); bus.connect(wet); ring.connect(music); knock.connect(marble);
  const begin = ctx.currentTime + 0.05, clock = t => begin + (t - at) / rate;
  run = { song, track, voice, bus, ring, knock, bell, clock, begin, at, n: 0, h: 0, r: 0, view: at };
  const late = (list, key) => lastBefore(list, at - 1e-4, key) + 1;
  run.n = song.score ? late(song.score, 't') : 0; run.h = late(track.tiles, 't'); run.r = late(track.rails, 't0');
  if (song.buffer && at < song.buffer.duration) {
    run.src = new AudioBufferSourceNode(ctx, { buffer: song.buffer, playbackRate: rate });
    run.src.connect(ring); run.src.start(clock(Math.max(0, at)), Math.max(0, at));
  }
  pump();
}
export function stop() {
  if (!run) return;
  const { bus, ring, knock, bell } = run, t = ctx.currentTime;
  for (const g of [bus, ring, knock, bell]) { g.gain.setTargetAtTime(0, t, 0.012); setTimeout(() => g.disconnect(), 150); }
  run = null;
}
function pump() {
  if (!run || ctx.state !== 'running') return;
  const { song, track, clock, bus, knock, bell } = run, now = ctx.currentTime, ahead = document.hidden ? 1.4 : 0.35; // look further ahead when timers are throttled
  const until = run.at + (now + ahead - run.begin) * rate;
  const when = t => Math.max(now, clock(t));
  if (song.score) for (; run.n < song.score.length && song.score[run.n].t < until; run.n++) { const q = song.score[run.n]; strike(bus, q.voice ?? run.voice, when(q.t), q.midi, q.vel, q.dur / rate); }
  for (; run.h < track.tiles.length && track.tiles[run.h].t < until; run.h++) {
    const q = track.tiles[run.h];
    tick(knock, when(q.t), q.vel);
    // The marble plays the note itself. Slowing a recording lowers it like a record, so its keys go down with it.
    const midi = q.pitch + (q.tune ?? 0) + (song.buffer ? 12 * Math.log2(rate) : 0);
    if (song.buffer && run.voice === 'song') join(bell, when(q.t), q, midi, q.ring / rate); else if (!(q.tone < 0.3)) ping(bell, run.voice, when(q.t), midi, song.buffer ? q.vel : q.vel * 0.5);
  }
  for (; run.r < track.rails.length && track.rails[run.r].t0 < until; run.r++) rumble(knock, when(track.rails[run.r].t0), clock(track.rails[run.r].t1));
}
export const pause = () => ctx?.suspend();
export const resume = () => ctx?.resume();

/** Song time as it is heard right now, smoothed because the audio clock ticks in coarse steps. */
export function songTime(dt) {
  if (!run) return null;
  const heard = heardAt();
  if (ctx.state === 'running') run.view += dt * rate;
  const off = heard - run.view;
  // The audio clock ticks in coarse steps. Following it closely makes everything shiver, so small errors fade out slowly.
  run.view += Math.abs(off) > 0.09 ? off : off * (Math.abs(off) > 0.02 ? 0.08 : 1 - Math.exp(-dt * 1.5));
  return run.view;
}
const heardAt = () => run.at + (ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - run.begin) * rate;
export const drift = () => run ? heardAt() - run.view : 0;
