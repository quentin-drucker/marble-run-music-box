/** What plays after `now`. If `now` has left the list, whatever slid into its `place` is next. */
export function after(list, now, place, wrap) {
  const i = list.indexOf(now), next = list[i < 0 ? place : i + 1];
  return next ?? (wrap ? list[0] : undefined);
}
export const shuffled = (list, now, random = Math.random) => {
  const rest = list.filter(s => s !== now);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return list.includes(now) ? [now, ...rest] : rest;
};
const MUSIC = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm|mp4|midi?)$/i;
/** The music among some files, in the order a person would list them: 2 before 10. */
export const musicIn = files => files.filter(f => MUSIC.test(f.name) || /^audio\//.test(f.type)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
