// The built-in songs. All melodies are public domain, typed in here by hand; "Bubble Grotto Waltz" is original.
// Notation: NOTE[:length], "-" is a rest, "+" joins a chord. Lengths are in grid units.

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/** Reads one voice into [{at, len, midi, vel}] in grid units. */
export function voice(text, vel = 0.8, shift = 0, from = 0) {
  let at = from; const out = [];
  for (const tok of text.split(/[\s|]+/).filter(Boolean)) {
    const [name, len = '1'] = tok.split(':');
    if (name !== '-') for (const n of name.split('+')) out.push({ at, len: Number(len), midi: midi(n) + shift, vel });
    at += Number(len);
  }
  out.length_ = at;
  return out;
}
export const lengthOf = text => voice(text).length_;
const times = (n, s) => Array(n).fill(s).join(' ');

/** unit: seconds per grid unit, or [first, last] to speed up along the way. */
function song(meta, unit, voices) {
  const all = voices.flat().sort((a, b) => a.at - b.at), [a, b] = Array.isArray(unit) ? unit : [unit, unit];
  const total = Math.max(...all.map(n => n.at + n.len));
  const time = u => a * u + (b - a) * u * u / (2 * total);
  return { ...meta, notes: all.map(n => ({ t: time(n.at), dur: time(n.at + n.len) - time(n.at), midi: n.midi, vel: n.vel })) };
}

// ---- Für Elise (sixteenths, 6 to a bar)
const eliseA = 'E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 G#4 B4 | C5:2 - E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 C5 B4';
const eliseALeft = '-:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3 | A2 E3 A3 -:3 | -:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3';
const eliseEnd = 'A4:2 -:2 E5 D#5', eliseTurn = 'A4:2 - B4 C5 D5';
const eliseB = 'E5:3 G4 F5 E5 | D5:3 F4 E5 D5 | C5:3 E4 D5 C5 | B4:2 E4 E5:2 E4 | E5 E6:2 D#5 E5 D#5 | E5 D#5 E5 D#5 E5 D#5';
const eliseBLeft = 'C3 G3 C4 -:3 | G2 G3 B3 -:3 | A2 E3 A3 -:3 | E2 E3 -:4 | -:6 | -:6';
const bar = 'A2 E3 A3 -:3';

// ---- Canon in D (sixteenths, 8 to a chord)
const canonChords = ['D3 A3 D4 F#4', 'A2 E3 A3 C#4', 'B2 F#3 B3 D4', 'F#2 C#3 F#3 A3', 'G2 D3 G3 B3', 'D3 A3 D4 F#4', 'G2 D3 G3 B3', 'A2 E3 A3 C#4'];
const canonBass = canonChords.map(c => c.replace(/(\S+)/g, '$1:2')).join(' ');
const canon = [
  'F#5:8 E5:8 D5:8 C#5:8 B4:8 A4:8 B4:8 C#5:8',
  'D5:2 F#5:2 A5:2 G5:2 F#5:2 D5:2 F#5:2 E5:2 | D5:2 B4:2 D5:2 A5:2 G5:2 B5:2 A5:2 G5:2 | F#5:2 D5:2 E5:2 C#6:2 D6:2 F#6:2 A6:2 A5:2 | B5:2 G5:2 A5:2 F#5:2 D5:2 D6:2 D6:3 C#6:1',
  'A5:2 F#5 G5 A5:2 F#5 G5 | A5 A4 B4 C#5 D5 E5 F#5 G5 | F#5:2 D5 E5 F#5:2 F#4 G4 | A4 B4 A4 G4 A4 F#4 G4 A4 | G4:2 B4 A4 G4:2 F#4 E4 | F#4 E4 D4 E4 F#4 G4 A4 B4 | G4:2 B4 A4 B4:2 C#5 D5 | A4 B4 C#5 D5 E5 F#5 G5 A5',
  'D6+F#5:8 C#6+E5:8 B5+D5:8 A5+C#5:8 G5+B4:8 F#5+A4:8 G5+B4:8 A5+C#5:8',
].join(' ');

// ---- In the Hall of the Mountain King (eighths, 8 to a bar)
const hallA = 'B3 C#4 D4 E4 F#4 D4 F#4:2 | F4 C#4 F4:2 E4 C4 E4:2 | B3 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:4';
const hallB = 'F#4 G#4 A#4 B4 C#5 A#4 C#5:2 | D5 A#4 D5:2 C#5 A#4 C#5:2 | F#4 G#4 A#4 B4 C#5 A#4 C#5:2 | D5 A#4 D5:2 C#5:4';
const hallBassA = times(2, 'B2:2 F#3:2 B2:2 F#3:2 | B2:2 F#3:2 C3:2 G3:2').replace(/C3:2 G3:2$/, 'D3:2 A3:2');
const hallBassB = times(4, 'F#2:2 C#3:2 F#2:2 C#3:2');
const hallSong = [hallA, hallB, hallA].join(' '), hallBass = [hallBassA, hallBassB, hallBassA].join(' ');

// ---- Carol of the Bells: the four-note bell motif, in our own small arrangement (eighths, 6 to a bar)
const bell = 'Bb5:2 A5 Bb5 G5:2', bellLow = 'Bb4:2 A4 Bb4 G4:2', bellHigh = 'D6:2 C6 D6 Bb5:2';
const carolTop = [times(4, bell), times(8, bell), times(4, bellHigh), times(4, bell), times(2, 'G5 A5 Bb5 C6 D6 Bb5 | C6 Bb5 A5 G5 F#5 D5'), times(4, bell), 'Bb5:2 A5 Bb5 G5:6'].join(' ');
const carolBass = ['-:24', 'G3:6 F3:6 Eb3:6 D3:6 G3:6 F3:6 Eb3:6 D3:6', 'G3 D4 G4 -:3 F3 C4 F4 -:3 Eb3 Bb3 Eb4 -:3 D3 A3 D4 -:3', times(1, 'G2 D3 G3 -:3 F2 C3 F3 -:3 Eb3 Bb3 Eb4 -:3 D3 A3 D4 -:3'), times(2, 'G2:6 D3:6'), 'G3:6 F3:6 Eb3:6 D3:6 G2:10'].join(' ');

// ---- Korobeiniki (eighths, 8 to a bar)
const koroA = 'E5:2 B4 C5 D5:2 C5 B4 | A4:2 A4 C5 E5:2 D5 C5 | B4:3 C5 D5:2 E5:2 | C5:2 A4:2 A4:4 | - D5:2 F5 A5:2 G5 F5 | E5:3 C5 E5:2 D5 C5 | B4:2 B4 C5 D5:2 E5:2 | C5:2 A4:2 A4:4';
const koroB = 'E5:4 C5:4 | D5:4 B4:4 | C5:4 A4:4 | G#4:4 B4:4 | E5:4 C5:4 | D5:4 B4:4 | C5:2 E5:2 A5:4 | G#5:8';
const pump = r => times(4, `${r[0]} ${r[1]}`);
const koroBassA = [['E2', 'E3'], ['A2', 'A3'], ['E2', 'E3'], ['A2', 'A3'], ['D3', 'D4'], ['C3', 'C4'], ['E2', 'E3'], ['A2', 'A3']].map(pump).join(' ');
const koroBassB = [['A2', 'E3'], ['E2', 'B2'], ['A2', 'E3'], ['E2', 'B2'], ['A2', 'E3'], ['E2', 'B2'], ['A2', 'E3'], ['E2', 'B2']].map(pump).join(' ');

// ---- Bubble Grotto Waltz: original (eighths, 6 to a bar)
const waltzA = 'C5 F5 A5 G5:2 F5 | A5:3 F5 D5:2 | D5 G5 Bb5 A5:2 G5 | Bb5:3 G5 E5:2 | C5 F5 A5 C6:2 Bb5 | A5:2 F5 A5:2 F5 | G5 A5 Bb5 E5:2 G5 | F5:6';
const waltzB = 'D6:2 Bb5 F5:3 | D6 C#6 D6 G#5:3 | C6:2 A5 F5:3 | C6 B5 C6 F#5:3 | Bb5:2 G5 D5:3 | Bb5 A5 G5 E5:3 | F5 A5 C6 F6:3 | E6 D6 Bb5 G5 E5 C5';
const pah = (r, c) => `${r}:2 ${c}:2 ${c}:2`;
const waltzBassA = [pah('F2', 'A3+C4'), pah('D3', 'A3+F4'), pah('G2', 'Bb3+D4'), pah('C3', 'Bb3+E4'), pah('F2', 'A3+C4'), pah('D3', 'A3+C4'), pah('C3', 'Bb3+E4'), pah('F2', 'A3+C4')].join(' ');
const waltzBassB = [pah('Bb2', 'D4+F4'), pah('B2', 'D4+G#4'), pah('C3', 'A3+F4'), pah('D3', 'C4+F#4'), pah('G2', 'Bb3+D4'), pah('C3', 'Bb3+E4'), pah('F2', 'A3+C4'), pah('C3', 'Bb3+E4')].join(' ');

const eliseTop = ['E5 D#5', eliseA, eliseEnd, eliseA, eliseTurn, eliseB, eliseA, 'A4:6'].join(' ');
const eliseLeft = ['-:2', eliseALeft, bar, eliseALeft, bar, eliseBLeft, eliseALeft, 'A2 E3 A3:4'].join(' ');

export const SONGS = [
  song({ id: 'carol', title: 'Carol of the Bells', by: 'Mykola Leontovych', look: 'midnight', voice: 'glass' }, 0.17, [voice(carolTop, 0.8), voice(carolBass, 0.6)]),
  song({ id: 'canon', title: 'Canon in D', by: 'Johann Pachelbel', look: 'rose', voice: 'marimba' }, 0.165, [voice(canon + ' D5+F#5+A5:10', 0.8), voice(times(4, canonBass) + ' D3:10', 0.5)]),
  song({ id: 'elise', title: 'Für Elise', by: 'Ludwig van Beethoven', look: 'rose', voice: 'box' }, 0.19, [voice(eliseTop, 0.8), voice(eliseLeft, 0.55)]),
  song({ id: 'hall', title: 'In the Hall of the Mountain King', by: 'Edvard Grieg', look: 'studio', voice: 'marimba' }, [0.27, 0.13], [voice(hallSong, 0.7), voice(hallSong, 0.85, 12, 96), voice(times(2, hallBass), 0.5), voice('B4+D5+F#5:2 -:2 B4+D5+F#5:2 -:2 B3+B4+B5:4', 0.9, 0, 192)]),
  song({ id: 'koro', title: 'Korobeiniki', by: 'Russian folk song', look: 'studio', voice: 'chip' }, 0.19, [voice([koroA, koroB, koroA].join(' '), 0.8), voice([koroBassA, koroBassB, koroBassA].join(' '), 0.45)]),
  song({ id: 'grotto', title: 'Bubble Grotto Waltz', by: 'Written for this marble run', look: 'grotto', voice: 'chip' }, 0.18, [voice([waltzA, waltzB, waltzA].join(' '), 0.8), voice([waltzBassA, waltzBassB, waltzBassA].join(' '), 0.45)]),
];

/** Groups notes that sound together into the bounces the marble has to make. */
export function hitsFromNotes(notes, minGap = 0.11) {
  const hits = [];
  for (const n of [...notes].sort((a, b) => a.t - b.t || b.midi - a.midi)) {
    const h = hits.at(-1);
    if (h && n.t - h.t < minGap) { h.pitch = Math.max(h.pitch, n.midi); h.vel = Math.max(h.vel, n.vel); h.count++; }
    else hits.push({ t: n.t, pitch: n.midi, vel: n.vel, count: 1 });
  }
  return hits;
}
