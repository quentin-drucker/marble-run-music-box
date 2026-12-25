// Opens public Audius links. Songs are streamed for this visit only and never stored, as Audius's API terms ask.
const API = 'https://api.audius.co/v1', APP = 'app_name=MarbleRunMusicBox', LONGEST = 900;

/** The clean address of an Audius playlist, album or song, or null for anything else. */
export function audiusLink(text) {
  let u; try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  return /^(www\.)?audius\.co$/i.test(u.hostname) && u.pathname.split('/').filter(Boolean).length > 1 ? `https://audius.co${u.pathname.replace(/\/+$/, '')}` : null;
}
/** Free to stream, open to other apps, and not under a "no derivatives" license, since a marble run adds to the song. */
const allowed = t => t.is_streamable && !t.is_stream_gated && t.access?.stream !== false && !t.is_delete && !t.is_unlisted && !t.allowed_api_keys?.length && !/NoDeriv|\bND\b/i.test(t.license ?? '');
export const songsFrom = tracks => tracks.filter(t => allowed(t) && t.duration <= LONGEST).map(t => ({
  title: t.title, by: t.user.name, page: `https://audius.co${t.permalink}`, file: `${API}/tracks/${t.id}/stream?${APP}`,
}));

async function ask(path) {
  const got = await fetch(`${API}${path}${path.includes('?') ? '&' : '?'}${APP}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (got?.status === 404) throw new Error('Audius has nothing public at that link. Check that it is complete and not private.');
  if (!got?.ok) throw new Error('Audius did not answer. Check your connection and try again.');
  return (await got.json()).data;
}
/** Everything playable behind a link: { name, songs, left } where left counts the songs that had to be skipped. */
export async function openAudius(link) {
  const data = await ask(`/resolve?url=${encodeURIComponent(link)}`), it = Array.isArray(data) ? data[0] : data;
  if (!it?.playlist_name && !it?.title) throw new Error('That is not a playlist, album or song. Open one on Audius and copy its link.');
  const tracks = it.playlist_name ? await ask(`/playlists/${it.id}/tracks`) ?? [] : [it], songs = songsFrom(tracks);
  return { name: it.playlist_name ?? it.title, songs, left: tracks.length - songs.length };
}
