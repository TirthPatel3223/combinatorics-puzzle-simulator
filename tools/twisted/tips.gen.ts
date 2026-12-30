/** npx vite-node tools/twisted/tips.gen.ts   Which puzzles of src/assorted have pieces that show only a tip on a side: a thinned list of 60 points missed those (model.ts, withAll). */
import { ASSORTED } from '../../src/assorted/ids';
import { modelOf } from '../../src/assorted/model';
import { specOf } from '../../src/assorted/specs';
let n = 0;
for (const { id } of ASSORTED) {
  // Four points for a side is what withAll adds.
  const hit = modelOf(specOf(id)).pieces.flatMap((p, k) => (p.spots.length > 60 && p.faces.some((f) => p.spots.filter((s) => s.face === f).length <= 4 && p.spots.findIndex((s) => s.face === f) >= 60) ? [k] : []));
  if (hit.length) console.log(id, 'pieces', hit.join(' '));
  if (++n % 50 === 0) console.log(n);
}
console.log('done', n);
