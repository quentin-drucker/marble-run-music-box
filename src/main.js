import '@fontsource-variable/epilogue';
import './style.css';
import { SONGS, hitsFromNotes, breathe } from './songs.js';
import { parseMidi } from './midi.js';
import { analyze, pickHits, RATE } from './listen.js';
import { buildTrack } from './track.js';
import { createWorld, LIFT, PALETTES, MARBLES, WALLS } from './world.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const DEFAULTS = {
  song: 'canon', loop: false,
  sweep: 0.55, glide: 0.55, twists: 0.55, density: 0.5, layout: 1,
  mood: 'night', sunMoves: true, ink: 0.85, windows: 0.9, glow: 0.7, wall: 'panels',
  impact: 0.7, spill: true, sparks: true, trail: true, dust: true, beams: true, autoHide: true, bloom: 0.5, palette: 'song', keys: 'touch', marbleStyle: 'chrome',
  calm: 0.7, zoom: 1, lean: 0.5, quality: 'auto',
  voice: 'auto', speed: 1, music: 0.8, marble: 0.4, chime: 0.75,
};
const KEY = 'marble-run-music-box-6';
const knobs = { ...DEFAULTS };
try {
  // Settings from earlier visits come along, except where a default has changed since
  const read = v => JSON.parse(localStorage.getItem(v)), keep = (v, ...changed) => { const k = read(v); if (k) for (const c of changed) delete k[c]; return k; };
  const past = keep('marble-run-music-box-5', 'marbleStyle') ?? keep('marble-run-music-box-4', 'marbleStyle', 'song', 'palette', 'keys') ?? keep('marble-run-music-box-3', 'marbleStyle', 'song', 'palette', 'keys', 'mood') ?? {};
  const old = read(KEY) ?? past; for (const k in DEFAULTS) if (typeof old[k] === typeof DEFAULTS[k]) knobs[k] = old[k]; } catch { /* private mode or damaged data: defaults are fine */ }
if (matchMedia('(prefers-reduced-motion: reduce)').matches) Object.assign(knobs, { calm: 1, lean: 0, sparks: false });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(knobs)); } catch { /* storage blocked */ } };

const world = createWorld($('stage'), knobs);
let song, track, mode = 'ready', at = 0; // ready | playing | paused | done
const live = { slow: false, night: false };
const voice = () => knobs.voice !== 'auto' ? knobs.voice : song.voice;
const speed = () => knobs.speed * (live.slow ? 0.4 : 1);
const begin = () => sound.start(song, track, at, voice(), speed());

// ---------- Player
function load(next, { play = false } = {}) { sound.stop(); song = next; make(); at = track.t0; setMode('ready'); if (play) go(); }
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

let before = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - before) / 1000); before = now;
  if (mode === 'playing') {
    at = sound.songTime(dt) ?? at;
    if (at >= song.end) { if (knobs.loop) { at = track.t0 - LIFT; begin(); } else { sound.stop(); at = song.end; setMode('done'); } }
    world.pace(dt);
  }
  world.frame(at, dt, now / 1000, { lightsOut: live.night });
  drawHead(); requestAnimationFrame(loop);
}

// ---------- The paper strip
const strip = $('strip'), pen = strip.getContext('2d');
let paper = null, lastHead = '';
const inset = 9, toX = (t, w) => inset + (t - track.t0) / (song.end - track.t0) * (w - inset * 2);
function drawStrip() {
  if (!track) return;
  const w = strip.clientWidth, h = strip.clientHeight, q = Math.min(devicePixelRatio, 2); if (!w) return;
  strip.width = w * q; strip.height = h * q; paper = null;
  const marks = track.tiles, ps = marks.map(m => m.pitch), lo = ps.reduce((a, b) => Math.min(a, b)), hi = ps.reduce((a, b) => Math.max(a, b)), r = Math.max(1.2, Math.min(2.6, w / marks.length * 0.8));
  paper = [false, true].map(lit => { // punched paper: plain ahead of the marble, glowing behind it
    const c = document.createElement('canvas'); c.width = strip.width; c.height = strip.height; const g = c.getContext('2d'); g.scale(q, q);
    g.fillStyle = lit ? '#2b303b' : '#e4e1d8'; g.fillRect(0, 0, w, h);
    g.fillStyle = lit ? '#454b59' : '#c9c5b9'; for (let x = 6; x < w; x += 12) for (const y of [4, h - 4]) { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
    for (const m of marks) { g.fillStyle = lit ? '#' + m.color.getHexString() : '#55585f'; g.beginPath(); g.arc(toX(m.t, w), h - 10 - (m.pitch - lo) / Math.max(1, hi - lo) * (h - 20), r, 0, 7); g.fill(); }
    return c;
  });
  strip.setAttribute('aria-valuemax', Math.round(song.end)); lastHead = '';
}
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
function drawHead() {
  if (!paper) return;
  const w = strip.width, x = Math.round(toX(Math.max(track.t0, at), strip.clientWidth) * (w / strip.clientWidth)), label = `${mmss(at)} / ${mmss(song.end)}`;
  if (lastHead === x + label) return;
  lastHead = x + label;
  pen.drawImage(paper[0], 0, 0); if (x > 0) pen.drawImage(paper[1], 0, 0, x, strip.height, 0, 0, x, strip.height);
  pen.fillStyle = '#a6e4ff'; pen.fillRect(x - 1.5, 0, 3, strip.height);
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
const levels = () => { sound.levels.music = knobs.music; sound.levels.marble = knobs.marble; sound.levels.keys = knobs.chime; sound.applyLevels(); };
const recolor = () => { world.paint(); drawStrip(); };
const TABS = {
  Songs: 'songs',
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
    range('chime', 'Key notes', levels), range('music', 'Music', levels), range('marble', 'Marble knocks', levels), range('speed', 'Speed', resound, { min: 0.25, max: 1.5, show: v => `${v.toFixed(2)}×`, late: true }),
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
  const f = Object.assign(document.createElement('fieldset'), { innerHTML: `<legend>${c.name}</legend><div class="chips" role="radiogroup" aria-label="${c.name}"></div>` }), box = f.lastElementChild; f.id = c.key;
  for (const [v, name] of Object.entries(c.options)) { const b = Object.assign(document.createElement('button'), { textContent: name }); b.dataset.v = v; b.setAttribute('role', 'radio'); b.onclick = () => { knobs[c.key] = v; changed(c); }; box.append(b); }
  arrows(box); controls.push(() => { for (const b of box.children) { const on = b.dataset.v === knobs[c.key]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } }); return f;
}
/** Arrow keys move through a group of choices, as people expect. */
function arrows(box) { box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.querySelectorAll('[role]')], b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; b.focus(); b.click(); }); }
let tab = 'Track';
for (const [name, list] of Object.entries(TABS)) {
  const b = Object.assign(document.createElement('button'), { textContent: name, id: `tab-${name}` }); b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', `page-${name}`); b.onclick = () => openPanel(name); $('tabs').append(b);
  const p = Object.assign(document.createElement('div'), { className: 'page', id: `page-${name}` }); p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); $('pages').append(p);
  if (list === 'songs') p.innerHTML = `<div class="songs">${SONGS.map(s => `<button data-id="${s.id}">${s.title}<span>${s.by}</span></button>`).join('')}</div>
    <div class="own"><label id="drop"><input id="file" type="file" accept="audio/*,video/mp4,.mid,.midi,.mp3,.wav,.m4a,.ogg,.flac"><strong>Use your own song or MIDI</strong><span>Choose a file or drop it anywhere. It never leaves this device.</span></label><div class="row"><button id="mic">Record the mic</button><button id="keys">Play it on keys</button></div></div>`;
  else p.append(...list.map(control));
}
arrows($('tabs'));
const dice = Object.assign(document.createElement('button'), { className: 'dice', textContent: 'Surprise me' }); $('tabs').append(dice);
dice.onclick = () => {
  const old = { ...knobs }, any = o => Object.keys(o)[Math.floor(Math.random() * Object.keys(o).length)], r = (a, b) => Math.round((a + Math.random() * (b - a)) * 20) / 20;
  Object.assign(knobs, { sweep: r(0.2, 1), glide: r(0.2, 1), twists: r(0.3, 1), layout: knobs.layout + 1, wall: any(WALLS), palette: any(PALETTES), marbleStyle: any(MARBLES), mood: ['night', 'night', 'auto', 'dusk', 'day'][Math.floor(Math.random() * 5)], impact: r(0.5, 1), bloom: r(0.3, 1), glow: r(0.4, 1), zoom: r(0.85, 1.25), keys: Math.random() < 0.7 ? 'color' : 'touch' });
  refresh(); say('New mix.', ['Undo', () => { Object.assign(knobs, old); refresh(); }]);
};
function show() { for (const c of controls) c(); $('loop').setAttribute('aria-pressed', knobs.loop); }
/** Applies every setting at once, after a reset, undo or shuffle. */
function refresh() { save(); levels(); world.setQuality(); remake(); show(); }
function showSong() { $('title').textContent = song.title; $('by').textContent = song.by; for (const b of document.querySelectorAll('.songs button')) b.setAttribute('aria-current', b.dataset.id === song.id); show(); }
document.querySelector('.songs').onclick = e => { const id = e.target.closest('button')?.dataset.id; if (id) choose(id, true); };

function openPanel(name) {
  const on = Boolean(name); if (on) { tab = name; if (!$('piano').hidden) showPiano(false); }
  $('panel').hidden = !on; $('openSongs').setAttribute('aria-expanded', on && tab === 'Songs'); $('openSettings').setAttribute('aria-expanded', on && tab !== 'Songs'); if (on) $('hint').classList.add('gone');
  for (const k in TABS) { $(`page-${k}`).hidden = k !== tab; $(`tab-${k}`).setAttribute('aria-selected', k === tab); $(`tab-${k}`).tabIndex = k === tab ? 0 : -1; }
}
let lastTab = 'Track';
$('openSongs').onclick = () => openPanel(!$('panel').hidden && tab === 'Songs' ? null : 'Songs');
$('openSettings').onclick = () => { if (tab !== 'Songs') lastTab = tab; openPanel(!$('panel').hidden && tab !== 'Songs' ? null : lastTab); };
$('close').onclick = () => { const b = tab === 'Songs' ? 'openSongs' : 'openSettings'; openPanel(null); $(b).focus(); };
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
  const old = { knobs: { ...knobs }, song }; for (const id of ['slow', 'night', 'muffle', 'echo']) if ($(id).getAttribute('aria-pressed') === 'true') $(id).click();
  Object.assign(knobs, DEFAULTS); Object.assign(world.aim, { yaw: 0, pitch: 0, zoom: 1 }); refresh(); load(SONGS[0]);
  say('Everything is back to how it started.', ['Undo', () => { Object.assign(knobs, old.knobs); refresh(); load(old.song); }]);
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
async function listen(data) {
  let buffer;
  try { buffer = await sound.wake().decodeAudioData(data); } catch { throw new Error('That file could not be read as sound. Try an MP3, WAV, M4A, OGG or MIDI file.'); }
  if (buffer.duration > 900) throw new Error('That is longer than 15 minutes. Try a shorter piece.');
  const flat = new OfflineAudioContext(1, Math.ceil(buffer.duration * RATE), RATE);
  const src = new AudioBufferSourceNode(flat, { buffer }); src.connect(flat.destination); src.start();
  const mono = (await flat.startRendering()).getChannelData(0);
  const heard = await analyze(mono, async p => { busy(`Listening for notes, ${Math.round((p || 0) * 100)}%`); await paint(); });
  const hits = pickHits(heard, knobs.density);
  if (!hits.length) throw new Error('No clear notes or beats were heard in that recording.');
  busy('Building the run'); await paint();
  return { buffer, heard, hits };
}
/** Opens a built-in song. The recorded one is downloaded the first time it is chosen. */
let asked = 0;
async function choose(id, play) {
  const s = SONGS.find(q => q.id === id) ?? SONGS[0], mine = ++asked;
  if (s.file && !s.heard) {
    if (mode === 'playing') hold();
    busy('Fetching the song');
    try {
      const got = await fetch(s.file).catch(() => null); if (!got?.ok) throw new Error('That song could not be downloaded. Check your connection and try again.');
      Object.assign(s, await listen(await got.arrayBuffer()));
    } catch (e) { say(e.message); if (!song) choose(SONGS[0].id); return; } finally { busy(''); }
    if (mine !== asked) return;
  } else if (s.heard) s.hits = pickHits(s.heard, knobs.density);
  knobs.song = s.id; save(); load(s, { play });
}
async function takeFile(file, title = file.name.replace(/\.[^.]+$/, '')) {
  if (mode === 'playing') hold();
  busy('Reading the file');
  try {
    const data = await file.arrayBuffer(), base = { title, by: 'Your song', voice: song.voice };
    if (/\.midi?$/i.test(file.name || '') || new TextDecoder().decode(data.slice(0, 4)) === 'MThd') {
      busy('Building the run'); await paint();
      load({ ...base, notes: parseMidi(data) }, { play: true });
    } else load({ ...base, ...await listen(data) }, { play: true });
    openPanel(null);
  } catch (e) { say(e.message); } finally { busy(''); }
}
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) takeFile(f); };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) takeFile(f); });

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
$('pianoDone').onclick = () => { const first = tune[0].t, notes = tune.map(n => ({ ...n, t: n.t - first })); showPiano(false); load({ title: 'My tune', by: 'Played by you', voice: song.voice, notes }, { play: true }); };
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
load(SONGS[0]); if (knobs.song !== SONGS[0].id) choose(knobs.song);
requestAnimationFrame(loop);
// For automated checks only
window.__run = { seek, go, knobs, takeFile, world, sound, state: () => ({ mode, at, end: song.end, t0: track.t0, tiles: track.tiles.length, title: song.title }), track: () => track };
