// The built-in albums. Traditional songs are public domain, typed in by hand; everything marked "Original tune" was written for this project.
import { SONGS as STARTER, midi, voice, song } from './songs.js';

/** A melody with bar lines. Every bar between two lines must add up, so a slip in the typing cannot go unnoticed. */
function tune(size, text, pickup = 0) {
  const bars = text.split('|').map(b => voice(b).length_);
  bars.forEach((n, i) => { const want = pickup && !i ? pickup : size; if (Math.abs(n - want) > 1e-6 && !(i === bars.length - 1 && n < size)) throw new Error(`Bar ${i} is ${n} long instead of ${want}: ${text.split('|')[i]}`); });
  return text;
}
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14] };
/** "F#m7" becomes its bass note and a close chord around middle C. */
export function chord(name) {
  const [, n, kind] = /^([A-G][#b]?)(.*)$/.exec(name), low = midi(`${n}2`), root = low < 40 ? low + 12 : low;
  return { root, tones: KIND[kind].map(i => 53 + (root + i - 53 + 120) % 12).sort((a, b) => a - b), fifth: root + 7 };
}
// Left hands: what plays under each chord, as [start, length, what]
const HANDS = {
  half: [4, [[0, 2, 'r'], [2, 2, 'c']]], four: [8, [[0, 2, 'r'], [2, 2, 'c'], [4, 2, 'f'], [6, 2, 'c']]], waltz: [6, [[0, 2, 'r'], [2, 2, 'c'], [4, 2, 'c']]],
  rock: [6, [[0, 1, 'r'], [1, 1, 'f'], [2, 1, 'o'], [3, 1, 't'], [4, 1, 'o'], [5, 1, 'f']]], still: [8, [[0, 8, 'r'], [4, 4, 'c']]], drone: [8, [[0, 4, 'r'], [4, 4, 'f']]],
};
function hand(names, style, from = 0, vel = 0.45) {
  const [size, steps] = HANDS[style];
  return names.trim().split(/\s+/).flatMap((n, i) => { const c = chord(n), pick = { r: [c.root], f: [c.fifth], o: [c.root + 12], t: [c.tones.find(t => (t - c.root) % 12 === 3 || (t - c.root) % 12 === 4)], c: c.tones };
    return steps.flatMap(([at, len, what]) => pick[what].map(m => ({ at: from + i * size + at, len, midi: m, vel }))); });
}
const trad = (id, title, by, sound, unit, bar, melody, chords, style, { pickup = 0, extra = [], phrase = bar * 4 } = {}) => {
  const left = hand(chords, style, pickup), all = [voice(tune(bar, melody, pickup), 0.8), left, ...extra], long = chords.trim().split(/\s+/).length * HANDS[style][0];
  if (long * unit < 30 && !extra.length) all.push(voice(melody, 0.8, 0, long), voice(melody, 0.5, 12, long), hand(chords, style, pickup + long)); // short songs get a second, fuller verse
  return song({ id, title, by, voice: sound, bar, phrase, pickup: pickup ? bar - pickup : 0 }, unit, all);
};
const twice = s => `${s} | ${s}`;

// ---------- Family Holiday
const sleigh = 'B4:2 B4:2 B4:4 | B4:2 B4:2 B4:4 | B4:2 D5:2 G4:3 A4 | B4:8 | C5:2 C5:2 C5:3 C5 | C5:2 B4:2 B4:2 B4 B4', deckA = 'C5:3 Bb4 A4:2 G4:2 | F4:2 G4:2 A4:2 F4:2 | G4 A4 Bb4 G4 A4:3 G4 | F4:2 E4:2 F4:4';
const treeA = 'F4:1.5 F4:0.5 F4:2 G4:2 | A4:1.5 A4:0.5 A4:3 A4 | G4 A4 Bb4:2 E4:2', manger = 'G4:1.5 A4:0.5 G4 E4:3', noelA = 'D4:3 E4 F#4 G4 | A4:4 B4 C#5 | D5:2 C#5:2 B4:2 | A4:4 B4 C#5 | D5:2 C#5:2 B4:2 | A4:2 B4:2 C#5:2 | D5:2 A4:2 G4:2';
const merry = 'E4:2 B4:2 B4:2 A4:2 | G4:2 F#4:2 E4:2 D4:2 | E4:2 F#4:2 G4:2 A4:2', auld = 'C5:3 A4 A4:2 F4:2 | G4:3 F4 G4:2 A4:2 | F4:3 D4 D4:2 C4:2', nick = 'B4:2 B4:2 B4:2 B4:2 | A4:2 A4:2 A4:4 | G4:2 G4:2 G4:2 G4:2 | B4:8 | E4:2 E4:2 E4:2 E4:2 | D4:2 D4:2 G4:4';
const HOLIDAY = [
  trad('jingle', 'Jingle Bells', 'James Lord Pierpont', 'box', 0.15, 8, `D4:2 B4:2 A4:2 G4:2 | D4:6 D4 D4 | D4:2 B4:2 A4:2 G4:2 | E4:8 | E4:2 C5:2 B4:2 A4:2 | F#4:8 | D5:2 D5:2 C5:2 A4:2 | B4:8 | D4:2 B4:2 A4:2 G4:2 | D4:8 | D4:2 B4:2 A4:2 G4:2 | E4:6 E4:2 | E4:2 C5:2 B4:2 A4:2 | D5:2 D5:2 D5:2 D5:2 | E5:2 D5:2 C5:2 A4:2 | G4:4 D5:4 | ${sleigh} | B4:2 A4:2 A4:2 B4:2 | A4:4 D5:4 | ${sleigh} | D5:2 D5:2 C5:2 A4:2 | G4:8`,
    'G G G C C D D G G G G C C D D G G G G G C G A D G G G G C G D G', 'four'),
  trad('deck', 'Deck the Halls', 'Welsh carol', 'glass', 0.15, 8, `${twice(deckA)} | G4:3 A4 Bb4:2 G4:2 | A4:3 Bb4 C5:2 G4:2 | A4 B4 C5:2 D5 E5 F5:2 | E5:2 D5:2 C5:4 | C5:3 Bb4 A4:2 G4:2 | F4:2 G4:2 A4:2 F4:2 | D5 D5 D5 D5 C5:3 Bb4 | A4:2 G4:2 F4:4`,
    'F F F F C F C F F F F F C F C F C C F C F G G C F F F F Bb F C F', 'half'),
  trad('wish', 'We Wish You a Merry Christmas', 'English carol', 'marimba', 0.2, 6, 'D4:2 | G4:2 G4 A4 G4 F#4 | E4:2 E4:2 E4:2 | A4:2 A4 B4 A4 G4 | F#4:2 D4:2 D4:2 | B4:2 B4 C5 B4 A4 | G4:2 E4:2 D4 D4 | E4:2 A4:2 F#4:2 | G4:4 D4:2 | G4:2 G4:2 G4:2 | F#4:4 F#4:2 | G4:2 F#4:2 E4:2 | D4:4 A4:2 | B4:2 A4:2 G4:2 | D5:2 D4:2 D4 D4 | E4:2 A4:2 F#4:2 | G4:4',
    'G C A D B Em D G G D Em D G D D G', 'waltz', { pickup: 2 }),
  STARTER.find(s => s.id === 'carol'),
  trad('joy', 'Joy to the World', 'Lowell Mason', 'marimba', 0.15, 8, 'D5:4 C#5:3 B4 | A4:6 G4:2 | F#4:4 E4:4 | D4:6 A4:2 | B4:6 B4:2 | C#5:6 C#5:2 | D5:6 D5:2 | D5:2 C#5:2 B4:2 A4:2 | A4:3 G4 F#4:2 D5:2 | D5:2 C#5:2 B4:2 A4:2 | A4:3 G4 F#4:2 F#4:2 | F#4:2 F#4:2 F#4:2 F#4 G4 | A4:6 G4 F#4 | E4:2 E4:2 E4:2 E4 F#4 | G4:6 F#4 E4 | D4:2 D5:4 B4:2 | A4:3 G4 F#4:2 G4:2 | F#4:4 E4:4 | D4:8',
    'D A D D D A D D G G A A D D D D D D D D D D D D D D A A A A D G D D D A D D', 'half'),
  trad('tannen', 'O Christmas Tree', 'German carol', 'box', 0.26, 6, `C4:2 | ${treeA} | G4:2 F4:2 C4:2 | ${treeA} | G4:2 F4:2 - C5 | C5 A4 D5:3 C5 | C5 Bb4 Bb4:3 Bb4 | Bb4 G4 C5:3 Bb4 | Bb4 A4 A4:2 C4:2 | ${treeA} | G4:2 F4:2`, 'F F C F F F C F F C7 C7 F F F C F', 'waltz', { pickup: 2 }),
  trad('silent', 'Silent Night', 'Franz Xaver Gruber', 'glass', 0.3, 6, `${twice(manger)} | D5:2 D5 B4:3 | C5:2 C5 G4:3 | A4:2 A4 C5:1.5 B4:0.5 A4 | ${manger} | A4:2 A4 C5:1.5 B4:0.5 A4 | ${manger} | D5:2 D5 F5:1.5 D5:0.5 B4 | C5:3 E5:3 | C5:1.5 G4:0.5 E4 G4:1.5 F4:0.5 D4 | C4:6`, 'C C G C F C F C G C G C', 'rock'),
  trad('merry', 'God Rest Ye Merry, Gentlemen', 'English carol', 'marimba', 0.16, 8, `E4:2 | ${merry} | B4:6 E4:2 | ${merry} | B4:6 B4:2 | C5:2 A4:2 B4:2 C5:2 | D5:2 E5:2 B4:2 A4:2 | G4:2 E4:2 F#4:2 G4:2 | A4:4 G4:2 A4:2 | B4:4 C5:2 B4:2 | B4:2 A4:2 G4:2 F#4:2 | E4:4 G4 F#4 E4:2 | A4:4 G4:2 A4:2 | B4:2 C5:2 D5:2 E5:2 | B4:2 A4:2 G4:2 F#4:2 | E4:6`, 'Em Em C B Em Em C B Am G Em D G B Em D G B Em', 'four', { pickup: 2 }),
  trad('noel', 'The First Noel', 'English carol', 'glass', 0.23, 6, `F#4 E4 | ${noelA} | F#4:4 F#4 E4 | ${noelA} | F#4:4 F#4 E4 | D4:3 E4 F#4 G4 | A4:4 D5 C#5 | B4:4 B4:2 | A4:6 | D5:2 C#5:2 B4:2 | A4:2 B4:2 C#5:2 | D5:2 A4:2 G4:2 | F#4:4`, 'D D G D G A D D D D G D G A D D D D G D G A D D', 'waltz', { pickup: 2 }),
  trad('hark', 'Hark! The Herald Angels Sing', 'Felix Mendelssohn', 'marimba', 0.16, 8, 'D4:2 G4:2 G4:3 F#4 | G4:2 B4:2 B4:2 A4:2 | D5:2 D5:2 D5:3 C5 | B4:2 A4:2 B4:4 | D4:2 G4:2 G4:3 F#4 | G4:2 B4:2 B4:2 A4:2 | D5:2 A4:2 A4:3 F#4 | F#4:2 E4:2 D4:4 | D5:2 D5:2 D5:2 G4:2 | C5:2 B4:2 B4:2 A4:2 | D5:2 D5:2 D5:2 G4:2 | C5:2 B4:2 B4:2 A4:2 | E5:2 E5:2 E5:2 D5:2 | C5:2 B4:2 C5:4 | A4:2 B4 C5 D5:3 G4 | G4:2 A4:2 B4:4 | E5:3 E5 E5:2 D5:2 | C5:2 B4:2 C5:4 | A4:2 B4 C5 D5:3 G4 | G4:2 A4:2 G4:4',
    'G G G D G G D G G G G D D D A D G G D D G G D D C C C C D G D G C C C C D G D G', 'half'),
  STARTER.find(s => s.id === 'plum'),
  trad('nick', 'Jolly Old Saint Nicholas', 'American carol', 'box', 0.15, 8, `${nick} | A4:2 G4:2 A4:2 B4:2 | A4:8 | ${nick} | A4:2 G4:2 A4:2 B4:2 | G4:8`, 'G D Em B C G D D G D Em B C G D G', 'four'),
  trad('auld', 'Auld Lang Syne', 'Scottish folk song', 'box', 0.18, 8, `C4:2 | F4:3 F4 F4:2 A4:2 | G4:3 F4 G4:2 A4:2 | F4:3 F4 A4:2 C5:2 | D5:6 D5:2 | ${auld} | F4:6 D5:2 | C5:3 A4 A4:2 F4:2 | G4:3 F4 G4:2 D5:2 | C5:3 A4 A4:2 C5:2 | D5:6 D5:2 | ${auld} | F4:6`, 'F C F Bb F C Bb F F C F Bb F C Bb F', 'four', { pickup: 2 }),
];

// ---------- Little Listeners
const twinkle = 'C4:2 C4:2 G4:2 G4:2 | A4:2 A4:2 G4:4 | F4:2 F4:2 E4:2 E4:2 | D4:2 D4:2 C4:4', up = 'G4:2 G4:2 F4:2 F4:2 | E4:2 E4:2 D4:4';
const boat = 'C4:3 C4:3 | C4:2 D4 E4:3 | E4:2 D4 E4:2 F4 | G4:6 | C5 C5 C5 G4 G4 G4 | E4 E4 E4 C4 C4 C4 | G4:2 F4 E4:2 D4 | C4:6';
const jacques = `${twice('F4:2 G4:2 A4:2 F4:2')} | ${twice('A4:2 Bb4:2 C5:4')} | ${twice('C5 D5 C5 Bb4 A4:2 F4:2')} | ${twice('F4:2 C4:2 F4:4')}`, farm = 'G4:2 G4:2 G4:2 D4:2 | E4:2 E4:2 D4:4 | B4:2 B4:2 A4:2 A4:2';
const KIDS = [
  trad('twinkle', 'Twinkle, Twinkle, Little Star', 'French folk tune', 'box', 0.19, 8, `${twinkle} | ${twice(up)} | ${twinkle}`, 'C C F C F C G C C F C G C F C G C C F C F C G C', 'half', { extra: [voice(twinkle, 0.5, 12, 64)] }),
  trad('boat', 'Row, Row, Row Your Boat', 'American round', 'marimba', 0.17, 6, twice(boat), 'C C C C C C G C C C C C C C G C C C', 'rock', { extra: [voice(twice(boat), 0.55, 12, 12)] }),
  trad('jacques', 'Frère Jacques', 'French round', 'marimba', 0.17, 8, twice(jacques), 'F F F F F F F F F F F F F F F F F F', 'drone', { extra: [voice(twice(jacques), 0.55, 12, 16)] }),
  trad('farm', 'Old MacDonald Had a Farm', 'American folk song', 'box', 0.15, 8, `${farm} | G4:6 D4:2 | ${farm} | G4:6 D4 D4 | G4:2 G4:2 G4:2 D4 D4 | G4:2 G4:2 G4:4 | G4 G4 G4:2 G4 G4 G4:2 | G4 G4 G4 G4 G4:2 G4:2 | ${farm} | G4:8`, 'G C G D G G C G D G G G G G G C G D G'.replace(/G C G D G/g, 'G C D G'), 'four'),
  trad('london', 'London Bridge', 'English folk song', 'marimba', 0.16, 8, twice('G4:3 A4 G4:2 F4:2 | E4:2 F4:2 G4:4 | D4:2 E4:2 F4:4 | E4:2 F4:2 G4:4 | G4:3 A4 G4:2 F4:2 | E4:2 F4:2 G4:4 | D4:4 G4:4 | E4:2 C4:6'), 'C C G C C C G C C C G C C C G C', 'four'),
  STARTER.find(s => s.id === 'ode'), STARTER.find(s => s.id === 'grotto'),
];

// ---------- Folk Road Trip
const crew = 'A4:2 A4 A4 A4:2 A4 A4 | A4:2 D4:2 F4:2 A4:2 | G4:2 G4 G4 G4:2 G4 G4 | G4:2 C4:2 E4:2 G4:2', heave = 'A4:2 B4:2 C5:2 D5:2 | C5:2 A4:2 G4:2 E4:2 | D4:4 D4:4';
const saints = '-:2 C4:2 E4:2 F4:2 | G4:8 | -:2 C4:2 E4:2 F4:2 | G4:8 | -:2 C4:2 E4:2 F4:2 | G4:4 E4:4 | C4:4 E4:4 | D4:8 | -:2 E4:2 E4:2 D4:2 | C4:6 C4:2 | E4:4 G4:2 G4:2 | F4:8 | -:4 E4:2 F4:2 | G4:4 E4:4 | C4:4 D4:4 | C4:8';
const SAINTS = trad('saints', 'When the Saints Go Marching In', 'American spiritual', 'marimba', 0.14, 8, twice(saints), Array(2).fill('C C C C C C C G C C C F F C G C').join(' '), 'four', { extra: [voice(saints, 0.5, 12, 128)] });
const FOLK = [
  STARTER.find(s => s.id === 'green'),
  trad('sailor', 'Drunken Sailor', 'Irish sea shanty', 'marimba', 0.15, 8, `${crew} | A4:2 A4 A4 A4:2 A4 A4 | ${heave} | ${crew.replace('A4:2 A4 A4 A4:2 A4 A4', 'A4:3 A4 A4:2 A4:2').replace('G4:2 G4 G4 G4:2 G4 G4', 'G4:3 G4 G4:2 G4:2')} | A4:3 A4 A4:2 A4:2 | ${heave}`, 'Dm Dm C C Dm Dm C Dm Dm Dm C C Dm Dm C Dm', 'four'),
  trad('sakura', 'Sakura, Sakura', 'Japanese folk song', 'glass', 0.24, 8, 'A4:2 A4:2 B4:4 | A4:2 A4:2 B4:4 | A4:2 B4:2 C5:2 B4:2 | A4:2 B4 A4 F4:4 | E4:2 C4:2 E4:2 F4:2 | E4:2 E4 C4 B3:4 | A4:2 B4:2 C5:2 B4:2 | A4:2 B4 A4 F4:4 | E4:2 C4:2 E4:2 F4:2 | E4:2 E4 C4 B3:4 | A4:2 A4:2 B4:4 | A4:2 A4:2 B4:4 | E4:2 F4:2 B4 A4 F4:2 | E4:8', 'Am Am Am F Am E Am F Am E Am Am F E'.replace(/E/g, 'Em'), 'drone'),
  trad('scarborough', 'Scarborough Fair', 'English ballad', 'box', 0.22, 6, 'D4:4 D4:2 | A4:4 A4:2 | E4:3 F4 E4:2 | D4:6 | -:2 A4:2 C5:2 | D5:4 C5:2 | A4:2 B4:2 G4:2 | A4:6 | -:4 D5:2 | D5:4 D5:2 | C5:4 A4:2 | A4:2 G4:2 F4:2 | E4:2 C4:4 | D4:4 A4:2 | G4:4 F4:2 | E4:2 D4:2 C4:2 | D4:6', 'Dm Dm C Dm F Dm G Am Dm Dm F F C Dm C C Dm', 'rock'),
  STARTER.find(s => s.id === 'koro'), SAINTS,
];

// ---------- Produced tracks: a lead the marble plays, over drums, bass and chords that play by themselves
const steps = (text, make) => [...text].flatMap((c, i) => c === '.' || c === '_' ? [] : make(c, i, 1 + /^_*/.exec(text.slice(i + 1))[0].length));
/**
 * plan: one entry per pass through the chords, "lead layers". Layers: k kick, c clap, h hat, b bass, p chords, r a drum roll at the end.
 * Patterns have one character per step. In drums x is loud and o is soft; in the bass x is the root, o its octave, 5 the fifth; _ holds.
 */
function track({ id, title, bpm, sound, chords, lead, kit = {}, bass = '', pad = '', plan, bar = 16, swing = 0, low = 'sub', chordal = 'pad' }) {
  const names = chords.split(' '), size = names.length * bar, back = [], front = [];
  for (const k in lead) { tune(bar, lead[k]); if (voice(lead[k]).length_ !== size) throw new Error(`${title}, part ${k}: ${voice(lead[k]).length_} steps instead of ${size}`); }
  plan.split(',').forEach((entry, s) => {
    const [part, on = ''] = entry.trim().split(' '), from = s * size, add = (at, len, m, vel, v) => back.push({ at: from + at, len, midi: m, vel, voice: v });
    if (part !== '-') front.push(...voice(lead[part], 0.85, 0, from));
    names.forEach((n, b) => {
      const c = chord(n), at = b * bar, rolls = on.includes('r') && b === names.length - 1;
      for (const [flag, v, vel] of [['k', 'kick', 0.95], ['c', 'clap', 0.6], ['h', 'hat', 0.4]]) if (on.includes(flag) && kit[v] && !(rolls && v === 'kick')) steps(kit[v], (ch, i) => { add(at + i, 1, 60, ch === 'x' ? vel : vel * 0.5, v); return []; });
      if (rolls) for (let i = 0; i < bar; i += i < bar / 2 ? 2 : 1) add(at + i, 1, 60, 0.2 + 0.4 * i / bar, 'clap');
      if (on.includes('b')) steps(bass, (ch, i, len) => { add(at + i, len, { x: c.root - 12, o: c.root, 5: c.fifth - 12 }[ch], 0.7, low); return []; });
      if (on.includes('p')) steps(pad, (ch, i, len) => { for (const m of c.tones) add(at + i, len, m + (chordal === 'pad' ? 12 : 0), ch === 'x' ? 0.4 : 0.28, chordal); return []; });
    });
  });
  for (const n of [...front, ...back]) if (swing && Math.round(n.at) % 2) n.at += swing;
  return song({ id, title, by: 'Original tune', voice: sound }, 60 / bpm / (bar / 4), [front, back]);
}
const HOLD = 'x_______________', FOUR = 'x...x...x...x...', CLAP = '....x.......x...', OFF = '..x...x...x...x.';
const PARTY = [
  track({ id: 'sunset', title: 'Sunset on Repeat', bpm: 124, sound: 'synth', chords: 'Fm7 Db Ab Eb', kit: { kick: FOUR, clap: CLAP, hat: OFF }, bass: '..x...x_..x..xo.', pad: 'x__x__x___x__x__',
    lead: { A: 'C5:3 Eb5:3 F5:2 -:2 Eb5:2 C5:2 Bb4:2 | Ab4:3 C5:3 F5:4 -:2 Eb5:2 C5:2 | Eb5:3 C5:3 Ab4:2 -:2 C5:2 Eb5:2 C5:2 | Bb4:4 G4:4 -:8', D: 'F5:2 - F5:2 - Eb5:2 F5:2 Ab5:2 F5:2 Eb5:2 | F5:3 Db5:3 Ab4:2 -:8 | Eb5:2 - Eb5:2 - C5:2 Eb5:2 F5:2 Eb5:2 C5:2 | Bb4:3 Eb5:3 G5:2 -:8', R: 'C5:8 -:8 | F5:8 -:8 | Eb5:6 C5:2 -:8 | Bb4:4 G4:4 Bb4:4 C5:4' },
    plan: 'R p, A pkh, A pkchb, R pr, D pkchb, D pkchb, A phb, R pr, D pkchb, D pkchb' }),
  track({ id: 'mainstage', title: 'Main Stage Marbles', bpm: 128, sound: 'synth', chords: 'Gm Eb Bb F', kit: { kick: FOUR, clap: CLAP, hat: OFF }, bass: '..x_..x_..x_..x_', pad: HOLD,
    lead: { A: 'G4:4 Bb4:4 D5:4 F5:4 | Eb5:8 -:8 | D5:4 F5:4 G5:4 Bb5:4 | A5:8 -:8', B: `${Array(8).fill('D5:2').join(' ')} | ${Array(8).fill('Eb5:2').join(' ')} | ${Array(8).fill('F5:2').join(' ')} | A5 A5 A5 A5 A5 A5 A5 A5 -:8`, D: 'G5:3 G5:3 G5:2 F5:2 G5:2 -:4 | G5:3 G5:3 Bb5:2 A5:2 G5:2 -:4 | D5:3 D5:3 F5:2 G5:2 F5:2 -:4 | C5:3 D5:3 F5:2 -:8' },
    plan: 'A p, A pkh, B pkhr, D kchb, D pkchb, A p, A ph, B pkhr, D kchb, D pkchb' }),
  track({ id: 'skyline', title: 'Skyline Runner', bpm: 136, sound: 'synth', chords: 'Am F C G', kit: { kick: FOUR, clap: CLAP, hat: 'o.x.o.x.o.x.o.x.' }, bass: '..xx..xx..xx..xx', pad: HOLD,
    lead: { A: 'A4:2 E5:2 C5:2 E5:2 A5:2 E5:2 C5:2 E5:2 | A4:2 F5:2 C5:2 F5:2 A5:2 F5:2 C5:2 F5:2 | G4:2 E5:2 C5:2 E5:2 G5:2 E5:2 C5:2 E5:2 | G4:2 D5:2 B4:2 D5:2 G5:4 -:4', D: 'E5:6 D5:2 C5:4 D5:4 | C5:6 A4:2 -:8 | G5:6 E5:2 D5:4 E5:4 | D5:6 B4:2 -:8' },
    plan: 'D p, A pkh, A pkhb, D p, D pr, D pkchb, A pkchb, D ph, - pr, D pkchb, D pkchb' }),
  track({ id: 'canteen', title: 'Bass Canteen', bpm: 172, sound: 'synth', chords: 'Em C G D', kit: { kick: 'x.........x.....', clap: CLAP, hat: 'x.o.x.o.x.o.x.oo' }, bass: 'x__x__o___x_5___', pad: HOLD,
    lead: { A: 'B4:4 E5:4 G5:6 F#5:2 | E5:4 C5:4 -:8 | D5:4 G5:4 B5:6 A5:2 | F#5:4 D5:4 -:8', D: 'E5:2 E5:4 G5:2 B5:4 A5:2 G5:2 | G5:2 E5:4 C5:2 -:8 | D5:2 D5:4 G5:2 B5:4 D6:2 B5:2 | A5:2 F#5:4 D5:2 -:8' },
    plan: 'A p, A ph, A phr, D pkchb, D pkchb, A pkchb, A p, A phr, D pkchb, D pkchb, D kchb, A pkchb' }),
  track({ id: 'glasshearts', title: 'Glass Hearts', bpm: 148, sound: 'synth', chords: 'Gmaj7 A Bm F#m', kit: { kick: 'x.....x...x.....', clap: '........x.......', hat: 'x.x.x.x.x.x.xoxo' }, bass: 'x_____x___x_____', pad: 'x__x__x___x_x___',
    lead: { A: 'F#5:4 E5:4 D5:4 B4:4 | C#5:6 E5:6 A4:4 | D5:4 F#5:4 A5:4 F#5:4 | C#5:8 -:8', D: 'B5:3 A5:3 F#5:2 -:2 F#5:2 A5:4 | E5:3 A5:3 C#6:2 -:8 | B5:3 A5:3 F#5:2 -:2 D5:2 F#5:4 | A5:3 F#5:3 C#5:2 -:8' },
    plan: 'A p, A ph, A phr, D pkchb, D pkchb, A p, A phr, D pkchb, D pkchb, A pkchb' }),
  track({ id: 'basement', title: 'Basement Signal', bpm: 130, sound: 'synth', chords: 'Cm Cm Ab Bb', kit: { kick: FOUR, clap: '....o.......x..o', hat: 'oox.oox.oox.oox.' }, bass: 'x.xx.xx.x.xx.xo.', pad: '......x_......x_',
    lead: { A: 'C5:3 C5:3 Eb5:2 -:8 | C5:3 C5:3 G4:2 -:8 | C5:3 C5:3 Eb5:2 -:2 F5:2 Eb5:4 | D5:3 Bb4:3 F4:2 -:8', D: 'C5:2 G5:2 C5:2 Eb5:2 C5:2 G5:2 F5:2 Eb5:2 | C5:2 G5:2 C5:2 Eb5:2 -:8 | Ab4:2 Eb5:2 Ab4:2 C5:2 Ab4:2 Eb5:2 C5:2 Ab4:2 | Bb4:2 F5:2 D5:2 F5:2 -:8' },
    plan: 'A k, A kh, A kchb, D kchb, D pkchb, A hr, D pkchb, D pkchb, A kchb' }),
  track({ id: 'rooftop', title: 'Rooftop Season', bpm: 104, sound: 'marimba', chords: 'F G Am C', kit: { kick: 'x...x...x...x...', clap: '...x..x....x..x.', hat: OFF }, bass: 'x__x__x___x_o___', pad: HOLD,
    lead: { A: 'A4:3 C5:3 E5:2 D5:3 C5:3 A4:2 | B4:3 D5:3 G5:2 -:8 | E5:3 C5:3 A4:2 C5:3 D5:3 E5:2 | G4:4 C5:4 -:8', D: 'C5:2 - C5:2 - A5:2 G5:2 E5:2 D5:2 C5:2 | D5:3 B4:3 G4:2 -:8 | E5:2 - E5:2 - C6:2 B5:2 A5:2 G5:2 E5:2 | G5:3 E5:3 C5:2 -:8' },
    plan: 'A p, A phb, D pkchb, D pkchb, A pr, D pkchb, D pkchb' }),
  STARTER.find(s => s.id === 'fashion'),
];

// ---------- Late Night Lo-Fi
const DUST = { kick: 'x.....x...x.....', clap: CLAP, hat: 'x.o.x.o.x.o.x.oo' }, soft = { kit: DUST, bass: 'x_____x___5_____', pad: HOLD, chordal: 'keys', swing: 0.3 };
const LOFI = [
  track({ ...soft, id: 'rain', title: 'Rain on the Window', bpm: 78, sound: 'keys', chords: 'Fmaj7 Em7 Dm9 Cmaj7', lead: { A: 'E5:4 C5:4 A4:6 C5:2 | B4:8 -:8 | F5:4 E5:2 C5:2 A4:8 | G4:4 B4:4 -:8', B: 'A5:3 G5:3 E5:2 C5:8 | D5:4 B4:4 -:8 | C5:2 D5:2 F5:4 E5:4 D5:4 | E5:8 -:8' }, plan: 'A p, A pkch, B pkchb, A pkchb, B pkchb, A pb' }),
  track({ ...soft, id: 'library', title: 'Library After Dark', bpm: 84, sound: 'box', chords: 'Dm7 G7 Cmaj7 Am7', lead: { A: 'D5:2 F5:2 A5:4 G5:2 F5:2 D5:4 | B4:4 D5:4 -:8 | E5:2 G5:2 B5:4 A5:2 G5:2 E5:4 | C5:4 A4:4 -:8', B: 'F5:6 E5:2 D5:4 C5:4 | D5:3 F5:3 B4:2 -:8 | G5:6 E5:2 D5:4 B4:4 | C5:3 E5:3 A4:2 -:8' }, plan: 'A p, A pkhb, B pkchb, A pkchb, B pb, A pkchb, B p' }),
  track({ ...soft, id: 'lastbus', title: 'Last Bus Home', bpm: 72, sound: 'keys', chords: 'Bbmaj7 Am7 Gm7 C7', lead: { A: 'D5:4 F5:2 A5:6 G5:2 F5:2 | E5:6 C5:2 -:8 | D5:4 Bb4:2 G4:6 A4:2 Bb4:2 | C5:4 E5:4 -:8', B: 'F5:2 D5:2 Bb4:4 A4:2 Bb4:2 D5:4 | C5:8 -:8 | Bb4:2 D5:2 F5:4 G5:2 F5:2 D5:4 | E5:6 C5:2 -:8' }, plan: 'A p, A pkch, B pkchb, A pkchb, B pkchb, A p' }),
  track({ ...soft, id: 'coldbrew', title: 'Cold Brew Sunday', bpm: 88, sound: 'marimba', chords: 'Ebmaj7 Dm7 Cm7 Bbmaj7', lead: { A: 'G5:3 F5:3 D5:2 -:2 Bb4:2 D5:4 | F5:3 D5:3 A4:2 -:8 | Eb5:3 D5:3 Bb4:2 -:2 G4:2 Bb4:4 | D5:3 C5:3 Bb4:2 -:8', B: 'Bb4:2 D5:2 G5:4 F5:2 G5:2 D5:4 | A4:4 C5:4 -:8 | G4:2 Bb4:2 Eb5:4 D5:2 Eb5:2 C5:4 | A4:4 F4:4 -:8' }, plan: 'A p, A pkhb, A pkchb, B pkchb, A pkchb, B pb, A pkchb' }),
];

// ---------- Corner Jazz Club (eighths, 8 to a bar, swung)
const club = { bar: 8, swing: 0.33, chordal: 'keys', pad: '..x..o..', bass: 'x_5_o_5_', kit: { hat: 'x.xox.xo', kick: 'o...o...', clap: '..o...o.' } };
const JAZZ = [
  STARTER.find(s => s.id === 'rag'),
  track({ ...club, id: 'shuffle', title: 'Blue Marble Shuffle', bpm: 116, sound: 'marimba', chords: 'F7 Bb7 F7 F7 Bb7 Bb7 F7 D7 Gm7 C7 F7 C7', lead: {
    A: 'A4 C5 D5 C5 F5:2 D5:2 | C5 Ab4 F4:2 -:4 | A4 C5 D5 C5 F5:2 D5:2 | C5 Eb5 C5:2 -:4 | D5 F5 G5 F5 Bb5:2 Ab5:2 | F5 D5 Bb4:2 -:4 | A4 C5 D5 C5 F5:2 D5:2 | C5 A4 F#4:2 -:4 | Bb4 D5 F5 D5 G5:2 F5:2 | E5 G5 E5 C5 Bb4:2 G4:2 | F4 A4 C5 D5 C5:4 | -:8',
    B: 'F5:2 F5 Eb5 C5:4 | D5 C5 Bb4 Ab4 F4:4 | F5:2 F5 Eb5 C5:4 | A4 C5 Eb5:2 -:4 | Ab5:2 Ab5 F5 D5:4 | Bb4 D5 F5:2 -:4 | A5:2 A5 F5 C5:4 | F#5 A5 C5:2 -:4 | D5 G5 F5 D5 Bb4:4 | C5 E5 G5 Bb5 G5:4 | A5 F5 D5 C5 F5:4 | -:8' }, plan: 'A bh, B pbhkc, A pbhkc' }),
  track({ ...club, id: 'espresso', title: 'Midnight Espresso', bpm: 132, sound: 'glass', chords: 'Dm7 G7 Cmaj7 A7 Dm7 G7 Cmaj7 Cmaj7', lead: {
    A: 'A4 D5 F5 A5 G5:2 F5:2 | D5 B4 G4:2 -:4 | G4 B4 E5 G5 F#5:2 E5:2 | C#5 E5 G5:2 -:4 | F5:2 E5 D5 C5:2 A4:2 | B4 D5 F5 A5 G5:2 F5:2 | E5:2 D5 B4 G4:4 | -:8',
    B: 'F5 F5 -:2 A5 F5 D5:2 | B4 D5 G5:2 -:4 | E5 E5 -:2 G5 E5 B4:2 | C#5 G5 E5:2 -:4 | D5:2 F5:2 A5 G5 F5 D5 | F5 D5 B4 A4 G4:4 | E5 G5 B5 D6 B5:4 | -:8' }, plan: 'A bh, A pbhk, B pbhkc, A pbhkc, B pbhk, A pbhkc' }),
  track({ ...club, swing: 0, id: 'samba', title: 'Sidewalk Samba', bpm: 138, sound: 'marimba', chords: 'Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7', bass: 'x__5x__5', pad: 'x..x..x.', kit: { hat: 'xoxoxoxo', kick: 'x..ox..o', clap: '..o..o..' }, lead: {
    A: 'G5:3 E5:3 B4:2 | C5:3 E5:3 -:2 | F5:3 D5:3 A4:2 | B4:4 -:4 | B4:3 D5:3 G5:2 | E5:3 C#5:3 -:2 | A5:2 F5:2 D5:2 F5:2 | G5:4 -:4',
    B: 'E5 G5 B5 G5 E5:2 D5:2 | C5:3 A4:3 -:2 | D5 F5 A5 F5 D5:2 C5:2 | B4:4 -:4 | G5 E5 D5 B4 D5:2 E5:2 | G5:3 E5:3 -:2 | F5 A5 F5 D5 A4:2 C5:2 | B4:4 -:4' }, plan: 'A pbh, A pbhk, B pbhkc, A pbhkc, B pbh, A pbhkc' }),
  SAINTS,
];

// ---------- Arcade Cabinet
const coin = { sound: 'chip', low: 'chip', chordal: 'chip', kit: { kick: 'x...x...x...x...', clap: CLAP, hat: OFF }, bass: 'x.o.x.o.x.o.x.o.' };
const ARCADE = [
  STARTER.find(s => s.id === 'koro'),
  track({ ...coin, id: 'clouds', title: 'Cloud Hopper', bpm: 132, chords: 'C G Am F', lead: { A: 'E5:2 G5:2 C6:4 B5:2 G5:2 E5:4 | D5:2 G5:2 B5:4 -:8 | C5:2 E5:2 A5:4 G5:2 E5:2 C5:4 | F5:2 A5:2 C6:4 -:8', B: 'C6:3 B5:3 G5:2 E5:4 G5:4 | B5:3 A5:3 G5:2 -:8 | A5:3 G5:3 E5:2 C5:4 E5:4 | F5:3 G5:3 A5:2 -:8' }, plan: 'A b, A kchb, B kchb, A kchb, B hb, A kchb, B kchb' }),
  track({ ...coin, id: 'bossdoor', title: 'Behind the Boss Door', bpm: 150, chords: 'Dm Bb C A', bass: 'x.xxo.x.x.xxo.x.', lead: { A: 'D5:2 F5:2 A5:2 F5:2 D5:2 F5:2 A5:4 | Bb5:4 A5:2 F5:2 -:8 | C5:2 E5:2 G5:2 E5:2 C5:2 E5:2 G5:4 | A5:4 G5:2 E5:2 -:8', B: 'A5:6 G5:2 F5:4 E5:4 | D5:6 F5:2 -:8 | G5:6 F5:2 E5:4 G5:4 | C#5:4 E5:4 -:8' }, plan: 'A b, A khb, B kchb, A kchb, B kchb, B hbr, A kchb, B kchb' }),
  track({ ...coin, id: 'parade', title: 'Pixel Parade', bpm: 116, chords: 'G D Em C', lead: { A: 'G5:2 G5:2 D5:2 G5:2 B5:4 A5:2 G5:2 | F#5:2 A5:2 D5:4 -:8 | E5:2 E5:2 B4:2 E5:2 G5:4 F#5:2 E5:2 | E5:2 G5:2 C5:4 -:8', B: 'B5:4 G5:2 A5:2 B5:4 D6:4 | A5:4 F#5:4 -:8 | G5:4 E5:2 F#5:2 G5:4 B5:4 | E5:4 C5:4 -:8' }, plan: 'A b, A kchb, B kchb, A kchb, B hb, A kchb' }),
  STARTER.find(s => s.id === 'grotto'),
];

const starter = ids => ids.split(' ').map(id => STARTER.find(s => s.id === id));
/** art: what the cover shows, drawn in a 40 x 40 box. */
export const ALBUMS = [
  { id: 'starter', title: 'First Spins', note: 'A bit of everything', color: '#5b7cf0', songs: STARTER, art: '<path d="M5 13l9 4M14 23l9 4M24 32l11 3" stroke-width="4.500"/><circle cx="25" cy="13" r="6" fill="currentColor"/>' },
  { id: 'holiday', title: 'Family Holiday', note: 'Carols and winter classics for everyone', color: '#1f9d63', songs: HOLIDAY, art: '<path d="M17 11h6M14 17h12M11 23h18M8 29h24" stroke-width="4"/><path d="M20 33v4" stroke-width="3"/><circle cx="20" cy="5" r="2.500" fill="currentColor"/>' },
  { id: 'party', title: 'Campus Party', note: 'House, trance, drum and bass, future bass', color: '#e0368c', songs: PARTY, art: '<circle cx="20" cy="21" r="13"/><path d="M20 2v6M7 21h26M20 8c-7 7-7 19 0 26M20 8c7 7 7 19 0 26M9.500 14h21M9.500 28h21"/>' },
  { id: 'classical', title: 'Concert Hall', note: 'The famous piano and orchestra pieces', color: '#b98324', songs: starter('elise canon turkish hall prelude plum ode'), art: '<path d="M6 34V12M13 34V8M20 34V5M27 34V8M34 34V12M4 35h32"/>' },
  { id: 'lofi', title: 'Late Night Lo\u2011Fi', note: 'Slow beats for studying', color: '#6a55c9', songs: LOFI, art: '<path d="M27 25A12 12 0 1 1 17 7a10 10 0 0 0 10 18z" fill="currentColor"/><path d="M29 9v4M27 11h4M34 17v3M32.500 18.500h3M6 35h28"/>' },
  { id: 'jazz', title: 'Corner Jazz Club', note: 'Ragtime, blues, swing and samba', color: '#c2542d', songs: JAZZ, art: '<rect x="5" y="8" width="30" height="25" rx="2"/><path d="M15 21v12M25 21v12"/><path d="M12.500 8h5v13h-5zM22.500 8h5v13h-5z" fill="currentColor"/>' },
  { id: 'arcade', title: 'Arcade Cabinet', note: '8-bit chip tunes', color: '#14889c', songs: ARCADE, art: '<path d="M5 32h6v-6h6v-6h6v-6h6V8h6v24z" fill="currentColor"/><path d="M8 8h4v4H8z"/>' },
  { id: 'folk', title: 'Folk Road Trip', note: 'Old songs from around the world', color: '#718a2c', songs: FOLK, art: '<circle cx="27" cy="12" r="5" fill="currentColor"/><path d="M3 31l10-14 8 10 5-6 11 10"/><path d="M3 35h34"/>' },
  { id: 'kids', title: 'Little Listeners', note: 'Nursery songs and rounds', color: '#d9762b', songs: KIDS, art: '<rect x="5" y="22" width="13" height="13" rx="2" fill="currentColor"/><rect x="22" y="22" width="13" height="13" rx="2"/><path d="M20 4l7.500 13h-15z"/>' },
];
export const STARTERS = STARTER;
/** Every built-in song once. */
export const SONGS = [...new Set(ALBUMS.flatMap(a => a.songs))];
