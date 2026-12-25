// Reads the feel of a song from its hits: how busy each moment is, and whether it leans major or minor.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const like = (a, b) => { const m = v => v.reduce((x, y) => x + y) / 12, p = m(a), q = m(b); let n = 0, d = 0, e = 0; for (let i = 0; i < 12; i++) { n += (a[i] - p) * (b[i] - q); d += (a[i] - p) ** 2; e += (b[i] - q) ** 2; } return n / Math.sqrt(d * e || 1); };

export function readMood(hits, end) {
  const HZ = 4, n = Math.max(2, Math.ceil(end * HZ) + 1), busy = new Float64Array(n), tally = Array(12).fill(0);
  for (const h of hits) {
    tally[((h.pitch % 12) + 12) % 12] += h.vel;
    const c = h.t * HZ, w = 2.2 * HZ;
    for (let i = Math.max(0, Math.ceil(c - w)); i <= Math.min(n - 1, c + w); i++) busy[i] += (h.vel ** 1.5) * (0.6 + 0.2 * (h.count ?? 1)) * Math.cos((i - c) / w * Math.PI / 2) ** 2;
  }
  const sorted = [...busy].sort((a, b) => a - b), lo = sorted[Math.floor(n * 0.08)], hi = sorted[Math.floor(n * 0.95)], range = Math.max(hi - lo, hi * 0.25, 1e-6);
  let best = -2, minor = false;
  for (let k = 0; k < 12; k++) { const turned = tally.map((_, i) => tally[(i + k) % 12]), a = like(turned, MAJOR), b = like(turned, MINOR); if (a > best) { best = a; minor = false; } if (b > best) { best = b; minor = true; } }
  const days = Math.max(1, Math.round(end / 110)); // long songs see several evenings
  return {
    minor,
    /** energy 0..1, and day: 0 morning .. 0.5 midnight .. 1 morning again */
    at(t) {
      const f = Math.max(0, Math.min(n - 1.001, t * HZ)), i = Math.floor(f), e = busy[i] + (busy[i + 1] - busy[i]) * (f - i);
      return { energy: Math.max(0, Math.min(1, (e - lo) / range)), day: t <= 0 ? 0 : t >= end ? 1 : (t / end * days) % 1 };
    },
  };
}
