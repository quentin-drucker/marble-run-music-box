// Turns a list of timed hits into a marble run. Pure math: no three.js, no DOM.
// Every flight is an exact ballistic arc that starts on one tile and ends on the next
// at the moment its note sounds, so picture and sound cannot drift apart.

export const G = 58;            // gravity, units/s²
export const R = 0.5;           // marble radius
export const HALF_THICK = 0.25;  // tile half thickness
const STEP = 1 / 120;           // rail sampling
const CELL = 4;                 // spatial hash cell

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flyAt = (s, u) => [s.p[0] + s.v[0] * u, s.p[1] + s.v[1] * u - 0.5 * G * u * u];
const fly = (t0, t1, p, v) => ({ kind: 'fly', t0, t1, p, v });
const flyEnd = s => { const u = s.t1 - s.t0; return { p: flyAt(s, u), v: [s.v[0], s.v[1] - G * u] }; };

/** Roll along a rail that starts tangent to the marble's motion and curls out to a gentle wave. */
function roll(t0, dur, p, v, side, phase) {
  const n = Math.max(2, Math.round(dur / STEP)), h = dur / n;
  let speed = Math.max(0.4, Math.hypot(v[0], v[1])), a = Math.atan2(v[1], v[0] * side), [x, y] = p;
  const pts = [[x, y]];
  for (let i = 1; i <= n; i++) {
    const t = i * h;
    const want = dur - t < 0.35 ? 0.35 : dur < 0.7 ? -0.05 : -0.16 + 0.24 * Math.sin(t * 2.6 + phase); // short ones are a simple bowl
    const turn = Math.max(1.2, speed) * h / 2.3;
    a += Math.max(-turn, Math.min(turn, want - a));
    speed = Math.max(2.5, speed + (-G * 0.25 * Math.sin(a) - 1.5 * (speed - 7.5)) * h);
    x += side * Math.cos(a) * speed * h;
    y += Math.sin(a) * speed * h;
    pts.push([x, y]);
  }
  return { seg: { kind: 'rail', t0, t1: t0 + dur, pts, side }, p: [x, y], v: [side * Math.cos(a) * speed, Math.sin(a) * speed] };
}

const segAt = (s, t) => {
  if (s.kind === 'fly') return flyAt(s, t - s.t0);
  const f = Math.max(0, Math.min(1, (t - s.t0) / (s.t1 - s.t0))) * (s.pts.length - 1), i = Math.min(s.pts.length - 2, Math.floor(f)), k = f - i;
  const a = s.pts[i], b = s.pts[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
};

/** Distance from a point to a solid: a tile (box) or a rail bead (disc). */
function gap(s, x, y) {
  const dx = x - s.x, dy = y - s.y;
  if (!s.hw) return Math.hypot(dx, dy) - 0.12;
  const along = Math.abs(dx * s.ny - dy * s.nx) - s.hw, out = Math.abs(dx * s.nx + dy * s.ny) - HALF_THICK;
  return Math.hypot(Math.max(0, along), Math.max(0, out)) + Math.min(0, Math.max(along, out));
}

/** Last-in first-out spatial hash, so backtracking can undo cheaply. */
class Hash {
  map = new Map(); log = [];
  key(x, y) { return (Math.floor(x / CELL) + 50000) * 100000 + Math.floor(y / CELL) + 50000; }
  add(o) { const k = this.key(o.x, o.y); let c = this.map.get(k); if (!c) this.map.set(k, c = []); c.push(o); this.log.push(c); }
  undo(mark) { while (this.log.length > mark) this.log.pop().pop(); }
  // Cells are wider than any reach we ask for, so the 3x3 block is enough.
  some(x, y, test) {
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
      const c = this.map.get(this.key(x + i * CELL, y + j * CELL));
      if (c) for (const o of c) if (test(o)) return true;
    }
    return false;
  }
}

export const tileHalfWidth = pitch => 0.86 - 0.3 * Math.max(0, Math.min(1, (pitch - 45) / 45));

/** hits: [{t, pitch}] sorted, at least ~0.1 s apart. Returns the whole run. */
export function buildTrack(hits, { seed = 1, width = 7 } = {}) {
  if (!hits.length) throw new Error('No notes to build a track from');
  let best;
  for (let k = 0; k < 6 && best?.forced !== 0; k++) { // an unlucky corner: start over with other dice
    const run = attempt(hits, seed + k * 101, width, best?.forced);
    if (run && (!best || run.forced < best.forced)) best = run;
  }
  return best;
}

function attempt(hits, seed, width, beat = Infinity) {
  const rand = rng(seed), solids = new Hash(), air = new Hash();
  const lead = Math.max(1.7, 1.7 - hits[0].t);
  const t0 = hits[0].t - lead;

  const samples = segs => {
    const out = [];
    for (const s of segs) {
      const n = Math.max(3, Math.ceil((s.t1 - s.t0) / 0.022));
      for (let i = 0; i <= n; i++) { const t = s.t0 + (s.t1 - s.t0) * i / n, p = segAt(s, t); out.push({ x: p[0], y: p[1], t }); }
    }
    return out;
  };
  const beads = segs => segs.filter(s => s.kind === 'rail').flatMap(s => {
    const out = [];
    for (let i = 0; i < s.pts.length; i += 4) {
      const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(s.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      out.push({ x: s.pts[i][0] + s.side * (b[1] - a[1]) / l * R, y: s.pts[i][1] - s.side * (b[0] - a[0]) / l * R, t: s.t0 });
    }
    return out;
  });

  /** All ways to leave hit i (or the start, i = -1) and arrive at hit i + 1. */
  function options(i, at) {
    const from = i < 0 ? t0 : hits[i].t, last = i === hits.length - 1;
    const to = last ? from + 0.62 : hits[i + 1].t, dt = to - from, out = [];
    const rise = i >= 0 && !last ? Math.max(-1, Math.min(1, (hits[i + 1].pitch - hits[i].pitch) / 7)) : 0;
    const push = (segs, v, bias) => {
      const end = flyEnd(segs.at(-1));
      let nx = 0, ny = 1, score = bias + rand() * 0.7;
      if (i >= 0) {
        nx = v[0] - at.v[0]; ny = v[1] - at.v[1];
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const si = Math.hypot(...at.v), so = Math.hypot(...v);
        // The marble has to arrive at and leave from the front of the tile.
        if (ny < -0.05 || nx * at.v[0] + ny * at.v[1] > -0.22 * si || nx * v[0] + ny * v[1] < 0.22 * so) return;
        score += (1 - ny) * 1.9 * Math.min(1, Math.max(0.1, (dt - 0.1) / 0.09)) + Math.abs(Math.log(so / si)) * 0.7;
      }
      const over = Math.max(0, Math.abs(end.p[0]) - width / 2);
      if (i >= 0) score += Math.max(0, end.p[1] - at.p[1]) * 0.4; // the run heads downhill
      out.push({ segs, end, nx, ny, score: score + over * 0.45 });
    };
    if (i < 0) {
      for (const side of [1, -1]) for (const f of [0.26, 0.2, 0.32]) {
        const r = roll(t0, dt - f, at.p, [0.4 * side, -0.12], side, 1.2);
        push([r.seg, fly(to - f, to, r.p, r.v)], r.v, side < 0 ? 0.5 : 0);
      }
      return out;
    }
    if (dt < 0.85) {
      const L = Math.min(5, 2.45 + 2.9 * dt);
      for (const side of [1, -1]) for (const k of [1, 1.22, 0.86, 1.5, 1.9]) for (let a = -84; a <= 12; a += 8) {
        const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
        const v = [side * c * L * k / dt, s * L * k / dt + 0.5 * G * dt];
        push([fly(from, to, at.p, v)], v,
          (side * at.p[0] > 2 ? 0.7 : 0) +
          // Fast notes leave gravity no time to turn the marble, so those tiles must send it back the other way.
          (side * at.v[0] > 0 ? 1.4 * Math.min(1, Math.max(0, (0.24 - dt) / 0.07)) : 0) + Math.abs(a + 38 - 18 * rise) * 0.017 + Math.abs(k - 1) * 0.8 + (dt > 0.6 ? 1.6 : 0));
      }
    }
    if (dt > 0.56 && !last) {
      for (const side of [1, -1]) for (const f1 of [0.24, 0.32, 0.18]) for (const f2 of [0.2, 0.15, 0.27]) for (const vx of [4, 6]) for (const vy of [1, 4, -2]) {
        const dur = dt - f1 - f2;
        if (dur < 0.16) continue;
        const v = [side * vx, vy], a = fly(from, from + f1, at.p, v), e = flyEnd(a), r = roll(a.t1, dur, e.p, e.v, side, i * 1.7);
        push([a, r.seg, fly(to - f2, to, r.p, r.v)], v, (side * at.v[0] > 0 ? 0.7 : 0) + (side * at.p[0] > 0 ? 0.8 : 0) + (dt < 0.7 ? 0.5 : 0));
      }
    }
    return out;
  }

  /** How many things this option bumps into; 0 means clean. */
  function bumps(i, at, o, limit) {
    let n = 0;
    const tile = i >= 0 ? { x: at.p[0] - o.nx * (R + HALF_THICK), y: at.p[1] - o.ny * (R + HALF_THICK), nx: o.nx, ny: o.ny, hw: tileHalfWidth(hits[i].pitch), t: hits[i].t } : null;
    o.tile = tile; o.path = samples(o.segs); o.beads = beads(o.segs);
    if (tile) {
      for (const k of [-1, -0.5, 0, 0.5, 1]) {
        const x = tile.x + tile.ny * tile.hw * k, y = tile.y - tile.nx * tile.hw * k;
        if (solids.some(x, y, s => gap(s, x, y) < HALF_THICK + 0.18)) n++;
      }
      if (air.some(tile.x, tile.y, s => gap(tile, s.x, s.y) < (tile.t - s.t < 0.12 ? R - 0.08 : R + 0.1))) n += 2;
      if (o.path.some(s => gap(tile, s.x, s.y) < R - 0.08)) n += 2;
      if (o.beads.some(b => gap(tile, b.x, b.y) < 0.2)) n++;
    }
    if (n > limit) return n;
    for (const s of o.path) if (solids.some(s.x, s.y, q => gap(q, s.x, s.y) < R + 0.12)) { if (++n > limit) return n; }
    for (const b of o.beads) if (air.some(b.x, b.y, q => Math.hypot(q.x - b.x, q.y - b.y) < R + 0.2)) { if (++n > limit) return n; }
    const e = o.end.p, room = s => gap(s, e[0], e[1]) < 1.15;
    if (solids.some(e[0], e[1], room) || (tile && room(tile)) || o.beads.some(b => gap(b, e[0], e[1]) < 0.75)) n++;
    return n;
  }

  const frames = [], chosen = [];
  let i = -1, budget = 80, deepest = -1, forced = 0, stuck = 0;
  const spot = () => chosen.length ? chosen.at(-1).end : { p: [-3, 0], v: [0, 0] };
  while (i < hits.length) {
    if (forced >= beat) return null; // already no better than an earlier try
    let f = frames[i + 1];
    if (!f) f = frames[i + 1] = { opts: options(i, spot()).sort((a, b) => a.score - b.score), k: 0, best: null, a: solids.log.length, b: air.log.length };
    let pick = null;
    while (f.k < f.opts.length && !pick) {
      const o = f.opts[f.k++], n = bumps(i, spot(), o, f.best ? f.best.n : 99);
      if (n === 0) pick = o;
      if (!f.best || n < f.best.n) f.best = { o, n };
    }
    if (!pick && (budget-- <= 0 || i < 0)) {
      // Out of patience: take the least bad way through rather than fail.
      pick = f.best?.o; forced++;
      if (!pick) { // nothing geometrically valid at all: a plain upward bounce always is
        const at = spot(), dt = (i < hits.length - 1 ? hits[i + 1].t : hits[i].t + 0.62) - hits[i].t;
        const v = [at.v[0] > 0 ? -5 : 5, Math.max(2, 0.5 * G * dt - 2.5 / dt)], l = Math.hypot(v[0] - at.v[0], v[1] - at.v[1]);
        pick = { segs: [fly(hits[i].t, hits[i].t + dt, at.p, v)], nx: (v[0] - at.v[0]) / l, ny: (v[1] - at.v[1]) / l };
        pick.end = flyEnd(pick.segs[0]); f.opts.push(pick);
        bumps(i, at, pick, 99);
      }
    }
    if (pick) {
      if (pick.tile) solids.add(pick.tile);
      pick.beads.forEach(b => solids.add(b)); pick.path.forEach(p => air.add(p));
      chosen.push(pick); i++;
      if (i > deepest) { deepest = i; stuck = 0; budget = Math.min(80, budget + 8); } // progress earns back patience
    } else {
      // Dead end. Back up one tile, then further each time we get stuck in the same spot.
      for (let back = Math.min(i + 1, 1 + (stuck++ >> 2)); back > 0; back--) { frames.pop(); chosen.pop(); i--; }
      solids.undo(frames[i + 1].a); air.undo(frames[i + 1].b);
    }
  }

  const segs = chosen.flatMap(c => c.segs);
  const tiles = hits.map((h, k) => ({ ...h, ...chosen[k + 1].tile, t: h.t }));
  const xs = chosen.flatMap(c => c.path.map(p => p.x));
  const end = chosen.at(-1).end.p;
  return { forced, segs, tiles, rails: segs.filter(s => s.kind === 'rail'), start: segs[0].pts[0], end, t0, t1: segs.at(-1).t1, minX: Math.min(...minmax(xs)), maxX: Math.max(...minmax(xs)), bottom: end[1] };
}
const minmax = a => a.reduce((m, x) => [Math.min(m[0], x), Math.max(m[1], x)], [Infinity, -Infinity]);

/** Index of the last item whose `key` is <= t. */
export function lastBefore(list, t, key = 't') {
  let lo = 0, hi = list.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m][key] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

/** Where the marble is at song time t. */
export function marbleAt(track, t) {
  if (t <= track.t0) return track.start;
  if (t >= track.t1) return track.end;
  return segAt(track.segs[lastBefore(track.segs, t, 't0')], t);
}
