// Listens to a recording away from the page, so the song that is playing never stutters while the next one is prepared.
import { analyze, pickHits } from './listen.js';
onmessage = async ({ data: { mono, density } }) => {
  const heard = await analyze(mono, async p => postMessage({ p }));
  postMessage({ heard, hits: pickHits(heard, density) }, [heard.x.buffer]);
};
