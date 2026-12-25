import test from 'node:test';
import assert from 'node:assert/strict';
import { audiusLink, songsFrom } from '../src/audius.js';

test('audius: accepts its own links in any form and nothing else', () => {
  assert.equal(audiusLink(' https://audius.co/ann/playlist/mix?utm=1#x '), 'https://audius.co/ann/playlist/mix');
  assert.equal(audiusLink('www.audius.co/ann/song/'), 'https://audius.co/ann/song');
  for (const bad of ['', 'hello', 'https://audius.co/ann', 'https://open.spotify.com/playlist/1', 'https://audius.co.evil.com/a/b', 'javascript:alert(1)']) assert.equal(audiusLink(bad), null, bad);
});
test('audius: leaves out songs that are locked, too long or may not be adapted', () => {
  const ok = { id: 'a', title: 'A', user: { name: 'Ann' }, permalink: '/ann/a', duration: 200, is_streamable: true, is_stream_gated: false, access: { stream: true }, license: null };
  const out = [{ is_streamable: false }, { is_stream_gated: true }, { access: { stream: false } }, { allowed_api_keys: ['k'] }, { duration: 901 }, { is_delete: true }, { license: 'Attribution-NoDerivs CC BY-ND' }, { license: 'Attribution-NonCommercial-NoDerivs CC BY-NC-ND' }];
  const got = songsFrom([ok, ...out.map(o => ({ ...ok, ...o })), { ...ok, id: 'b', license: 'Attribution-NonCommercial CC BY-NC' }]);
  assert.deepEqual(got.map(s => s.file.match(/tracks\/(\w+)/)[1]), ['a', 'b']); assert.equal(got[0].page, 'https://audius.co/ann/a');
});
