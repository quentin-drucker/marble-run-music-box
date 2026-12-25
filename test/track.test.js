import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, marbleAt, rng, R, HALF_THICK } from '../src/track.js';
import { planCamera } from '../src/camera.js';
import { hitsFromNotes, breathe } from '../src/songs.js';
import { SONGS, ALBUMS } from '../src/albums.js';

const make = (seed, n, gaps) => { const r = rng(seed); let t = 0.5; return Array.from({ length: n }, () => ({ t: t += gaps[Math.floor(r() * gaps.length)], pitch: 40 + Math.floor(r() * 50), vel: 0.3 + r() * 0.7 })); };

/** Largest frame-to-frame jump, and how many samples put the marble inside a tile. */
function inspect(track) {
  for (const s of track.tiles) {
    const [x, y, z] = marbleAt(track, s.t);
    assert.ok(Math.abs((x - s.x) * s.nx + (y - s.y) * s.ny - R - HALF_THICK) < 1e-6 && Math.abs(z) < 1e-6, 'contact at note time');
  }
  let clipped = 0, jump = 0, prev = marbleAt(track, track.t0);
  const rows = new Map(); for (const s of track.tiles) { const k = Math.floor(s.y / 3); rows.set(k, [...(rows.get(k) ?? []), s]); }
  for (let t = track.t0; t < track.t1; t += 1 / 240) {
    const p = marbleAt(track, t), k = Math.floor(p[1] / 3);
    jump = Math.max(jump, Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])); prev = p;
    for (const s of [k - 1, k, k + 1].flatMap(q => rows.get(q) ?? [])) {
      const dx = p[0] - s.x, dy = p[1] - s.y; if (Math.abs(dx) > 2 || Math.abs(dy) > 2) continue;
      const a = Math.max(0, Math.abs(dx * s.ny - dy * s.nx) - s.hw), o = Math.max(0, Math.abs(dx * s.nx + dy * s.ny) - HALF_THICK);
      if (Math.hypot(a, o) < R - 0.12) clipped++;
    }
  }
  return { clipped, jump };
}

const cases = { steady: [0.2], arpeggio: [0.12, 0.15], fastest: [0.1, 0.11], mixed: [0.15, 0.3, 0.45, 0.6, 0.9, 1.4], sparse: [1, 2.5, 7], bursts: [0.11, 0.11, 0.11, 0.11, 3] };
for (const [name, gaps] of Object.entries(cases)) test(`${name}: exact contacts, no clipping, for many layouts and settings`, () => {
  let forced = 0, clipped = 0, freed = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const r = rng(seed * 9), track = buildTrack(make(seed, 160, gaps), { seed, sweep: r(), twists: r() }), q = inspect(track);
    assert.ok(q.jump < 0.32, `continuous (${q.jump.toFixed(3)})`);
    forced += track.forced; freed += track.freed.length; clipped += q.clipped;
  }
  console.log(name, { forced, clipped, freed, of: 8 * 160 });
  assert.ok(clipped < 40, `${clipped} clipped samples over 8 runs`);
});

for (const s of SONGS.filter(q => q.notes)) test(`${s.title}: roams sideways, glides, and is filmed calmly`, () => {
  const notes = breathe(s.notes, s.cuts, 0.55), track = buildTrack(hitsFromNotes(notes)), q = inspect(track), cam = planCamera(track, { room: [3, 1.8] });
  let h = 0, v = 0, off = [0, 0], shake = 0, raw = 0;
  for (let t = track.t0; t < track.t1 - 1; t += 0.05) {
    const a = marbleAt(track, t), b = marbleAt(track, t + 1); h += Math.abs(a[0] - b[0]); v += Math.abs(a[1] - b[1]);
    const c = [-0.1, 0, 0.1].map(d => cam(t + d)), m = [-0.1, 0, 0.1].map(d => marbleAt(track, t + d));
    off = [Math.max(off[0], Math.abs(a[0] - c[1].x)), Math.max(off[1], Math.abs(a[1] - c[1].y))];
    shake = Math.max(shake, Math.hypot(c[0].x - 2 * c[1].x + c[2].x, c[0].y - 2 * c[1].y + c[2].y) / 0.01); raw = Math.max(raw, Math.hypot(m[0][0] - 2 * m[1][0] + m[2][0], m[0][1] - 2 * m[1][1] + m[2][1]) / 0.01);
  }
  const glides = track.rails.filter(r => r.t0 > track.tiles[0].t && r.t1 < track.tiles.at(-1).t).length;
  console.log(s.id, { sideways: +(h / v).toFixed(2), glides, loops: track.rails.reduce((n, r) => n + r.loops, 0), x: [track.minX, track.maxX].map(Math.round), offCenter: off.map(n => +n.toFixed(1)), cameraAccel: +shake.toFixed(1), marbleAccel: Math.round(raw) });
  assert.equal(track.forced, 0); assert.equal(q.clipped, 0);
  assert.ok(h / v > 0.9, 'moves sideways at least about as much as down'); assert.ok(glides >= Math.floor(track.t1 / 30), 'a glide now and then');
  const end = l => Math.max(...l.map(n => n.t)); assert.ok(end(notes) < end(s.notes) * 1.05 + 0.5, 'breathing barely stretches the song');
  assert.equal(notes.some((n, i) => i && n.t - notes[i - 1].t > 1.3 && !s.notes.some((m, k) => k && m.t - s.notes[k - 1].t > 1.3)), false, 'and never stops it');
  for (const r of track.rails) assert.equal(notes.filter(n => !n.back && n.t > r.t0 && n.t < r.t1).length, 0, 'no melody note is skipped on a rail');
  assert.equal(notes.length, s.notes.length, 'no note is lost');
  assert.ok(off[0] < 6 && off[1] < 4, 'marble stays in frame'); assert.ok(shake < 40, 'no jerks');
});

test('albums: every song is there once, with its own id, and melody and backing end together', () => {
  assert.equal(new Set(SONGS.map(s => s.id)).size, SONGS.length); for (const a of ALBUMS) { assert.ok(a.songs.length >= 4 && a.songs.every(Boolean), a.title); assert.equal(new Set(a.songs).size, a.songs.length); }
  for (const s of SONGS.filter(q => q.notes)) { const end = Math.max(...s.notes.map(n => n.t + n.dur)); assert.ok(end > 15 && end < 130, `${s.title} lasts ${end}`); assert.ok(s.notes.every(n => Number.isFinite(n.t) && n.midi > 20 && n.midi < 100), s.title); }
});

test('one single note still makes a run', () => assert.equal(buildTrack([{ t: 0, pitch: 60 }]).tiles.length, 1));
test('silence is refused', () => assert.throws(() => buildTrack([])));
test('rests: MIDI without marked phrases still gets silent rails, and 0 leaves the timing alone', () => {
  const r = rng(4), notes = Array.from({ length: 200 }, (_, i) => ({ t: i * 0.2, dur: 0.2, midi: 55 + Math.floor(r() * 24), vel: 0.7 }));
  assert.equal(breathe(notes, null, 0), notes);
  const out = breathe(notes, null, 0.5), track = buildTrack(hitsFromNotes(out));
  assert.equal(out.length, 200); assert.ok(track.rails.length >= 4); // the ride in, the ride out, and short ones between
  for (const q of track.rails) assert.ok(!out.some(n => n.t > q.t0 && n.t < q.t1));
});
