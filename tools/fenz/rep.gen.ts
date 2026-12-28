/** npx vite-node tools/fenz/rep.gen.ts <ids>: how often a scramble turns the same layer twice in a row, over 20 scrambles. */
import { Model } from '../../src/assorted/model';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { type AssortedId, ASSORTED } from '../../src/assorted/ids';
import { specOf } from '../../src/assorted/specs';
for (const id of process.argv[2] === 'bandaged' ? ASSORTED.map((p) => p.id as AssortedId).filter((i) => specOf(i).bandaged) : (process.argv.slice(2) as AssortedId[])) {
  const m = new Model(specOf(id));
  let [n, same] = [0, 0];
  for (let s = 0; s < 20; s++) {
    const t = scramble(m, seededRng(s + 1)).turns;
    n += t.length;
    t.forEach((x, i) => i && x.grip === t[i - 1].grip && same++);
  }
  console.log(id, 'turns', n / 20, 'same layer again', same / 20);
}
