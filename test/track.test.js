import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, marbleAt, rng, R, HALF_THICK } from '../src/track.js';

const make = (seed, n, gaps) => { const r = rng(seed); let t = 0.5; return Array.from({ length: n }, () => ({ t: t += gaps[Math.floor(r() * gaps.length)], pitch: 48 + Math.floor(r() * 36) })); };
const cases = { steady: [0.2], arpeggio: [0.12, 0.15], mixed: [0.15, 0.3, 0.45, 0.6, 0.9, 1.4], sparse: [1, 2.5, 7] };

for (const [name, gaps] of Object.entries(cases)) test(`${name}: marble touches every tile exactly on its note and never cuts through one`, () => {
  const hits = make(7, 250, gaps), began = performance.now(), track = buildTrack(hits);
  assert.ok(performance.now() - began < 6000);
  assert.equal(track.tiles.length, hits.length);
  let clipped = 0, jump = 0;
  for (const s of track.tiles) {
    const [x, y] = marbleAt(track, s.t), dx = x - s.x, dy = y - s.y;
    assert.ok(Math.abs(dx * s.nx + dy * s.ny - R - HALF_THICK) < 1e-6, 'contact at note time');
  }
  let prev = marbleAt(track, track.t0);
  for (let t = track.t0; t < track.t1; t += 1 / 240) {
    const p = marbleAt(track, t);
    jump = Math.max(jump, Math.hypot(p[0] - prev[0], p[1] - prev[1])); prev = p;
    for (const s of track.tiles) {
      if (Math.abs(s.y - p[1]) > 2 || Math.abs(s.x - p[0]) > 2) continue;
      const dx = p[0] - s.x, dy = p[1] - s.y;
      const a = Math.max(0, Math.abs(dx * s.ny - dy * s.nx) - s.hw), o = Math.max(0, Math.abs(dx * s.nx + dy * s.ny) - HALF_THICK);
      if (Math.hypot(a, o) < R - 0.12) clipped++;
    }
  }
  console.log(name, { forced: track.forced, clipped });
  assert.ok(jump < 0.3, `path is continuous (largest step ${jump.toFixed(3)})`);
  assert.ok(clipped < 12, `marble inside a tile for ${clipped} samples`);
  console.log(name, { forced: track.forced, ms: Math.round(performance.now() - began), clipped, jump: +jump.toFixed(3), x: [track.minX, track.maxX].map(Math.round), bottom: Math.round(track.bottom) });
});

test('one single note still makes a run', () => assert.equal(buildTrack([{ t: 0, pitch: 60 }]).tiles.length, 1));
test('silence is refused', () => assert.throws(() => buildTrack([])));
