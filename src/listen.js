// Finds the notes and beats in recorded audio: spectral flux for "when", harmonic sum for "how high".
export const RATE = 22050;
const N = 1024, HOP = 256, BIG = 4096, LOW = 45, HIGH = 88;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = -2 * Math.PI / len;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(step * k), s = Math.sin(step * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}
const hann = n => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

/** Onset strength over the whole clip. `breathe` lets a page repaint between chunks. */
export async function analyze(x, breathe = async () => {}) {
  const win = hann(N), re = new Float32Array(N), im = new Float32Array(N), frames = Math.max(1, Math.ceil(x.length / HOP));
  const edges = [2]; // ~40 bands, evenly spaced to the ear
  while (edges.at(-1) < N / 2 - 1) edges.push(Math.min(N / 2 - 1, Math.max(edges.at(-1) + 1, Math.round(edges.at(-1) * 1.13))));
  const bands = edges.length - 1, flux = new Float32Array(frames);
  let prev = new Float32Array(bands), prev2 = new Float32Array(bands), cur = new Float32Array(bands), peak = 1e-9;
  for (let i = 0; i < x.length; i += 7) peak = Math.max(peak, Math.abs(x[i]));
  for (let f = 0; f < frames; f++) {
    const at = f * HOP - N / 2;
    for (let i = 0; i < N; i++) { re[i] = (x[at + i] || 0) / peak * win[i]; im[i] = 0; }
    fft(re, im);
    let sum = 0;
    for (let b = 0; b < bands; b++) {
      let e = 0;
      for (let k = edges[b]; k < edges[b + 1]; k++) e += Math.hypot(re[k], im[k]);
      cur[b] = Math.log1p(4 * e / (edges[b + 1] - edges[b]));
      if (f > 1) sum += Math.max(0, cur[b] - Math.max(prev[b], prev2[b] * 0.9));
    }
    flux[f] = sum / bands;
    [prev2, prev, cur] = [prev, cur, prev2];
    if (f % 400 === 399) await breathe(f / frames);
  }
  return { x, peak, flux };
}

/**
 * Hits for any recording: only moments where a new note or beat really starts, so a held chord becomes a rail.
 * Music without clear attacks (pads, choirs, wind) gets a softer search, and if even that finds little, tiles go
 * wherever the sound swells most. Only true silence comes back empty.
 */
export function pickHits(heard, density = 0.5) {
  const length = heard.x.length / RATE, enough = Math.max(1, length / 12);
  let hits = fill(onsets(heard, density, 1), heard, density);
  for (const ease of [0.6, 0.3]) if (hits.length < enough) hits = onsets(heard, 1, ease);
  if (hits.length < enough) {
    const every = Math.round(RATE / HOP * (2.4 - 1.4 * density)), swells = [];
    if (heard.peak < 1e-4) return [];
    for (let a = 0; a < heard.flux.length; a += every) {
      let top = a; for (let i = a; i < Math.min(heard.flux.length, a + every); i++) if (heard.flux[i] > heard.flux[top]) top = i;
      if (heard.flux[top] > 0 && top * HOP / RATE - (swells.at(-1)?.t ?? -9) > 0.3) swells.push({ t: top * HOP / RATE, s: heard.flux[top] });
    }
    if (swells.length > hits.length) hits = name(heard, swells, Math.max(...swells.map(o => o.s)));
  }
  return hits;
}

/** A long gap becomes a rail, and nothing new should start on a rail. If softer notes do start in there, give them tiles too. */
function fill(hits, heard, density) {
  if (density >= 1 || !hits.length) return hits;
  const spare = onsets(heard, 1, 1, density).sort((a, b) => b.vel - a.vel), out = [...hits];
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i].t, b = out[i + 1].t; if (b - a < 0.75) continue;
    const s = spare.find(h => h.t > a + 0.25 && h.t < b - 0.25); if (s) out.splice(i-- + 1, 0, s);
  }
  return out;
}

function onsets(heard, density, ease, strict = density) {
  const { flux } = heard;
  const fps = RATE / HOP, wide = Math.round(fps * 0.5), n = flux.length;
  const total = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) total[i + 1] = total[i] + flux[i];
  const loud = [...flux].sort((a, b) => a - b)[Math.floor(n * 0.995)] || 0;
  if (loud < 1e-4) return [];
  const floor = loud * (0.28 - 0.24 * density) * ease, lift = 1 + (1.4 - 1.2 * density) * ease, minGap = 0.3 - 0.18 * density;
  const found = [];
  for (let i = 1; i < n - 1; i++) {
    if (flux[i] < flux[i - 1] || flux[i] <= flux[i + 1] || flux[i] < floor) continue;
    const a = Math.max(0, i - wide), b = Math.min(n, i + wide + 1);
    if (flux[i] < (total[b] - total[a]) / (b - a) * lift) continue;
    const l = flux[i - 1], c = flux[i], r = flux[i + 1], bend = (l - r) / (2 * (l - 2 * c + r) || 1);
    found.push({ t: (i + bend) / fps, s: c });
  }
  // Strongest first, so a weak neighbor never pushes out a real beat.
  const keep = [];
  const taken = new Set(), slot = t => Math.floor(t / minGap);
  for (const o of found.sort((a, b) => b.s - a.s)) {
    const k = slot(o.t);
    if ([k - 1, k, k + 1].some(q => taken.has(q) && keep.some(h => slot(h.t) === q && Math.abs(h.t - o.t) < minGap))) continue;
    keep.push(o); taken.add(k);
  }
  keep.sort((a, b) => a.t - b.t);
  return name(heard, keep, loud, (1.3 - 0.6 * strict) * ease);
}

/**
 * Gives each onset its strongest new pitch. With `proof`, drops the ones where nothing new starts: a held chord
 * shimmers and a record crackles all the time, but a real note rises well above what was sounding, or bursts.
 */
function name({ x, peak }, keep, loud, proof = 0) {
  const win = hann(BIG), re = new Float32Array(BIG), im = new Float32Array(BIG);
  const spectrum = start => {
    for (let i = 0; i < BIG; i++) { re[i] = (x[start + i] || 0) / peak * win[i]; im[i] = 0; }
    fft(re, im);
    return Float32Array.from({ length: BIG / 2 }, (_, k) => Math.sqrt(Math.hypot(re[k], im[k])));
  };
  const found = keep.flatMap(o => {
    const at = Math.round(o.t * RATE), now = spectrum(at), before = spectrum(at - BIG);
    if (proof) {
      let all = 1e-9, risen = 0;
      for (let k = 8; k < BIG / 2 - 1; k++) { const e = now[k] ** 2; all += e; risen += Math.max(0, e - 3 * Math.max(before[k - 1], before[k], before[k + 1]) ** 2); }
      if (risen / all / 0.24 + o.s / loud / 0.72 < proof) return []; // measured: ringing chords reach 0.93, the softest clear notes start near 1.75
    }
    let best = 60, top = -1;
    for (let m = LOW; m <= HIGH; m++) {
      let sum = 0; const f0 = 440 * 2 ** ((m - 69) / 12) * BIG / RATE;
      for (let h = 1, w = 1; h <= 5; h++, w *= 0.7) {
        const k = Math.round(f0 * h);
        if (k < BIG / 2 - 1) sum += w * Math.max(0, Math.max(now[k - 1], now[k], now[k + 1]) - 0.6 * Math.max(before[k - 1], before[k], before[k + 1]));
      }
      if (sum > top) { top = sum; best = m; }
    }
    const chroma = new Float32Array(12); // which of the twelve notes are sounding, whatever their octave
    for (let k = Math.ceil(130 * BIG / RATE); k < 2100 * BIG / RATE; k++) {
      if (now[k] <= now[k - 1] || now[k] < now[k + 1]) continue;
      const bend = (now[k - 1] - now[k + 1]) / (2 * (now[k - 1] - 2 * now[k] + now[k + 1]) || 1);
      chroma[Math.round(69 + 12 * Math.log2((k + bend) * RATE / BIG / 440)) % 12] += now[k] ** 2;
    }
    return { t: o.t, pitch: best, vel: Math.min(1, 0.35 + 0.65 * o.s / loud), count: 1, chroma };
  });
  return inTune(found);
}

/** The keys sound along with the recording, so each one must fit it: a note that is sounding right then, in the song's key. */
function inTune(hits) {
  const all = new Float32Array(12), MAJOR = [0, 2, 4, 5, 7, 9, 11];
  for (const h of hits) { const top = Math.max(...h.chroma) || 1; h.chroma.forEach((v, i) => { all[i] += v / top; }); }
  const fit = r => MAJOR.reduce((s, d) => s + all[(r + d) % 12], 0), root = [...all.keys()].reduce((a, b) => fit(b) > fit(a) ? b : a), scale = new Set(MAJOR.map(d => (root + d) % 12));
  return hits.map(({ chroma, ...h }) => {
    const score = m => chroma[m % 12] * (scale.has(m % 12) ? 1 : 0.35), top = Math.max(...Array.from({ length: 12 }, (_, i) => score(i)));
    if (top > 0 && score(h.pitch) < top * 0.5) for (let d = 1; d <= 6; d++) { const m = [h.pitch + d, h.pitch - d].filter(q => score(q) >= top * 0.5).sort((a, b) => score(b) - score(a))[0]; if (m) { h.pitch = m; break; } }
    return h;
  });
}
