import '@fontsource-variable/epilogue';
import './style.css';
import { SONGS, hitsFromNotes } from './songs.js';
import { parseMidi } from './midi.js';
import { analyze, pickHits, RATE } from './listen.js';
import { buildTrack } from './track.js';
import { createWorld, LOOKS, LIFT } from './world.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const DEFAULTS = { song: 'carol', look: 'auto', voice: 'auto', music: 0.8, marble: 0.5, loop: false, density: 0.5, chimeAlong: false };
const KEY = 'marble-run-music-box';
let settings = { ...DEFAULTS };
try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* private mode or damaged data: defaults are fine */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage blocked */ } };

const world = createWorld($('stage'));
let song, track, mode = 'ready', at = 0; // ready | playing | paused | done
const look = () => settings.look !== 'auto' ? settings.look : song.look;
const voice = () => settings.voice !== 'auto' ? settings.voice : song.voice;

// ---------- Player
function load(next, { play = false } = {}) {
  sound.stop();
  song = next; track = buildTrack(song.hits ??= hitsFromNotes(song.notes));
  song.end = Math.max(track.t1 + 1.6, song.buffer?.duration ?? 0);
  mode = 'ready'; at = track.t0;
  dress(); showSong();
  if (play) go();
}
function dress() { document.documentElement.dataset.look = look(); document.querySelector('meta[name=theme-color]').content = LOOKS[look()].wall; world.build(track, look()); drawStrip(); }
async function go() {
  $('hint').classList.add('gone');
  sound.wake(); await sound.resume();
  if (mode !== 'paused') { if (mode === 'done') at = track.t0 - LIFT; sound.start(song, track, at, voice()); }
  setMode('playing');
}
function hold() { sound.pause(); setMode('paused'); }
function setMode(m) { mode = m; const on = m === 'playing'; $('play').classList.toggle('on', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); }
const toggle = () => mode === 'playing' ? hold() : go();
function seek(t) {
  at = Math.max(track.t0, Math.min(song.end - 0.05, t));
  if (mode === 'playing') sound.start(song, track, at, voice());
  else { sound.stop(); mode = 'ready'; }
}
/** Restarts the scheduler in place after a sound choice changes. */
const revoice = () => { if (mode === 'playing') sound.start(song, track, at, voice()); else if (mode === 'paused') { sound.stop(); mode = 'ready'; } };

let before = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - before) / 1000); before = now;
  if (mode === 'playing') {
    at = sound.songTime(dt) ?? at;
    if (at >= song.end) {
      if (settings.loop) { at = track.t0 - LIFT; sound.start(song, track, at, voice()); }
      else { sound.stop(); at = song.end; setMode('done'); }
    }
    world.pace(dt);
  }
  world.frame(at, dt, now / 1000);
  drawHead();
  requestAnimationFrame(loop);
}

// ---------- The paper strip
const strip = $('strip'), pen = strip.getContext('2d');
let paper = null, colors = {}, lastHead = '';
const inset = 9, toX = (t, w) => inset + (t - track.t0) / (song.end - track.t0) * (w - inset * 2);
function drawStrip() {
  if (!track) return;
  const w = strip.clientWidth, h = strip.clientHeight, q = Math.min(devicePixelRatio, 2);
  if (!w) return;
  strip.width = w * q; strip.height = h * q;
  const css = getComputedStyle(document.documentElement); colors = Object.fromEntries(['paper', 'hole', 'lit', 'accent'].map(k => [k, css.getPropertyValue('--' + k).trim()]));
  const marks = song.notes ? song.notes.map(n => [n.t, n.midi]) : song.hits.map(n => [n.t, n.pitch]);
  const lo = Math.min(...marks.map(m => m[1])), hi = Math.max(...marks.map(m => m[1])), r = Math.max(1.1, Math.min(2.4, w / marks.length * 0.8));
  paper = ['hole', 'lit'].map(tone => {
    const c = document.createElement('canvas'); c.width = strip.width; c.height = strip.height; const g = c.getContext('2d'); g.scale(q, q);
    g.fillStyle = colors.paper; g.fillRect(0, 0, w, h);
    g.fillStyle = colors[tone]; g.globalAlpha = 0.35; for (let x = 6; x < w; x += 12) for (const y of [4, h - 4]) { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
    g.globalAlpha = 1; for (const [t, m] of marks) { g.beginPath(); g.arc(toX(t, w), h - 11 - (m - lo) / Math.max(1, hi - lo) * (h - 22), r, 0, 7); g.fill(); }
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
  pen.fillStyle = colors.accent; pen.fillRect(x - 1.5, 0, 3, strip.height);
  if ($('clock').textContent !== label) { $('clock').textContent = label; strip.setAttribute('aria-valuenow', Math.round(Math.max(0, at))); strip.setAttribute('aria-valuetext', label); }
}
const scrub = e => { const b = strip.getBoundingClientRect(); seek(track.t0 + (e.clientX - b.left - inset) / (b.width - inset * 2) * (song.end - track.t0)); };
let wasPlaying = false;
strip.addEventListener('pointerdown', e => { strip.setPointerCapture(e.pointerId); wasPlaying = mode === 'playing'; if (wasPlaying) { sound.stop(); setMode('ready'); } scrub(e); });
strip.addEventListener('pointermove', e => { if (strip.hasPointerCapture(e.pointerId)) scrub(e); });
strip.addEventListener('lostpointercapture', () => { if (wasPlaying) go(); wasPlaying = false; });
strip.addEventListener('keydown', e => { const d = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2, PageUp: 10, PageDown: -10, Home: -1e9, End: 1e9 }[e.key]; if (d) { e.preventDefault(); seek(at + d); } });
new ResizeObserver(drawStrip).observe(strip);

// ---------- Songs, looks and settings
$('songs').innerHTML = SONGS.map(s => `<li><button data-id="${s.id}">${s.title}<span>${s.by}</span></button></li>`).join('');
$('songs').onclick = e => { const id = e.target.closest('button')?.dataset.id; if (id) { settings.song = id; save(); load(SONGS.find(s => s.id === id), { play: true }); } };
function showSong() {
  $('title').textContent = song.title; $('by').textContent = song.by;
  for (const b of $('songs').querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.id === song.id);
  $('densityRow').hidden = !song.heard; $('chimeRow').hidden = !song.buffer;
  showSettings();
}
const swatch = { midnight: '--w:radial-gradient(circle at 40% 32%,#5c93a6,#1c3044 62%);--t:#10234a;--e:1.5px solid #9cc4ff;--m:#fff;--g:0 0 14px #bff4ff', rose: '--w:#dcc1cd;--t:#f59a88;--m:#0f5a42', studio: '--w:repeating-linear-gradient(8deg,#dedbd2 0 12px,#c4c3c3 18px 24px);--t:#2b2d31;--m:linear-gradient(120deg,#4327a8,#d62058 60%,#2e94d6)', grotto: '--w:linear-gradient(90deg,#3f9a45 0 16%,#154a96 16% 84%,#3f9a45 84%);--t:#23252c;--m:linear-gradient(120deg,#4327a8,#d62058 60%,#2e94d6)' };
$('looks').innerHTML = '<button class="auto" role="radio" data-v="auto">Match the song</button>' + Object.entries(LOOKS).map(([k, l]) => `<button role="radio" data-v="${k}"><i style="${swatch[k]}"></i>${l.name}</button>`).join('');
$('voices').innerHTML = [['auto', 'Match the song'], ...Object.entries(sound.VOICES)].map(([k, n]) => `<button role="radio" data-v="${k}">${n}</button>`).join('');
const choose = (box, key, after) => { $(box).onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) { settings[key] = v; apply(); after(); } }; };
choose('looks', 'look', dress); choose('voices', 'voice', () => { revoice(); if (mode !== 'playing') { sound.resume(); sound.playNote(voice(), 72); } });
// Arrow keys move through a radio group, as people expect
for (const box of ['looks', 'voices']) $(box).addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...$(box).children], b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; b.focus(); b.click(); });
function showSettings() {
  for (const [box, key] of [['looks', 'look'], ['voices', 'voice']]) for (const b of $(box).children) { const on = b.dataset.v === settings[key]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
  for (const k of ['music', 'marble', 'density']) $(k).value = settings[k];
  $('chimeAlong').checked = settings.chimeAlong; $('loop').setAttribute('aria-pressed', settings.loop);
  document.querySelector('#densityRow output').textContent = song?.heard ? `${song.hits.length} tiles` : '';
}
function apply() { sound.levels.music = settings.music; sound.levels.marble = settings.marble; sound.levels.chimeAlong = settings.chimeAlong; sound.applyLevels(); showSettings(); save(); }
for (const k of ['music', 'marble']) $(k).oninput = e => { settings[k] = Number(e.target.value); apply(); };
$('chimeAlong').onchange = e => { settings.chimeAlong = e.target.checked; apply(); revoice(); };
$('density').onchange = e => { settings.density = Number(e.target.value); const hits = pickHits(song.heard, settings.density); if (!hits.length) return say('No beats are left at that setting.'); const on = mode === 'playing', t = at; song.hits = hits; load(song); seek(t); if (on) go(); save(); };
$('loop').onclick = () => { settings.loop = !settings.loop; apply(); if (settings.loop && mode === 'done') go(); };
$('play').onclick = toggle;
$('reset').onclick = () => {
  const old = { settings: { ...settings }, song };
  settings = { ...DEFAULTS }; apply(); Object.assign(world.aim, { yaw: 0, pitch: 0, zoom: 1 }); load(SONGS.find(s => s.id === DEFAULTS.song)); setMode('ready');
  say('Everything is back to how it started.', ['Undo', () => { settings = old.settings; apply(); load(old.song); setMode('ready'); }]);
};
let hush;
function say(text, action) {
  const t = $('toast'); t.textContent = text; clearTimeout(hush);
  if (action) { const b = document.createElement('button'); b.textContent = action[0]; b.onclick = () => { t.classList.remove('show'); action[1](); }; t.append(b); }
  t.classList.add('show'); hush = setTimeout(() => t.classList.remove('show'), action ? 9000 : 5500);
}
function openPanel(on) { $('panel').hidden = !on; document.body.classList.toggle('open', on); $('open').setAttribute('aria-expanded', on); (on ? $('close') : $('open')).focus({ preventScroll: true }); }
$('open').onclick = () => openPanel($('panel').hidden); $('close').onclick = () => openPanel(false);

// ---------- Your own music
const paint = () => new Promise(r => setTimeout(r));
const busy = text => { $('wait').hidden = !text; $('wait').firstElementChild.textContent = text || ''; };
async function takeFile(file, title = file.name.replace(/\.[^.]+$/, '')) {
  if (mode === 'playing') hold();
  busy('Reading the file');
  try {
    const data = await file.arrayBuffer(), base = { title, by: 'Your song', look: song.look, voice: song.voice };
    if (/\.midi?$/i.test(file.name || '') || new TextDecoder().decode(data.slice(0, 4)) === 'MThd') {
      busy('Building the run'); await paint();
      load({ ...base, notes: parseMidi(data) }, { play: true });
    } else {
      let buffer;
      try { buffer = await sound.wake().decodeAudioData(data); } catch { throw new Error('That file could not be read as sound. Try an MP3, WAV, M4A, OGG or MIDI file.'); }
      if (buffer.duration > 900) throw new Error('That is longer than 15 minutes. Try a shorter piece.');
      const flat = new OfflineAudioContext(1, Math.ceil(buffer.duration * RATE), RATE);
      const src = new AudioBufferSourceNode(flat, { buffer }); src.connect(flat.destination); src.start();
      const mono = (await flat.startRendering()).getChannelData(0);
      const heard = await analyze(mono, async p => { busy(`Listening for notes, ${Math.round((p || 0) * 100)}%`); await paint(); });
      const hits = pickHits(heard, settings.density);
      if (!hits.length) throw new Error('No clear notes or beats were heard in that recording.');
      busy('Building the run'); await paint();
      load({ ...base, buffer, heard, hits }, { play: true });
    }
    if (innerWidth < 900) openPanel(false);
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
function showPiano(on) { $('piano').hidden = !on; $('deck').hidden = on; $('keys').setAttribute('aria-expanded', on); $('hint').classList.add('gone'); if (on) { if (mode === 'playing') hold(); sound.stop(); mode = 'ready'; sound.wake(); sound.resume(); tune = []; $('pianoDone').disabled = true; $('pianoSay').textContent = 'Play a tune with the mouse, touch or the letter keys A to L.'; if (innerWidth < 900) openPanel(false); } else drawStrip(); }
$('keys').onclick = () => showPiano($('piano').hidden);
let sliding = null;
$('ivory').addEventListener('pointerdown', e => { const m = e.target.dataset.m; e.target.releasePointerCapture?.(e.pointerId); if (m) { sliding = m; press(Number(m)); } });
$('ivory').addEventListener('pointerover', e => { const m = e.target.dataset.m; if (sliding && m && m !== sliding && e.buttons) { sliding = m; press(Number(m)); } });
addEventListener('pointerup', () => { sliding = null; });
$('pianoCancel').onclick = () => showPiano(false);
$('pianoDone').onclick = () => { const first = tune[0].t, notes = tune.map(n => ({ ...n, t: n.t - first })); showPiano(false); load({ title: 'My tune', by: 'Played by you', look: song.look, voice: song.voice, notes }, { play: true }); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('piano').hidden) showPiano(false); else if (!$('panel').hidden) openPanel(false); return; }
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

apply();
load(SONGS.find(s => s.id === settings.song) ?? SONGS[0]);
requestAnimationFrame(loop);
// For automated checks only
window.__run = { seek, go, load, takeFile, world, sound, state: () => ({ mode, at, end: song.end, t0: track.t0, tiles: track.tiles.length, title: song.title }), track: () => track };
