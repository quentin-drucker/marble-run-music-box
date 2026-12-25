import test from 'node:test';
import assert from 'node:assert/strict';
import { after, shuffled, musicIn } from '../src/queue.js';

test('queue: goes on in order, stops or starts over at the end', () => {
  const q = ['a', 'b', 'c'];
  assert.equal(after(q, 'a', 0, false), 'b'); assert.equal(after(q, 'c', 2, false), undefined); assert.equal(after(q, 'c', 2, true), 'a');
});
test('queue: removing the song that is playing does not skip the one after it', () => {
  assert.equal(after(['a', 'c'], 'b', 1, false), 'c'); assert.equal(after(['a'], 'b', 1, false), undefined); assert.equal(after([], 'b', 0, true), undefined);
});
test('queue: shuffling keeps every song and the one playing first', () => {
  const s = shuffled(['a', 'b', 'c', 'd'], 'c'); assert.equal(s[0], 'c'); assert.deepEqual([...s].sort(), ['a', 'b', 'c', 'd']);
});
test('queue: picks out the music and counts like a person', () => {
  const f = n => ({ name: n, type: '' });
  assert.deepEqual(musicIn([f('10 z.mp3'), f('cover.jpg'), f('2 a.flac'), f('1 b.MID')]).map(x => x.name), ['1 b.MID', '2 a.flac', '10 z.mp3']);
});
