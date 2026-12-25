// The camera's whole path is worked out before the song starts, so it can be calm without ever falling behind.
import { marbleAt } from './track.js';

const HZ = 30;
/** Averages a signal with a bell curve sigma seconds wide. */
function calmed(a, sigma) {
  // Three box blurs are indistinguishable from a bell curve and take the same time at any width.
  const w = Math.max(1, Math.round(sigma * HZ * 0.98)); let x = a;
  for (let pass = 0; pass < 3; pass++) {
    const y = new Float64Array(x.length); let sum = 0;
    const at = i => x[Math.max(0, Math.min(x.length - 1, i))];
    for (let i = -w; i <= w; i++) sum += at(i);
    for (let i = 0; i < x.length; i++) { y[i] = sum / (2 * w + 1); sum += at(i + w + 1) - at(i - w); }
    x = y;
  }
  return x;
}

/** calm 0..1. Returns at(t) -> {x, y, dist, lean} for any time from `from` to the end. */
export function planCamera(track, { calm = 0.7, room = [3.6, 3], from = track.t0, until = track.t1 + 1, before = null } = {}) {
  const n = Math.ceil((until - from) * HZ) + 1, xs = new Float64Array(n), ys = new Float64Array(n), sigma = 0.3 + calm * 0.95;
  for (let i = 0; i < n; i++) { const t = from + i / HZ, p = (t < track.t0 && before ? before(t) : marbleAt(track, t)); xs[i] = p[0]; ys[i] = p[1]; }
  let x = calmed(xs, sigma), y = calmed(ys, sigma);
  // On long fast runs the average could trail off; ease back just enough to keep the marble in frame.
  const hold = (raw, slow, room) => { const over = slow.map((v, i) => { const d = raw[i] - v; return Math.sign(d) * Math.max(0, Math.abs(d) - room); }), fix = calmed(over, sigma * 0.65); return slow.map((v, i) => v + fix[i] * 1.3); };
  for (let k = 0; k < 8; k++) { x = hold(xs, x, room[0]); y = hold(ys, y, room[1]); }
  x = calmed(x, 0.25); y = calmed(y, 0.25); // the easing back must not be felt either
  // Pull back a little where the marble covers a lot of ground.
  const pace = new Float64Array(n); for (let i = 1; i < n; i++) pace[i] = Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) * HZ;
  const dist = calmed(pace.map(v => Math.min(1, v / 14)), 1.3), drift = calmed(x.map((v, i) => i ? (v - x[i - 1]) * HZ : 0), 1);
  const read = (a, f) => { const i = Math.max(0, Math.min(n - 2, Math.floor(f))), k = Math.max(0, Math.min(1, f - i)); return a[i] + (a[i + 1] - a[i]) * k; };
  return t => { const f = (t - from) * HZ; return { x: read(x, f), y: read(y, f), dist: read(dist, f), lean: Math.max(-1, Math.min(1, read(drift, f) / 12)) }; };
}
