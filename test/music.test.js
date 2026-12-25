import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, hitsFromNotes, midi, voice } from '../src/songs.js';
import { parseMidi } from '../src/midi.js';
import { analyze, pickHits, RATE } from '../src/listen.js';
import { buildTrack } from '../src/track.js';

test('note names', () => { assert.equal(midi('A4'), 69); assert.equal(midi('Bb3'), 58); assert.throws(() => midi('H2')); assert.equal(voice('C4 - D4+F4:2').length, 3); });

for (const s of SONGS) test(`${s.title} builds a clean run`, () => {
  const hits = hitsFromNotes(s.notes), track = buildTrack(hits);
  assert.equal(track.forced, 0);
  assert.ok(track.t1 > 20 && track.t1 < 120, `${track.t1}`);
  // Both hands end together, so no voice was typed a beat short.
  console.log(s.id, { hits: hits.length, seconds: Math.round(track.t1), x: [track.minX, track.maxX].map(Math.round) });
});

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
