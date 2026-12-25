import '@fontsource-variable/instrument-sans/wdth.css';
import './style.css';
import { hitsFromNotes, breathe } from './songs.js';
import { ALBUMS, SONGS, STARTERS } from './albums.js';
import { parseMidi } from './midi.js';
import { pickHits, RATE } from './listen.js';
import { buildTrack } from './track.js';
import { createWorld, LIFT, PALETTES, MARBLES, WALLS } from './world.js';
import * as sound from './sound.js';
import { after, shuffled, musicIn } from './queue.js';
import { audiusLink, openAudius } from './audius.js';

const $ = id => document.getElementById(id);
const DEFAULTS = {
  song: 'canon', loop: false, autoNext: true, startOver: false, queue: '',
  sweep: 0.55, glide: 0.55, twists: 0.55, density: 0.5, layout: 1,
  mood: 'night', sunMoves: true, ink: 0.85, windows: 0.9, glow: 0.7, wall: 'panels',
  impact: 0.7, spill: true, sparks: true, trail: true, dust: true, beams: true, autoHide: true, bloom: 0.5, palette: 'song', keys: 'touch', marbleStyle: 'chrome',
  calm: 0.7, zoom: 1, lean: 0.5, quality: 'auto',
  voice: 'auto', speed: 1, music: 0.8, marble: 0.4, chime: 0.4, keySound: true,
};
const KEY = 'marble-run-music-box-8';
const knobs = { ...DEFAULTS };
try {
  // Settings from earlier visits come along, except where a default has changed since
  const read = v => JSON.parse(localStorage.getItem(v)), keep = (v, ...changed) => { const k = read(v); if (k) for (const c of changed) delete k[c]; return k; };
  const last = keep('marble-run-music-box-6', 'keys'); if (last?.chime === 0.75) delete last.chime; // the old default; a level someone picked stays
  const past = keep('marble-run-music-box-7', 'keys') ?? last ?? keep('marble-run-music-box-5', 'marbleStyle', 'keys', 'chime') ?? keep('marble-run-music-box-4', 'marbleStyle', 'song', 'palette', 'keys', 'chime') ?? keep('marble-run-music-box-3', 'marbleStyle', 'song', 'palette', 'keys', 'mood', 'chime') ?? {};
  const old = read(KEY) ?? past; for (const k in DEFAULTS) if (typeof old[k] === typeof DEFAULTS[k]) knobs[k] = old[k]; } catch { /* private mode or damaged data: defaults are fine */ }
if (matchMedia('(prefers-reduced-motion: reduce)').matches) Object.assign(knobs, { calm: 1, lean: 0, sparks: false });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(knobs)); } catch { /* storage blocked */ } };

const world = createWorld($('stage'), knobs);
let song, track, mode = 'ready', at = 0; // ready | playing | paused | done
const live = { slow: false, night: false };
const voice = () => knobs.voice !== 'auto' ? knobs.voice : song.buffer ? 'song' : song.voice;
const speed = () => knobs.speed * (live.slow ? 0.4 : 1);
const begin = () => sound.start(song, track, at, voice(), speed());

// ---------- Player
function load(next, { play = false } = {}) { sound.stop(); song = next; ahead = null; if (queue.includes(song)) place = queue.indexOf(song); make(); at = track.t0; setMode('ready'); if (play) go(); }
/** Builds the run for the current song and track settings. */
function make() {
  if (song.notes) { song.score = breathe(song.notes, song.cuts, knobs.glide); song.hits = hitsFromNotes(song.score); }
  track = buildTrack(song.hits, { seed: knobs.layout, sweep: knobs.sweep, twists: knobs.twists });
  song.end = Math.max(track.t1 + 1.6, song.buffer?.duration ?? 0);
  world.build(track, song.hits, song.end); drawStrip(); showSong();
}
/** Same song, new run: carries on from the same moment. */
function remake() { const t = at, on = mode === 'playing'; sound.stop(); make(); at = Math.min(t, song.end - 0.05); setMode('ready'); if (on) go(); }
async function go() {
  $('hint').classList.add('gone'); sound.wake(); await sound.resume();
  if (mode !== 'paused') { if (mode === 'done') at = track.t0 - LIFT; begin(); }
  setMode('playing');
}
function hold() { sound.pause(); setMode('paused'); }
function setMode(m) { mode = m; if (m !== 'ready') wakeUi(); const on = m === 'playing'; $('play').classList.toggle('on', on); $('play').lastElementChild.textContent = on ? 'Pause' : 'Play'; }
const toggle = () => mode === 'playing' ? hold() : go();
function seek(t) { at = Math.max(track.t0, Math.min(song.end - 0.05, t)); resound(); }
/** Restarts the scheduler in place after the position, speed or voice changes. */
function resound() { if (mode === 'playing') begin(); else { sound.stop(); if (mode === 'paused') setMode('ready'); } }

/** Moves song time on, and at the end loops, goes on to the next song, or stops. */
function tick(dt) {
  at = sound.songTime(dt) ?? at;
  const auto = knobs.autoNext && !knobs.loop;
  if (auto && song.end - at < 30) { const next = upNext(); if (next && next !== ahead) { ahead = next; prepare(next).catch(() => {}); } } // ready before it is needed; a failure is reported when its turn comes
  if (at < song.end) return;
  if (knobs.loop) { at = track.t0 - LIFT; begin(); return; }
  sound.stop(); at = song.end; setMode('done'); if (auto) advance();
}
setInterval(() => { if (document.hidden && mode === 'playing') tick(0); }, 500); // frames stop in a hidden tab, but the queue should not
let before = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - before) / 1000); before = now;
  if (mode === 'playing') { tick(dt); world.pace(dt); }
  world.frame(at, dt, now / 1000, { lightsOut: live.night });
  drawHead(); requestAnimationFrame(loop);
}

// ---------- The paper strip
/** A chrome marble, drawn r pixels wide around x, y. */
function ball(g, x, y, r) {
  const c = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r); c.addColorStop(0, '#fff'); c.addColorStop(0.35, '#dfe5f0'); c.addColorStop(0.75, '#939eb6'); c.addColorStop(1, '#535e79');
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
const strip = $('strip'), pen = strip.getContext('2d');
let paper = null, lastHead = '';
const inset = 9, toX = (t, w) => inset + (t - track.t0) / (song.end - track.t0) * (w - inset * 2);
function drawStrip() {
  if (!track) return;
  const w = strip.clientWidth, h = strip.clientHeight, q = Math.min(devicePixelRatio, 2); if (!w) return;
  strip.width = w * q; strip.height = h * q; paper = null; const low = h - 7;
  const marks = track.tiles, ps = marks.map(m => m.pitch), lo = ps.reduce((a, b) => Math.min(a, b)), hi = ps.reduce((a, b) => Math.max(a, b)), r = Math.max(1.2, Math.min(2.6, w / marks.length * 0.8));
  paper = [false, true].map(lit => { // punched paper: plain ahead of the marble, glowing behind it
    const c = document.createElement('canvas'); c.width = strip.width; c.height = strip.height; const g = c.getContext('2d'); g.scale(q, q);
    g.fillStyle = lit ? '#0b0f1d' : '#e8ebf1'; g.fillRect(0, 0, w, low); g.fillStyle = '#8b96b0'; g.fillRect(0, h - 2, w, 2);
    g.fillStyle = lit ? '#39425f' : '#b9c0d0'; for (let x = 6; x < w; x += 12) for (const y of [4, low - 4]) { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
    for (const m of marks) { g.fillStyle = lit ? '#' + m.color.getHexString() : '#2c3654'; g.beginPath(); g.arc(toX(m.t, w), low - 10 - (m.pitch - lo) / Math.max(1, hi - lo) * (low - 20), r, 0, 7); g.fill(); }
    return c;
  });
  const tally = {}; for (const m of marks) { const c = m.color.getHexString(); tally[c] = (tally[c] ?? 0) + 1; }
  document.documentElement.style.setProperty('--song', `#${Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0]}`); // the controls take on the song's main color
  strip.setAttribute('aria-valuemax', Math.round(song.end)); lastHead = '';
}
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
function drawHead() {
  if (!paper || !strip.clientWidth) return; // nothing to draw on while the player is tucked away
  const w = strip.width, x = Math.round(toX(Math.max(track.t0, at), strip.clientWidth) * (w / strip.clientWidth)), label = `${mmss(at)} / ${mmss(song.end)}`;
  if (lastHead === x + label) return;
  lastHead = x + label;
  pen.clearRect(0, 0, w, strip.height); pen.drawImage(paper[0], 0, 0); if (x > 0) pen.drawImage(paper[1], 0, 0, x, strip.height, 0, 0, x, strip.height);
  const q = w / strip.clientWidth, r = 7 * q, y = strip.height - 2 * q - r; pen.fillStyle = '#141a2e'; pen.fillRect(x - q, 0, 2 * q, y); pen.fillStyle = '#fff'; pen.fillRect(x, 0, q, y); ball(pen, x, y, r);
  if ($('clock').textContent !== label) { $('clock').textContent = label; strip.setAttribute('aria-valuenow', Math.round(Math.max(0, at))); strip.setAttribute('aria-valuetext', label); }
}
const scrub = e => { const b = strip.getBoundingClientRect(); seek(track.t0 + (e.clientX - b.left - inset) / (b.width - inset * 2) * (song.end - track.t0)); };
let wasPlaying = false;
strip.addEventListener('pointerdown', e => { strip.setPointerCapture(e.pointerId); wasPlaying = mode === 'playing'; if (wasPlaying) { sound.stop(); setMode('ready'); } scrub(e); });
strip.addEventListener('pointermove', e => { if (strip.hasPointerCapture(e.pointerId)) scrub(e); });
strip.addEventListener('lostpointercapture', () => { if (wasPlaying) go(); wasPlaying = false; });
strip.addEventListener('keydown', e => { const d = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2, PageUp: 10, PageDown: -10, Home: -1e9, End: 1e9 }[e.key]; if (d) { e.preventDefault(); seek(at + d); } });
new ResizeObserver(drawStrip).observe(strip);


// ---------- Settings: one table describes every control
const pct = v => `${Math.round(v * 100)}%`;
const range = (key, name, then, { min = 0, max = 1, step = 0.05, show = pct, late = false } = {}) => ({ kind: 'range', key, name, then, min, max, step, show, late });
const chips = (key, name, options, then) => ({ kind: 'chips', key, name, options, then }), check = (key, name, then) => ({ key, name, then });
const levels = () => { sound.levels.music = knobs.music; sound.levels.marble = knobs.marble; sound.levels.keys = knobs.keySound ? knobs.chime : 0; sound.applyLevels(); };
const recolor = () => { world.paint(); drawStrip(); };
const TABS = {
  Songs: 'songs', Yours: 'yours', Queue: 'queue',
  Track: [
    range('sweep', 'Sideways travel', remake, { late: true }), range('glide', 'Silent rail rides', remake, { late: true }), range('twists', 'Loop-the-loops', remake, { late: true }),
    range('density', 'Bounces in recordings', () => { if (!song.heard) return; const hits = pickHits(song.heard, knobs.density); if (hits.length) { song.hits = hits; remake(); } }, { late: true }),
    { kind: 'button', name: 'Build a different layout', then: () => { knobs.layout++; remake(); } },
  ],
  Light: [
    chips('mood', 'Time of day', { auto: 'Auto', day: 'Day', dusk: 'Dusk', night: 'Night' }), chips('wall', 'Wall', WALLS), { kind: 'checks', items: [check('sunMoves', 'Sun moves')] },
    range('ink', 'Shadow strength'), range('windows', 'Window light'), range('glow', 'Marble glow'),
  ],
  Effects: [
    range('impact', 'Note impact'), range('bloom', 'Neon haze'), chips('palette', 'Colors', PALETTES, recolor), chips('marbleStyle', 'Marble', MARBLES, world.setMarble),
    chips('keys', 'Keys', { color: 'Always colorful', touch: 'Color on touch' }),
    { kind: 'checks', items: [check('spill', 'Key light on wall'), check('sparks', 'Dust off keys'), check('trail', 'Trail'), check('dust', 'Dust in the air'), check('beams', 'Light beams')] },
  ],
  Camera: [
    range('zoom', 'Distance', null, { min: 0.6, max: 1.8 }), range('calm', 'Calmness', world.plan), range('lean', 'Lean into turns'),
    chips('quality', 'Detail', { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' }, world.setQuality), { kind: 'checks', items: [check('autoHide', 'Hide controls while playing')] },
  ],
  Sound: [
    chips('voice', 'Tiles sound like', { auto: 'Match the song', ...sound.VOICES }, () => { if (mode === 'playing') resound(); else { sound.wake(); sound.stop(); if (mode === 'paused') setMode('ready'); sound.resume(); sound.playNote(voice(), 72); } }),
    range('chime', 'Key sound', () => { knobs.keySound = knobs.chime > 0; save(); levels(); show(); }), range('music', 'Song volume', levels), range('marble', 'Marble knocks', levels), range('speed', 'Speed', resound, { min: 0.25, max: 1.5, show: v => `${v.toFixed(2)}×`, late: true }),
  ],
};
const controls = [];
function changed(c) { save(); show(); c.then?.(); }
function control(c) {
  if (c.kind === 'button') { const b = Object.assign(document.createElement('button'), { className: 'wideBtn', textContent: c.name, onclick: () => { c.then(); save(); } }); return b; }
  if (c.kind === 'checks') { const box = Object.assign(document.createElement('div'), { className: 'checks' }); for (const i of c.items) { const l = Object.assign(document.createElement('label'), { className: 'check' }), n = Object.assign(document.createElement('input'), { type: 'checkbox', id: i.key }); n.onchange = () => { knobs[i.key] = n.checked; changed(i); }; l.append(n, i.name); box.append(l); controls.push(() => { n.checked = knobs[i.key]; }); } return box; }
  if (c.kind === 'range') {
    const l = Object.assign(document.createElement('label'), { className: 'slide', innerHTML: `<span>${c.name}<output></output></span>` }), n = Object.assign(document.createElement('input'), { type: 'range', id: c.key, min: c.min, max: c.max, step: c.step });
    // Rebuilding the run waits for the slider to be let go; everything else follows it live.
    const say = () => { l.querySelector('output').textContent = c.key === 'density' && song?.heard ? `${song.hits.length} tiles` : c.show(Number(n.value)); n.style.setProperty('--at', `${(n.value - c.min) / (c.max - c.min) * 100}%`); };
    n.oninput = () => { say(); if (!c.late) { knobs[c.key] = Number(n.value); changed(c); } }; if (c.late) n.onchange = () => { knobs[c.key] = Number(n.value); changed(c); show(); };
    l.append(n); controls.push(() => { n.value = knobs[c.key]; say(); if (c.key === 'density') l.hidden = !song?.heard; if (c.key === 'glide') l.hidden = Boolean(song?.heard); }); return l;
  }
  const f = Object.assign(document.createElement('fieldset'), { innerHTML: `<legend>${c.name}</legend><div class="chips" role="radiogroup" aria-label="${c.name}"></div>` }), box = f.lastElementChild; f.id = `pick-${c.key}`;
  for (const [v, name] of Object.entries(c.options)) { const b = Object.assign(document.createElement('button'), { textContent: name }); b.dataset.v = v; b.setAttribute('role', 'radio'); b.onclick = () => { knobs[c.key] = v; changed(c); }; box.append(b); }
  arrows(box); controls.push(() => { for (const b of box.children) { const on = b.dataset.v === knobs[c.key]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } }); return f;
}
/** Arrow keys move through a group of choices, as people expect. */
function arrows(box) { box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.querySelectorAll('[role]:not([hidden])')], b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; b.focus(); b.click(); }); }
// The two sounds people reach for most are always on the player; the same settings also live under Sound
for (const [c, id] of [[range('music', 'Song volume', levels), 'volume'], [{ kind: 'checks', items: [check('keySound', 'Key sound', () => { if (knobs.keySound && !knobs.chime) { knobs.chime = DEFAULTS.chime; save(); show(); } levels(); })] }, '']]) { const e = control(c); if (id) e.querySelector('input').id = id; $('mix').append(e); }
let tab = 'Track';
/** The opening notes of a song as holes in its card. */
function punched(s) {
  const marks = s.punch ?? hitsFromNotes(s.notes).slice(0, 30).map(h => [h.t, h.pitch]), ts = marks.map(m => m[0]), ps = marks.map(m => m[1]), a = Math.min(...ts), b = Math.max(...ts), lo = Math.min(...ps), hi = Math.max(...ps);
  return `<svg viewBox="0 0 150 16" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${marks.map(([t, p]) => `<circle cx="${(2 + (t - a) / (b - a) * 146).toFixed(1)}" cy="${(14 - (p - lo) / Math.max(1, hi - lo) * 12).toFixed(1)}" r="1.700"/>`).join('')}</svg>`;
}
for (const [name, list] of Object.entries(TABS)) {
  const b = Object.assign(document.createElement('button'), { textContent: name === 'Yours' ? 'Your music' : name, id: `tab-${name}` }); b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', `page-${name}`); b.onclick = () => openPanel(name); $('tabs').append(b);
  const p = Object.assign(document.createElement('div'), { className: 'page', id: `page-${name}` }); p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); $('pages').append(p);
  if (list === 'songs') p.innerHTML = `<div id="shelf" role="group" aria-label="Albums">${ALBUMS.map(a => `<button data-album="${a.id}" style="--c:${a.color}"><i><svg viewBox="0 0 40 40" aria-hidden="true">${a.art}</svg></i>${a.title}</button>`).join('')}</div>
    <div id="sleeve"><h2 id="albumName"></h2><p id="albumNote"></p><button id="albumPlay">Play album</button><button id="albumAdd">Add to queue</button></div><div class="songs"></div>`;
  else if (list === 'yours') p.innerHTML = `<div class="own"><label id="drop"><input id="file" type="file" multiple accept="audio/*,video/mp4,.mid,.midi,.mp3,.wav,.m4a,.ogg,.flac"><strong>Use your own songs or MIDI</strong><span>Choose files, or drop songs or a whole folder anywhere. They never leave this device.</span></label><div class="row"><button id="mic">Record the mic</button><button id="keys">Play it on keys</button></div></div>
    <form id="link"><a id="browse" href="https://audius.co/trending/playlists" target="_blank" rel="noopener">Browse Audius<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></svg></a><input id="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-label="Audius link" placeholder="Paste an Audius playlist or song link"><button>Play link</button><small>Audius <a href="https://audius.co/legal/api-terms" target="_blank" rel="noopener">terms</a> and <a href="https://audius.co/legal/privacy-policy" target="_blank" rel="noopener">privacy</a></small></form>`;
  else if (list === 'queue') {
    p.innerHTML = '<ol id="queue"></ol><div class="row"><button id="queueMix">Shuffle</button><button id="queueAll">First Spins</button></div>';
    p.append(control({ kind: 'checks', items: [check('autoNext', 'Play the next song automatically', showQueue), check('startOver', 'Start over after the last song', showQueue)] }));
  } else p.append(...list.map(control));
}
arrows($('tabs'));
const dice = Object.assign(document.createElement('button'), { className: 'dice', textContent: 'Surprise me' }), bead = Object.assign(document.createElement('i'), { id: 'bead' }); $('tabs').append(dice, bead);
dice.onclick = () => {
  const old = { ...knobs }, any = o => Object.keys(o)[Math.floor(Math.random() * Object.keys(o).length)], r = (a, b) => Math.round((a + Math.random() * (b - a)) * 20) / 20;
  Object.assign(knobs, { sweep: r(0.2, 1), glide: r(0.2, 1), twists: r(0.3, 1), layout: knobs.layout + 1, wall: any(WALLS), palette: any(PALETTES), marbleStyle: any(MARBLES), mood: ['night', 'night', 'auto', 'dusk', 'day'][Math.floor(Math.random() * 5)], impact: r(0.5, 1), bloom: r(0.3, 1), glow: r(0.4, 1), zoom: r(0.85, 1.25) });
  refresh(); say('New mix.', ['Undo', () => { Object.assign(knobs, old); refresh(); }]);
};
function show() { for (const c of controls) c(); $('loop').setAttribute('aria-pressed', knobs.loop); }
/** Applies every setting at once, after a reset, undo or shuffle. */
function refresh() { save(); levels(); world.setQuality(); remake(); show(); }
function showSong() { $('title').textContent = song.title; $('by').replaceChildren(song.page ? Object.assign(document.createElement('a'), { textContent: `${song.by} on Audius`, href: song.page, target: '_blank', rel: 'noopener' }) : song.by); markSong(); show(); showQueue(); }
// ---------- Albums
let album = ALBUMS[0];
function markSong() { for (const b of document.querySelectorAll('.songs button')) b.setAttribute('aria-current', b.dataset.id === song?.id); }
function showAlbum(a) {
  album = a; for (const b of $('shelf').children) b.setAttribute('aria-pressed', b.dataset.album === a.id);
  $('albumName').textContent = a.title; $('albumNote').textContent = `${a.note}. ${a.songs.length} songs.`;
  document.querySelector('.songs').innerHTML = a.songs.map(s => `<button data-id="${s.id}">${s.title}<span>${s.by}</span>${punched(s)}</button>`).join(''); markSong();
}
$('shelf').onclick = e => { const id = e.target.closest('button')?.dataset.album; if (id) showAlbum(ALBUMS.find(a => a.id === id)); };
$('albumPlay').onclick = () => playAll([...album.songs], `Playing ${album.title}.`);
$('albumAdd').onclick = () => {
  const old = queue, fresh = album.songs.filter(s => !queue.includes(s)); if (!fresh.length) return say(`${album.title} is already in the queue.`);
  setQueue([...queue, ...fresh]); say(`Added ${fresh.length} ${fresh.length === 1 ? 'song' : 'songs'} from ${album.title}.`, ['Undo', () => setQueue(old)]);
};
document.querySelector('.songs').onclick = e => { const id = e.target.closest('button')?.dataset.id; if (!id) return; const s = SONGS.find(q => q.id === id); if (queue.includes(s)) open(s); else playNow([s]); openPanel('Songs'); };

const LISTS = ['Songs', 'Yours', 'Queue'];
function openPanel(name) {
  const on = Boolean(name); if (on) { tab = name; if (!$('piano').hidden) showPiano(false); }
  $('panel').hidden = !on; const list = LISTS.includes(tab); $('openSongs').setAttribute('aria-expanded', on && list); $('openSettings').setAttribute('aria-expanded', on && !list); if (on) $('hint').classList.add('gone');
  for (const k in TABS) { $(`page-${k}`).hidden = k !== tab; $(`tab-${k}`).setAttribute('aria-selected', k === tab); $(`tab-${k}`).tabIndex = k === tab ? 0 : -1; $(`tab-${k}`).hidden = list !== LISTS.includes(k); }
  dice.hidden = list; rest();
}
/** The marble on the rail sits under the open tab. */
function rest() { const b = $(`tab-${tab}`); if (b.offsetWidth) bead.style.setProperty('--x', `${b.offsetLeft + b.offsetWidth / 2}px`); }
addEventListener('resize', rest); document.fonts?.ready.then(rest);
let lastTab = 'Track', lastList = 'Songs';
const onList = () => LISTS.includes(tab);
$('openSongs').onclick = () => { if (onList()) lastList = tab; openPanel(!$('panel').hidden && onList() ? null : lastList); };
$('openSettings').onclick = () => { if (!onList()) lastTab = tab; openPanel(!$('panel').hidden && !onList() ? null : lastTab); };
$('close').onclick = () => { const b = onList() ? 'openSongs' : 'openSettings'; openPanel(null); $(b).focus(); };
// Keep the marble centered in whatever space the dock leaves free
const insetFor = () => { world.aim.inset = document.body.classList.contains('watching') ? 0 : Math.min(innerHeight * 0.6, Math.max(0, $('dock').offsetHeight - 60)); };
new ResizeObserver(insetFor).observe($('dock'));

// While a song plays and nobody is reaching for the controls, only the marble is left on screen
let idle; const stay = () => mode !== 'playing' || !knobs.autoHide || !$('panel').hidden || !$('piano').hidden || $('toast').classList.contains('show') || document.querySelector('#dock :focus-visible, header :focus-visible, #dock :hover, header :hover');
function wakeUi() { document.body.classList.remove('watching'); insetFor(); clearTimeout(idle); idle = setTimeout(function rest() { if (stay()) { idle = setTimeout(rest, 1000); return; } document.body.classList.add('watching'); insetFor(); }, 2600); }
for (const e of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(e, wakeUi, { passive: true });
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});

// ---------- Player buttons
$('play').onclick = toggle;
$('again').onclick = () => { at = track.t0; if (mode === 'playing') begin(); else { sound.stop(); setMode('ready'); go(); } };
$('loop').onclick = () => { knobs.loop = !knobs.loop; save(); show(); if (knobs.loop && mode === 'done') go(); };
const flip = (id, fn) => { $(id).onclick = () => { const on = $(id).getAttribute('aria-pressed') !== 'true'; $(id).setAttribute('aria-pressed', on); fn(on); }; };
flip('slow', on => { live.slow = on; resound(); }); flip('night', on => { live.night = on; });
flip('muffle', on => { sound.live.muffle = on; sound.applyLive(); }); flip('echo', on => { sound.live.echo = on; sound.applyLive(); });
$('reset').onclick = () => {
  const old = { knobs: { ...knobs }, song, queue }; for (const id of ['slow', 'night', 'muffle', 'echo']) if ($(id).getAttribute('aria-pressed') === 'true') $(id).click();
  Object.assign(knobs, DEFAULTS); Object.assign(world.aim, { yaw: 0, pitch: 0, zoom: 1 }); refresh(); setQueue([...STARTERS]); showAlbum(ALBUMS[0]); open(STARTERS[0], false);
  say('Everything is back to how it started.', ['Undo', () => { Object.assign(knobs, old.knobs); refresh(); setQueue(old.queue); open(old.song, false); }]);
};
let hush;
function say(text, action) {
  const t = $('toast'); t.textContent = text; clearTimeout(hush);
  if (action) t.append(Object.assign(document.createElement('button'), { textContent: action[0], onclick: () => { t.classList.remove('show'); action[1](); } }));
  t.classList.add('show'); hush = setTimeout(() => t.classList.remove('show'), action ? 9000 : 5500);
}

// ---------- Your own music
const paint = () => new Promise(r => setTimeout(r));
const busy = text => { $('wait').hidden = !text; $('wait').firstElementChild.textContent = text || ''; };
/** Turns recorded sound into {buffer, heard, hits}. */
async function listen(data, report) {
  let buffer;
  try { buffer = await sound.wake().decodeAudioData(data); } catch { throw new Error('That file could not be read as sound. Try an MP3, WAV, M4A, OGG or MIDI file.'); }
  if (buffer.duration > 900) throw new Error('That is longer than 15 minutes. Try a shorter piece.');
  const flat = new OfflineAudioContext(1, Math.ceil(buffer.duration * RATE), RATE);
  const src = new AudioBufferSourceNode(flat, { buffer }); src.connect(flat.destination); src.start();
  const mono = (await flat.startRendering()).getChannelData(0), density = knobs.density, ear = new Worker(new URL('./ear.js', import.meta.url), { type: 'module' });
  try {
    const { heard, hits } = await new Promise((done, fail) => {
      ear.onmessage = e => e.data.hits ? done(e.data) : report(`Listening for notes, ${Math.round(e.data.p * 100)}%`);
      ear.onerror = () => fail(new Error('Something went wrong while listening to that recording.'));
      ear.postMessage({ mono, density });
    });
    if (!hits.length) throw new Error('No clear notes or beats were heard in that recording.');
    return { buffer, heard, hits, density };
  } finally { ear.terminate(); }
}
const isReady = s => Boolean(s.notes || s.buffer);
let waiting = null; // the song someone is waiting for, so only its progress is shown
/** Gets a song ready to play. Does nothing if it already is, and joins in if that is under way. */
function prepare(s) {
  if (isReady(s)) return Promise.resolve();
  return s.coming ??= (async () => {
    let data;
    if (s.raw) data = await s.raw.arrayBuffer();
    else { const got = await fetch(s.file, s.page ? { cache: 'no-store', signal: AbortSignal.timeout(90000) } : {}).catch(() => null); if (!got?.ok) throw new Error('That song could not be downloaded. Check your connection and try again.'); data = await got.arrayBuffer().catch(() => { throw new Error('The connection was lost while that song was loading. Try again.'); }); }
    if (/\.midi?$/i.test(s.raw?.name || '') || new TextDecoder().decode(data.slice(0, 4)) === 'MThd') s.notes = parseMidi(data);
    else Object.assign(s, await listen(data, text => { if (waiting === s) busy(text); }));
  })().finally(() => { s.coming = null; });
}

// ---------- The queue: what plays, and in which order
const inOrder = () => { const q = knobs.queue.split(',').map(id => SONGS.find(s => s.id === id)).filter(Boolean); return q.length ? q : [...STARTERS]; };
let queue = inOrder(), place = 0, asked = 0, ahead = null;
const upNext = () => after(queue, song, place, knobs.startOver);
function setQueue(list) {
  const i = queue.indexOf(song); place = i >= 0 ? i : queue.slice(0, place).filter(s => list.includes(s)).length;
  queue = list; const ids = queue.filter(s => SONGS.includes(s)).map(s => s.id).join(); knobs.queue = ids === STARTERS.map(s => s.id).join() ? '' : ids; save(); showQueue();
}
/** Plays a song from the queue or the list, preparing it first if needed. False if it cannot be played. */
async function open(s, play = true) {
  const mine = ++asked; waiting = null; busy('');
  if (!isReady(s)) {
    if (mode === 'playing') hold();
    waiting = s; busy(s.raw ? 'Reading the file' : 'Fetching the song');
    try { await prepare(s); } catch (e) {
      if (mine !== asked) return true;
      say(s.raw || s.page ? `${s.title}: ${e.message}` : e.message); if (s.raw) setQueue(queue.filter(q => q !== s)); return false;
    } finally { if (mine === asked) { waiting = null; busy(''); } }
    if (mine !== asked) return true;
  }
  if (s.heard && s.density !== knobs.density) { const hits = pickHits(s.heard, knobs.density); if (hits.length) Object.assign(s, { hits, density: knobs.density }); }
  if (SONGS.includes(s)) { knobs.song = s.id; save(); }
  load(s, { play });
  const soon = upNext(); for (const q of queue) if ((q.raw || q.page) && q !== s && q !== soon) for (const k of ['buffer', 'heard', 'hits']) delete q[k]; // decoded sound is large, so a long playlist keeps only what it needs
  return true;
}
/** On to the next song that can be played. */
async function advance() {
  for (let from = song, tries = queue.length; tries > 0; tries--) {
    const next = after(queue, from, place, knobs.startOver); if (!next) return say('That was the last song in the queue.');
    if (await open(next)) return;
    if (queue.includes(next)) from = next;
  }
}
/** Puts songs right after the current one and starts the first. */
function playNow(songs) {
  const i = queue.indexOf(song), at = i < 0 ? place : i + 1; setQueue([...queue.slice(0, at), ...songs, ...queue.slice(at)]); openPanel(null); return open(songs[0]);
}
const mine = (raw, title = raw.name.replace(/\.[^.]+$/, '')) => ({ title, by: 'Your song', voice: song.voice, raw });
/** One file plays at once. Several become the queue. */
function takeFiles(files) {
  const songs = (files.length > 1 ? musicIn(files) : files).map(f => mine(f));
  if (!songs.length) return say('There is no music in there. Try MP3, WAV, M4A, OGG, FLAC or MIDI files.');
  if (songs.length === 1) return playNow(songs);
  return playAll(songs, `Your ${songs.length} songs are now the queue.`);
}
/** Makes these songs the queue and starts it. */
function playAll(songs, text) {
  const old = queue; setQueue(songs); place = 0; showQueue(); openPanel(null);
  say(text, ['Keep the others too', () => setQueue([...queue, ...old.filter(s => !queue.includes(s))])]);
  return open(songs[0]).then(ok => ok || advance());
}
async function takeLink(text) {
  const link = audiusLink(text); if (!link) return say('Paste the link of an Audius playlist, album or song. It starts with audius.co.');
  busy('Opening the link');
  try {
    const { name, songs, left } = await openAudius(link), skipped = left ? ` ${left} could not be used: locked, over 15 minutes, or not open to adapting.` : '';
    if (!songs.length) throw new Error(`Nothing in \u201c${name}\u201d can be played here. Its songs are locked, over 15 minutes, or not open to adapting.`);
    for (const s of songs) s.voice = song.voice;
    $('url').value = '';
    if (songs.length === 1) { if (left) say(`Playing the one song that can be used from \u201c${name}\u201d.`); return await playNow(songs); }
    return await playAll(songs, `${songs.length} songs from \u201c${name}\u201d are now the queue.${skipped}`);
  } catch (e) { busy(''); say(e.message); }
}
$('browse').onclick = () => { $('url').focus(); say('On Audius, open a playlist or song, copy its link, then come back and paste it here.'); }; // the box is ready for a paste on return
$('link').onsubmit = e => { e.preventDefault(); takeLink($('url').value); };
const takeFile = (file, title) => playNow([mine(file, title)]);
/** Everything that was dropped, including what is inside folders. */
async function dropped(transfer) {
  const flat = [...transfer.files], entries = [...transfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean); if (!entries.some(e => e.isDirectory)) return flat;
  const open = async e => { if (e.isFile) return [await new Promise((ok, no) => e.file(ok, no))]; const r = e.createReader(), all = []; for (let some; (some = await new Promise((ok, no) => r.readEntries(ok, no))).length;) all.push(...some); return (await Promise.all(all.map(open))).flat(); };
  return (await Promise.all(entries.map(open))).flat();
}
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) takeFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', async e => { e.preventDefault(); document.body.classList.remove('over'); try { const f = await dropped(e.dataTransfer); if (f.length) takeFiles(f); } catch { say('Those files could not be read. Try dropping them again.'); } });

function showQueue() {
  const list = $('queue'), soon = song && upNext(); $('next').hidden = !soon; if (soon) { $('nextName').textContent = soon.title; $('next').setAttribute('aria-label', `Next song: ${soon.title}`); }
  const button = (text, label, onclick) => { const b = Object.assign(document.createElement('button'), { onclick }); if (label) b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${text}"/></svg>`; else b.textContent = text; if (label) b.setAttribute('aria-label', label); return b; };
  list.replaceChildren(...queue.map((s, i) => {
    const li = document.createElement('li'), name = button(s.title, '', () => open(s)); if (s === song) li.setAttribute('aria-current', 'true'); name.title = `${s.title}, ${s.by}`;
    const up = button('M12 20V5M5 12l7-7 7 7', `Move ${s.title} up`, () => { const q = [...queue]; [q[i - 1], q[i]] = [q[i], q[i - 1]]; setQueue(q); list.children[i - 1].children[1].focus(); }); up.disabled = !i;
    li.append(name, up, button('M6 6l12 12M18 6L6 18', `Remove ${s.title}`, () => { const old = queue; setQueue(queue.filter(q => q !== s)); (list.children[Math.min(i, queue.length - 1)]?.lastElementChild ?? $('queueAll')).focus(); say(`Removed ${s.title}.`, ['Undo', () => setQueue(old)]); })); return li;
  }));
}
$('next').onclick = $('skip').onclick = advance;
/** Back to the song before this one, or to the start of the first song. */
$('back').onclick = () => {
  const i = queue.indexOf(song), before = queue[(i < 0 ? place : i) - 1] ?? (knobs.startOver ? queue.at(-1) : null);
  if (before && before !== song) open(before); else { $('again').click(); say('That is the first song, so it starts again.'); }
};
$('queueMix').onclick = () => setQueue(shuffled(queue, song));
$('queueAll').onclick = () => { const old = queue; setQueue([...STARTERS]); say('The queue is back to First Spins.', ['Undo', () => setQueue(old)]); };

let recorder = null;
$('mic').onclick = async () => {
  if (recorder) return recorder.stop();
  if (mode === 'playing') hold();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), parts = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => parts.push(e.data);
    recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); recorder = null; $('mic').classList.remove('live'); $('mic').textContent = 'Record the mic'; takeFile(new Blob(parts), 'My recording'); };
    recorder.start(); $('mic').classList.add('live'); $('mic').textContent = 'Stop and build';
  } catch { recorder = null; say('The microphone is not available. Allow it in your browser and try again.'); }
};

// On-screen keys
const WHITE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84], BLACK = [61, 63, 66, 68, 70, 73, 75, 78, 80, 82], KEYS = 'awsedftgyhujkolp;\'';
const letter = m => KEYS[m - 60]?.toUpperCase() ?? '';
$('ivory').innerHTML = WHITE.map(m => `<span class="w" data-m="${m}">${letter(m)}</span>`).join('') + BLACK.map(m => `<span class="b" data-m="${m}" style="left:${WHITE.filter(w => w < m).length / WHITE.length * 100}%"></span>`).join('');
let tune = [];
const lightKey = (m, on) => $('ivory').querySelector(`[data-m="${m}"]`)?.classList.toggle('down', on);
function press(m) { sound.resume(); sound.playNote(voice(), m); tune.push({ t: performance.now() / 1000, dur: 0.35, midi: m, vel: 0.8 }); lightKey(m, true); setTimeout(lightKey, 160, m, false); $('pianoDone').disabled = false; $('pianoSay').textContent = `${tune.length} ${tune.length === 1 ? 'note' : 'notes'} so far. Your timing is kept.`; }
function showPiano(on) { $('piano').hidden = !on; $('deck').hidden = on; if (on) openPanel(null); $('hint').classList.add('gone'); if (on) { sound.stop(); setMode('ready'); sound.wake(); sound.resume(); tune = []; $('pianoDone').disabled = true; $('pianoSay').textContent = 'Play a tune by mouse, touch, or the letter keys.'; } else drawStrip(); }
$('keys').onclick = () => showPiano($('piano').hidden);
let sliding = null;
$('ivory').addEventListener('pointerdown', e => { const m = e.target.dataset.m; e.target.releasePointerCapture?.(e.pointerId); if (m) { sliding = m; press(Number(m)); } });
$('ivory').addEventListener('pointerover', e => { const m = e.target.dataset.m; if (sliding && m && m !== sliding && e.buttons) { sliding = m; press(Number(m)); } });
addEventListener('pointerup', () => { sliding = null; });
$('pianoCancel').onclick = () => showPiano(false);
$('pianoDone').onclick = () => { const first = tune[0].t, notes = tune.map(n => ({ ...n, t: n.t - first })); showPiano(false); playNow([{ title: 'My tune', by: 'Played by you', voice: song.voice, notes }]); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('piano').hidden) showPiano(false); else if (!$('panel').hidden) $('close').click(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (!$('piano').hidden) { const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); press(60 + i); } return; }
  if (e.key === ' ' && !e.target.closest('button, input, a')) { e.preventDefault(); toggle(); }
});

// ---------- Looking around
const stage = $('stage'), touches = new Map(); let spread = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), zoom = k => { world.aim.zoom = clamp(world.aim.zoom * k, 0.5, 1.9); };
stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); spread = 0; });
stage.addEventListener('pointermove', e => {
  const was = touches.get(e.pointerId); if (!was) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 1) { world.aim.yaw = clamp(world.aim.yaw - (e.clientX - was[0]) * 0.004, -0.95, 0.95); world.aim.pitch = clamp(world.aim.pitch + (e.clientY - was[1]) * 0.004, -0.8, 0.8); }
  else { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) zoom(spread / d); spread = d; }
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { touches.delete(e.pointerId); spread = 0; });
stage.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012)); }, { passive: false });
stage.addEventListener('dblclick', () => Object.assign(world.aim, { yaw: 0, pitch: 0, zoom: 1 }));

levels(); show();
load(STARTERS[0]); { const s = SONGS.find(q => q.id === knobs.song); if (s && s !== STARTERS[0]) open(s, false); showAlbum(ALBUMS.find(a => a.songs.includes(s)) ?? ALBUMS[0]); }
requestAnimationFrame(loop);
// For automated checks only
window.__run = { seek, go, knobs, takeFile, takeFiles, takeLink, queue: () => queue.map(s => s.title), advance, world, sound, state: () => ({ mode, at, end: song.end, t0: track.t0, tiles: track.tiles.length, title: song.title }), track: () => track };
