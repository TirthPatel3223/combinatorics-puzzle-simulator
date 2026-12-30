/** npx vite-node tools/ghosts/try.gen.ts <id> '<algorithm>' ...  What an algorithm does on the regular puzzle: whether it is legal and keeps the shape, and how many pieces it takes to another group than half turns can. */
import type { RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { parseTurns } from '../../src/remold/notation';
import { twinOf } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';
import { groupsOf, placesOf } from '../../tests/remold/ghostMixing';

const twin = twinOf(new Model(specOf(process.argv[2] as RemoldId)));
const group = groupsOf(twin);
for (const text of process.argv.slice(3)) {
  const s = State.solved(twin);
  let note = '';
  for (const t of parseTurns(twin, text)) { const u = s.settled(t); if (!u || !s.apply(u)) { note = 'BLOCKED'; break; } }
  const at = placesOf(twin, s);
  console.log(text.padEnd(28), note || (s.inShape() ? 'in shape' : 'OUT OF SHAPE'), 'moved', at.filter((p, i) => p !== i).length, 'to another group', at.filter((p, i) => p >= 0 && group[p] !== group[i]).length, 'nowhere', at.filter((p) => p < 0).length, 'free', s.free().length);
}
