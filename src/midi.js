// Minimal Standard MIDI File reader: notes with real times, tempo changes included, drums left out.
export function parseMidi(buffer) {
  const d = new DataView(buffer), bad = why => { throw new Error(`This MIDI file could not be read (${why}).`); };
  const tag = p => String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3));
  if (d.byteLength < 14 || tag(0) !== 'MThd') bad('no header');
  const tracks = d.getUint16(10), division = d.getUint16(12);
  let pos = 8 + d.getUint32(4);
  const tempos = [{ tick: 0, us: 500000 }], raw = [];
  for (let k = 0; k < tracks && pos + 8 <= d.byteLength; k++) {
    const size = d.getUint32(pos + 4), isTrack = tag(pos) === 'MTrk';
    let p = pos + 8, tick = 0, status = 0;
    const end = Math.min(d.byteLength, p + size), open = new Map();
    pos = p + size;
    if (!isTrack) continue;
    const byte = () => p < end ? d.getUint8(p++) : bad('cut short');
    const vlq = () => { let v = 0, b; do { b = byte(); v = v * 128 + (b & 127); } while (b & 128); return v; };
    while (p < end) {
      tick += vlq();
      let b = byte();
      if (b < 128) { if (!status) bad('stray data'); p--; b = status; } else if (b < 0xf0) status = b;
      if (b === 0xff) {
        const type = byte(), len = vlq();
        if (type === 0x51 && len === 3 && p + 3 <= end) tempos.push({ tick, us: (d.getUint8(p) << 16) | d.getUint16(p + 1) });
        p += len;
        if (type === 0x2f) break;
      } else if (b >= 0xf0) p += vlq();
      else {
        const kind = b >> 4, ch = b & 15, a = byte(), v = kind === 12 || kind === 13 ? 0 : byte(), key = ch * 128 + a;
        if (ch === 9) continue;
        if (kind === 9 && v > 0) { const n = { tick, end: tick, midi: a, vel: v / 127 }; open.set(key, n); raw.push(n); }
        else if (kind === 8 || kind === 9) { const n = open.get(key); if (n) { n.end = tick; open.delete(key); } }
      }
    }
  }
  tempos.sort((a, b) => a.tick - b.tick);
  const smpte = division & 0x8000 ? 1 / ((256 - (division >> 8)) * (division & 255)) : 0;
  let at = 0;
  tempos.forEach((q, i) => { if (i) at += (q.tick - tempos[i - 1].tick) * tempos[i - 1].us / 1e6 / division; q.at = at; });
  const time = tick => {
    if (smpte) return tick * smpte;
    let q = tempos[0];
    for (const c of tempos) { if (c.tick > tick) break; q = c; }
    return q.at + (tick - q.tick) * q.us / 1e6 / division;
  };
  const notes = raw.map(n => ({ t: time(n.tick), dur: Math.max(0.05, time(n.end) - time(n.tick)), midi: n.midi, vel: n.vel })).sort((a, b) => a.t - b.t);
  if (!notes.length) bad('it has no notes');
  const first = notes[0].t;
  for (const n of notes) n.t -= first;
  return notes;
}
