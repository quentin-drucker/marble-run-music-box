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
export function song(meta, unit, voices) {
  const all = voices.flat().sort((a, b) => a.at - b.at), [a, b] = Array.isArray(unit) ? unit : [unit, unit];
  const total = Math.max(...all.map(n => n.at + n.len));
  const time = u => a * u + (b - a) * u * u / (2 * total);
  const cuts = []; for (let u = meta.phrase; u < total - meta.phrase / 2; u += meta.phrase) { const v = u - (meta.pickup ?? 0); cuts.push({ t: time(v), beat: (time(v + meta.bar) - time(v)) / (meta.bar % 3 ? 4 : 3) }); }
  return { ...meta, cuts, notes: all.map(n => ({ t: time(n.at), dur: time(n.at + n.len) - time(n.at), midi: n.midi, vel: n.vel, ...(n.voice && { voice: n.voice, back: true }) })) }; // notes with their own voice are backing: heard, but not bounced on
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

// ---- Ode to Joy (eighths, 8 to a bar)
const odeChord = { D: 'D3 A3 F#4 A3', A: 'A2 E3 C#4 E3', E: 'B2 F#3 E3 B3' }, odeLeft = s => s.split('').map(c => odeChord[c]).join(' ');
const odeStart = 'F#5:2 F#5:2 G5:2 A5:2 | A5:2 G5:2 F#5:2 E5:2 | D5:2 D5:2 E5:2 F#5:2', odeA = `${odeStart} | F#5:3 E5 E5:4`, odeB = `${odeStart} | E5:3 D5 D5:4`;
const odeC = 'E5:2 E5:2 F#5:2 D5:2 | E5:2 F#5 G5 F#5:2 D5:2 | E5:2 F#5 G5 F#5:2 E5:2 | D5:2 E5:2 A4:4';
const odeTop = [odeA, odeB, odeC, odeB].join(' '), odeBass = odeLeft('DDDADADA' + 'DDDADAAD' + 'ADADADEA' + 'DDDADAAD');

// ---- Prelude in C (sixteenths, 16 to a bar): the first nineteen bars, up to the first cadence home
const prelude = ['C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5', 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5',
  'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4', 'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4', 'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4', 'C3 E3 G3 C4 E4']
  .map(b => { const [a, c, d, e, f] = b.split(' '); return times(2, [a, c, d, e, f, d, e, f].join(' ')); }).join(' ') + ' C3+G3+C4+E4+C5:12';

// ---- Turkish March (sixteenths, 8 to a bar, starting on the half bar)
const turk = 'B4 A4 G#4 A4 | C5:2 -:2 D5 C5 B4 C5 | E5:2 -:2 F5 E5 D#5 E5 | B5 A5 G#5 A5 B5 A5 G#5 A5';
const turkA = `${turk} | C6:4 A5:2 C6:2 | B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 F#5:2 | E5:4`;
const turkB = 'E5:2 F5:2 | G5:2 G5:2 A5 G5 F5 E5 | D5:4 E5:2 F5:2 | G5:2 G5:2 A5 G5 F5 E5 | D5:4 C5:2 D5:2 | E5:2 E5:2 F5 E5 D5 C5 | B4:4 C5:2 D5:2 | E5:2 E5:2 F5 E5 D5 C5 | B4:4';
const turkC = `${turk} | C6:4 A5:2 B5:2 | C6:2 B5:2 A5:2 G#5:2 | A5:2 E5:2 F5:2 D5:2 | C5:4 B4:4 | A4:4`;
const march = (r, c) => `${r}:2 ${c}:2 ${c}:2 ${c}:2`, mAm = march('A3', 'C4+E4'), mEm = march('E3', 'B3+E4'), mC = march('C3', 'G3+C4'), mG = march('G3', 'B3+D4'), mE = march('E3', 'G#3+B3');
const turkBassA = `-:4 ${times(4, mAm)} ${mEm} ${mEm} E3:2 B3+E4:2 B2:2 B3+D#4:2 E3:4`, turkBassB = `-:4 ${mC} ${mG} ${mC} ${mG} ${mAm} ${mE} ${mAm} E3:4`;
const turkBassC = `-:4 ${times(3, mAm)} ${march('F3', 'A3+C4')} A3:2 C4+E4:2 E3:2 G#3+B3:2 A3:2 C4+E4:2 D3:2 A3+D4:2 E3:2 A3+C4:2 E3:2 G#3+B3:2 A2:4`;

// ---- The Entertainer (sixteenths, 8 to a bar)
const ragIntro = 'D6 E6 C6 A5:2 B5 G5:2 | D5 E5 C5 A4:2 B4 G4:2 | D4 E4 C4 A3:2 B3 A3 G#3 | G3:2 -:4 D5 D#5';
const ragHook = 'E5 C6:2 E5 C6:2 E5', ragA = `${ragHook} C6:6 C6 D6 D#6 | E6 C6 D6 E6:2 B5 D6:2`;
const ragEnd = 'E6 C6 D6 E6:2 C6 D6 C6 | E6 C6 D6 E6:2 C6 D6 C6 | E6 C6 D6 E6:2 B5 D6:2';
const rag = last => `${ragA} | C6:6 D5 D#5 | ${ragHook} C6:7 A5 G5 | F#5 A5 C6 E6:2 D6 C6 A5 | D6:6 D5 D#5 | ${ragA} | C6:6 C6 D6 | ${ragEnd} | ${last}`;
const oom = s => s.split(' ').map(c => ({ C: 'C3:2 G3+C4:2', C7: 'E3:2 Bb3+C4:2', F: 'F3:2 A3+C4:2', Fm: 'F3:2 Ab3+C4:2', G: 'G2:2 B3+F4:2', D: 'D3:2 F#3+C4:2' })[c]).join(' ');
const ragBass = oom('C C7 F C C G C C C C7 F C D D G G C C7 F C C G C C C C7 F Fm C G C C');

// ---- Dance of the Sugar Plum Fairy (sixteenths, 8 to a bar)
const plumA = '-:2 G6 E6 G6:2 F#6:2 | D#6:2 E6:2 D6 D6 D6:2 | C#6 C#6 C#6:2 C6 C6 C6:2 | B5 E6 C6 E6 B5:4';
const plumB = '-:2 G5 E5 G5:2 F#5:2 | C6:2 B5:2 G6 G6 G6:2 | F#6 F#6 F#6:2 E6 E6 E6:2 | D#6 F#6 E6 F#6 D#6:4';
const tip = (r, c) => `${r}:2 ${c}:2`, plumEm = tip('E3', 'G3+B3');
const plumBassA = [plumEm, plumEm, plumEm, plumEm, tip('A2', 'G3+C#4'), tip('A2', 'F#3+C4'), tip('G2', 'B3+E4'), plumEm].join(' '), plumBassB = [plumEm, plumEm, tip('A2', 'C4+E4'), plumEm, tip('B2', 'D#4+F#4'), tip('C3', 'E4+G4'), tip('B2', 'D#4+F#4'), tip('B2', 'D#4+F#4')].join(' ');

// ---- Greensleeves (eighths, 6 to a bar, with a one-note pickup)
const greenMid = 'D5:2 B4 G4:1.5 A4:0.5 B4', greenClose = 'C5:1.5 B4:0.5 A4 G#4:1.5 F#4:0.5 G#4', greenHalf = 'C5:2 A4 A4:1.5 G#4:0.5 A4';
const greenA = `C5:2 D5 E5:1.5 F#5:0.5 E5 | ${greenMid} | ${greenHalf} | B4:2 G#4 E4:2 A4 | C5:2 D5 E5:1.5 F#5:0.5 E5 | ${greenMid} | ${greenClose}`;
const greenB = `G5:3 G5:1.5 F#5:0.5 E5 | ${greenMid} | ${greenHalf} | B4:2 G#4 E4:3 | G5:3 G5:1.5 F#5:0.5 E5 | ${greenMid} | ${greenClose} | A4:6`;
const greenLeft = s => s.split(' ').map(c => ({ A: 'A2 E3 A3 C4 A3 E3', G: 'G2 D3 G3 B3 G3 D3', E: 'E2 B2 E3 G#3 E3 B2', C: 'C3 G3 C4 E4 C4 G3', AE: 'A2 E3 A3 E2 B2 E3' })[c]).join(' ');

const eliseTop = ['E5 D#5', eliseA, eliseEnd, eliseA, eliseTurn, eliseB, eliseA, 'A4:6'].join(' ');
const eliseLeft = ['-:2', eliseALeft, bar, eliseALeft, bar, eliseBLeft, eliseALeft, 'A2 E3 A3:4'].join(' ');

export const SONGS = [
  song({ id: 'canon', bar: 8, phrase: 32, title: 'Canon in D', by: 'Johann Pachelbel', voice: 'marimba' }, 0.165, [voice(canon + ' D5+F#5+A5:10', 0.8), voice(times(4, canonBass) + ' D3:10', 0.5)]),
  { id: 'fashion', title: 'Fashion Upbeat', by: 'BleskSound', voice: 'marimba', file: './songs/fashion-upbeat.mp3', punch: [[0.1,43],[0.7,43],[1.4,67],[2,55],[2.3,49],[2.6,67],[2.9,74],[3.3,53],[3.6,46],[3.9,74],[4.2,53],[4.5,55],[4.9,45],[5.2,60],[5.7,48],[6.2,48],[6.5,72],[6.8,55],[7.1,55],[7.4,70],[7.8,50],[8.1,65],[8.4,55],[8.7,50],[9.1,65],[9.4,50],[9.7,55],[10,45],[10.3,50],[10.8,48]] }, // a recording: its run is built by listening to it
  song({ id: 'carol', bar: 6, phrase: 24, title: 'Carol of the Bells', by: 'Mykola Leontovych', voice: 'glass' }, 0.17, [voice(carolTop, 0.8), voice(carolBass, 0.6)]),
  song({ id: 'elise', bar: 6, phrase: 24, title: 'Für Elise', by: 'Ludwig van Beethoven', voice: 'box' }, 0.19, [voice(eliseTop, 0.8), voice(eliseLeft, 0.55)]),
  song({ id: 'hall', bar: 8, phrase: 32, title: 'In the Hall of the Mountain King', by: 'Edvard Grieg', voice: 'marimba' }, [0.27, 0.13], [voice(hallSong, 0.7), voice(hallSong, 0.85, 12, 96), voice(times(2, hallBass), 0.5), voice('B4+D5+F#5:2 -:2 B4+D5+F#5:2 -:2 B3+B4+B5:4', 0.9, 0, 192)]),
  song({ id: 'koro', bar: 8, phrase: 32, title: 'Korobeiniki', by: 'Russian folk song', voice: 'chip' }, 0.19, [voice([koroA, koroB, koroA].join(' '), 0.8), voice([koroBassA, koroBassB, koroBassA].join(' '), 0.45)]),
  song({ id: 'ode', bar: 8, phrase: 32, title: 'Ode to Joy', by: 'Ludwig van Beethoven', voice: 'marimba' }, 0.2, [voice(`${odeTop} ${odeC} ${odeB} D5+F#5+A5:8`, 0.8), voice(`${odeC} ${odeB}`, 0.6, 12, 128), voice(`${odeBass} ${odeLeft('ADADADEADDDADAAD')} D3+A3:8`, 0.5)]),
  song({ id: 'prelude', bar: 16, phrase: 64, title: 'Prelude in C', by: 'J. S. Bach', voice: 'box' }, 0.145, [voice(prelude, 0.75)]),
  song({ id: 'turkish', bar: 8, phrase: 64, title: 'Turkish March', by: 'W. A. Mozart', voice: 'box' }, 0.125, [voice([turkA, turkA, turkB, turkC].join(' '), 0.8), voice([turkBassA, turkBassA, turkBassB, turkBassC].join(' '), 0.45)]),
  song({ id: 'rag', bar: 8, phrase: 32, pickup: 2, title: 'The Entertainer', by: 'Scott Joplin', voice: 'marimba' }, 0.135, [voice([ragIntro, rag('C6:6 D5 D#5'), rag('C6:8')].join(' '), 0.8), voice(`-:32 ${ragBass} ${ragBass}`, 0.45)]),
  song({ id: 'plum', bar: 8, phrase: 32, title: 'Dance of the Sugar Plum Fairy', by: 'P. I. Tchaikovsky', voice: 'glass' }, 0.17, [voice(['-:32', plumA, plumB, plumA, plumB, 'E6+B5:8'].join(' '), 0.8), voice([times(8, plumEm), plumBassA, plumBassB, plumBassA, plumBassB, 'E3+G3+B3:8'].join(' '), 0.5)]),
  song({ id: 'green', bar: 6, phrase: 24, title: 'Greensleeves', by: 'English folk song', voice: 'glass' }, 0.26, [voice(`A4 ${greenA} A4:3 A4:2 A4 ${greenA} A4:6 ${greenB}`, 0.8), voice(`- ${times(2, greenLeft('A G A E A G AE A'))} ${greenLeft('C G A E C G AE A')}`, 0.45)]),
  song({ id: 'grotto', bar: 6, phrase: 24, title: 'Bubble Grotto Waltz', by: 'Original tune', voice: 'chip' }, 0.18, [voice([waltzA, waltzB, waltzA].join(' '), 0.8), voice([waltzBassA, waltzBassB, waltzBassA].join(' '), 0.45)]),
];

/** Groups notes that sound together into the bounces the marble has to make. */
export function hitsFromNotes(notes, minGap = 0.11) {
  const hits = [];
  for (const n of notes.filter(q => !q.back).sort((a, b) => a.t - b.t || b.midi - a.midi)) {
    const h = hits.at(-1);
    if (h && n.t - h.t < minGap) { h.pitch = Math.max(h.pitch, n.midi); h.vel = Math.max(h.vel, n.vel); h.count++; }
    else hits.push({ t: n.t, pitch: n.midi, vel: n.vel, count: 1 });
  }
  return hits;
}

/**
 * Lets the music breathe: now and then a phrase's last note is held about a beat longer, just enough for the marble to
 * ride a short rail. The music never stops. Built-in songs know where their phrases end; for MIDI the best resting places are guessed from long notes.
 */
export function breathe(notes, cuts, amount) {
  if (amount <= 0 || notes.length < 8) return notes;
  const hits = hitsFromNotes(notes), first = hits[0].t, end = hits.at(-1).t, apart = 24 - 20 * amount;
  if (!cuts) {
    const gaps = hits.slice(1).map((h, i) => h.t - hits[i].t), beat = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
    cuts = [];
    for (let from = first + apart * 0.7; from < end - 1.5; from += apart) {
      let best = null; // a long note before, and a strong one to land on
      for (let i = 1; i < hits.length; i++) if (hits[i].t >= from && hits[i].t < from + apart * 0.6) { const score = Math.min(4, gaps[i - 1] / beat) + (hits[i].count > 1 ? 0.7 : 0) + hits[i].vel; if (!best || score > best.score) best = { score, t: hits[i].t }; }
      if (best) cuts.push({ t: best.t, beat: Math.min(0.6, Math.max(0.25, beat * 2)) });
    }
  }
  const rests = []; let last = first;
  for (const c of cuts) if (c.t - last >= apart * 0.8 && end - c.t > 1) {
    const had = c.t - Math.max(...hits.filter(h => h.t < c.t - 0.02).map(h => h.t)), d = c.beat * Math.max(0, Math.ceil((0.62 - had) / c.beat - 0.01)); // whole beats, so the pulse carries on
    if (d) rests.push({ t: c.t, d }); last = c.t;
  }
  return notes.map(n => { let add = 0; for (const r of rests) if (n.t >= r.t - 0.02) add += r.d; const held = rests.find(r => n.t < r.t - 0.02 && n.t + n.dur > r.t - 0.05); return { ...n, t: n.t + add, dur: n.dur + (held?.d ?? 0) }; }).sort((a, b) => a.t - b.t);
}
