import test from 'node:test';
import assert from 'node:assert/strict';
import { midi, voice } from '../src/songs.js';
import { parseMidi } from '../src/midi.js';
import { analyze, pickHits, RATE } from '../src/listen.js';
import { buildTrack } from '../src/track.js';
import { readMood } from '../src/mood.js';

test('note names', () => { assert.equal(midi('A4'), 69); assert.equal(midi('Bb3'), 58); assert.throws(() => midi('H2')); assert.equal(voice('C4 - D4+F4:2').length, 3); });

test('MIDI: tempo change, running status, drums skipped', () => {
  const trk = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 0, 0x90, 60, 100, 96, 60, 0, 0, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 64, 100, 0, 0x99, 36, 100, 96, 0x80, 64, 0, 0, 0x90, 67, 90, 10, 67, 0, 0, 0xff, 0x2f, 0];
  const bytes = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, trk.length, ...trk];
  const notes = parseMidi(new Uint8Array(bytes).buffer);
  assert.deepEqual(notes.map(n => [n.midi, +n.t.toFixed(3)]), [[60, 0], [64, 0.5], [67, 1.5]]);
  assert.throws(() => parseMidi(new ArrayBuffer(20)), /could not be read/);
});

const pluck = (out, t, m, amp = 0.4) => { const f = 440 * 2 ** ((m - 69) / 12); for (let i = 0; i < RATE * 0.6; i++) { const k = Math.round(t * RATE) + i; if (k < out.length) for (let h = 1; h < 5; h++) out[k] += amp / h * Math.sin(2 * Math.PI * f * h * i / RATE) * Math.exp(-i / RATE * 5 * h) * Math.min(1, i / 60); } };

test('audio: finds plucked notes on time and at the right pitch', async () => {
  const x = new Float32Array(RATE * 12), truth = [];
  for (let i = 0; i < 30; i++) truth.push({ t: 0.7 + i * 0.33 + (i % 3) * 0.02, m: 55 + (i * 7) % 24 });
  truth.forEach(n => pluck(x, n.t, n.m));
  for (let i = 0; i < x.length; i++) x[i] += (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.004;
  const hits = pickHits(await analyze(x), 0.6);
  const matched = truth.filter(n => hits.some(h => Math.abs(h.t - n.t) < 0.025));
  const errors = truth.flatMap(n => hits.filter(h => Math.abs(h.t - n.t) < 0.05).map(h => h.t - n.t)), mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  const pitched = truth.filter(n => hits.some(h => Math.abs(h.t - n.t) < 0.05 && Math.abs(h.pitch - n.m) < 1));
  console.log({ hits: hits.length, matched: matched.length, pitched: pitched.length, meanErrorMs: +(mean * 1000).toFixed(1) });
  assert.ok(matched.length >= 28 && hits.length <= 33 && pitched.length >= 24 && Math.abs(mean) < 0.012);
});
test('audio: silence gives no hits', async () => assert.equal(pickHits(await analyze(new Float32Array(RATE * 2))).length, 0));

const N = RATE * 14, wave = f => Float32Array.from({ length: N }, (_, i) => f(i / RATE));
const white = () => Math.random() * 2 - 1;
const kinds = {
  'slow pad with no attacks': wave(t => 0.3 * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(t * 0.9)) + 0.2 * Math.sin(2 * Math.PI * 331 * t)),
  'one held tone': wave(t => 0.4 * Math.sin(2 * Math.PI * 440 * t)),
  'steady noise': wave(() => 0.3 * white()),
  'drums only': wave(t => white() * Math.exp(-(t % 0.5) * 30) * 0.8),
  'very quiet': wave(t => 0.002 * Math.sin(2 * Math.PI * 330 * t) * Math.exp(-(t % 0.6) * 6)),
  'clipped and loud': wave(t => Math.max(-1, Math.min(1, 6 * Math.sin(2 * Math.PI * (110 + 40 * Math.floor(t * 2 % 4)) * t) * Math.exp(-(t % 0.5) * 3)))),
  'speech-like': wave(t => 0.4 * Math.sin(2 * Math.PI * (120 + 30 * Math.sin(t * 3)) * t) * Math.max(0, Math.sin(t * 9) * Math.sin(t * 1.3))),
  'half a second': wave(t => 0.5 * Math.sin(2 * Math.PI * 500 * t) * Math.exp(-t * 8)).slice(0, RATE / 2),
};
for (const [name, x] of Object.entries(kinds)) test(`any audio: ${name}`, async () => {
  const heard = await analyze(x);
  for (const density of [0, 0.5, 1]) {
    const hits = pickHits(heard, density), track = buildTrack(hits);
    assert.ok(hits.length >= 1 && hits.every((h, i) => !i || h.t - hits[i - 1].t > 0.1), `${hits.length} hits`);
    assert.ok(track.segs.every(s => s.t1 >= s.t0)); if (density === 0.5) console.log(name, hits.length, 'hits, forced', track.forced);
  }
});

test('mood: key and energy', () => {
  const scale = (root, steps) => steps.map((s, i) => ({ t: i * 0.4, pitch: root + s, vel: 0.8, count: 1 }));
  assert.equal(readMood(scale(60, [0, 4, 7, 0, 4, 7, 5, 9, 0, 7, 11, 2, 7, 0, 4, 0]), 8).minor, false);
  assert.equal(readMood(scale(57, [0, 3, 7, 0, 3, 7, 5, 8, 0, 7, 11, 2, 7, 0, 3, 0]), 8).minor, true);
  const m = readMood([...Array(5)].map((_, i) => ({ t: i, pitch: 60, vel: 0.5 })).concat([...Array(60)].map((_, i) => ({ t: 10 + i * 0.12, pitch: 60, vel: 0.9 }))), 20);
  assert.ok(m.at(13).energy > 0.9 && m.at(2).energy < 0.3);
});

test('recordings: quiet beats inside a long gap get tiles, so no rail runs over them', async () => {
  // Loud notes 1.5 s apart with soft ones between: a low density would otherwise skip the soft ones.
  const x = wave(t => { const k = Math.floor(t / 0.5), a = k % 3 ? 0.09 : 0.8; return a * Math.sin(2 * Math.PI * (300 + 60 * (k % 5)) * t) * Math.exp(-(t % 0.5) * 9); });
  const track = buildTrack(pickHits(await analyze(x), 0)), inner = track.rails.slice(1).filter(r => r.t1 < 13);
  for (const r of inner) for (let b = 0.5; b < 13.5; b += 0.5) assert.ok(!(b > r.t0 + 0.06 && b < r.t1 - 0.06), `beat ${b} under rail ${r.t0.toFixed(2)}-${r.t1.toFixed(2)}`);
});

test('audio: keys stay in tune with the chord, even when the hits are drums', async () => {
  const x = new Float32Array(RATE * 12), chords = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
  for (let i = 0; i < x.length; i++) for (const m of chords[Math.floor(i / RATE / 3)]) x[i] += 0.12 * Math.sin(2 * Math.PI * 440 * 2 ** ((m + 12 - 69) / 12) * i / RATE);
  for (let t = 0.5; t < 11.9; t += 0.5) for (let i = 0; i < 2600; i++) x[Math.round(t * RATE) + i] += (Math.random() * 0.5 + 0.5 * Math.sin(i * 0.017)) * Math.exp(-i / 500);
  const hits = pickHits(await analyze(x)), clear = hits.filter(h => h.t % 3 < 2.7), good = clear.filter(h => chords[Math.floor(h.t / 3)].some(m => m % 12 === h.pitch % 12));
  assert.ok(clear.length > 12); assert.ok(good.length >= clear.length * 0.9, `${good.length} of ${clear.length} in the chord`);
});

test('audio: held, wavering chords get a key when they start, and none while they only ring', async () => {
  const len = 24, x = new Float32Array(len * RATE), chords = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64]], plucks = [9.5, 11, 13.5, 15];
  for (let c = 0; c < 6; c++) chords[c % 3].forEach((m, j) => { for (const off of [-0.06, 0.05]) for (let i = 0; i < 4 * RATE; i++) { const t = i / RATE, f = 440 * 2 ** ((m + off - 69) / 12); x[c * 4 * RATE + i] += 0.05 * Math.min(1, t / 0.02, (4 - t) / 0.1) * (1 + 0.15 * Math.sin(6.28 * (4 + j / 2) * t)) * (Math.sin(6.283 * f * t + j) + 0.4 * Math.sin(12.566 * f * t)); } });
  for (const p of plucks) for (let i = 0; i < 0.6 * RATE; i++) { const t = i / RATE; x[Math.round(p * RATE) + i] += 0.12 * Math.min(1, t / 0.004) * Math.exp(-5 * t) * Math.sin(6.283 * 784 * t); }
  let seed = 7; for (let i = 0; i < x.length; i++) { seed = seed * 16807 % 2147483647; x[i] += 0.004 * (seed / 1073741824 - 1); }
  const hits = pickHits(await analyze(x)), starts = [0, 4, 8, 12, 16, 20, ...plucks], near = (t, list) => list.some(q => Math.abs(q - t) < 0.12);
  for (const s of starts) assert.ok(near(s, hits.map(h => h.t)), `the note at ${s} s has a key`);
  const extra = hits.filter(h => !near(h.t, starts)); assert.ok(extra.length <= 1, `${extra.length} keys on nothing new: ${extra.map(h => h.t.toFixed(2))}`);
});

test('audio: keys follow a recording that is off standard pitch, through loud drums and a key change', async () => {
  const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67], [63, 66, 70], [59, 63, 66], [66, 70, 73]], bar = 2, x = new Float32Array(RATE * bar * 6);
  for (const cents of [35, -45]) {
    x.fill(0); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741824 - 1;
    chords.forEach((c, b) => c.forEach(m => { const f = 440 * 2 ** ((m + cents / 100 - 69) / 12); for (let i = 0; i < bar * RATE; i++) { const t = i / RATE; x[b * bar * RATE + i] += 0.05 * Math.min(1, t / 0.006, (bar - t) / 0.05) * Math.exp(-t) * (Math.sin(6.28318 * f * t) + 0.3 * Math.sin(12.56637 * f * t)); } }));
    for (let t = 0.5; t < bar * 6 - 0.3; t += 1) for (let i = 0; i < 4000; i++) x[Math.round(t * RATE) + i] += 0.35 * (0.7 * rnd() + 0.5 * Math.sin(6.28318 * 187 * i / RATE)) * Math.exp(-22 * i / RATE);
    const hits = pickHits(await analyze(x)), good = hits.filter(h => chords[Math.min(5, Math.floor((h.t + 0.05) / bar))].some(m => (m - h.pitch) % 12 === 0));
    assert.ok(hits.length >= 10); assert.ok(good.length >= hits.length * 0.9, `${good.length} of ${hits.length} fit the chord`);
    assert.ok(Math.abs(hits[0].tune * 100 - cents) < 6, `tuning ${hits[0].tune * 100} for ${cents}`);
  }
});

test('audio: drums with no notes in them give keys that knock instead of ringing', async () => {
  let seed = 9; const x = new Float32Array(RATE * 8); for (let t = 0.3; t < 7.6; t += 0.5) for (let i = 0; i < 4000; i++) { seed = seed * 16807 % 2147483647; x[Math.round(t * RATE) + i] += 0.5 * (seed / 1073741824 - 1) * Math.exp(-i / 700); }
  const hits = pickHits(await analyze(x)); assert.ok(hits.length > 10); assert.ok(hits.every(h => h.tone < 0.3), `${hits.map(h => h.tone.toFixed(2))}`);
});
