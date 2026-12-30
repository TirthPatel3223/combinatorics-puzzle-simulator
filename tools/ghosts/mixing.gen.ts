/**
 * npx vite-node tools/ghosts/mixing.gen.ts <id,id> [scrambles]
 * Curvy Copters: half turns never take a petal out of its group of six. Counts the petals that the algorithms have taken to another group (18 of 24
 * by chance), what is still at home, the layers that stopped between half turns, and the largest chunk that one rotation explains at the end.
 */
import type { RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { cook } from '../../src/remold/recipes';
import { mulberry32, scramble, twinOf } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';
import { groupsOf, placesOf } from '../../tests/remold/ghostMixing';

const runs = Number(process.argv[3] ?? 12);
for (const id of process.argv[2].split(',') as RemoldId[]) {
  const model = new Model(specOf(id));
  const twin = twinOf(model);
  const group = groupsOf(twin);
  const size = (g: number) => group.filter((x) => x === g).length;
  const petals = twin.pieces.flatMap((_, i) => (size(group[i]) === 6 ? [i] : []));
  console.log(id, 'groups under half turns:', [...new Set(group)].map(size).join(' '), 'petals', petals.length);
  const [away, home, stops, chunk, turns]: number[][] = [[], [], [], [], []];
  for (let seed = 1; seed <= runs; seed++) {
    const s = State.solved(twin);
    for (const t of cook(twin, { ...twin.spec.recipe!, walk: undefined }, mulberry32(seed))) s.apply(t);
    const at = placesOf(twin, s);
    away.push(petals.filter((i) => group[at[i]] !== group[i]).length);
    home.push(twin.pieces.filter((_, i) => at[i] === i).length);
    const all = scramble(model, mulberry32(seed));
    const x = State.solved(model);
    for (const t of all) if (!x.apply(t)) throw new Error('blocked');
    const n = new Map<string, number>();
    model.pieces.forEach((_, i) => { const k = x.matrix(i).map((v) => Math.round(v * 50)).join(); n.set(k, (n.get(k) ?? 0) + 1); });
    chunk.push(Math.max(...n.values()) / model.pieces.length);
    stops.push(all.filter((t) => t.angle !== undefined).length);
    turns.push(all.length);
  }
  const say = (l: number[], f = 1) => `${Math.min(...l.map((x) => Math.round(x * f)))}-${Math.max(...l.map((x) => Math.round(x * f)))}, mean ${((l.reduce((a, b) => a + b, 0) / l.length) * f).toFixed(1)}`;
  console.log(`  turns ${say(turns)} | stops between half turns ${say(stops)} | petals in another group ${say(away)} | pieces at home before the walk ${say(home)} | largest chunk % ${say(chunk, 100)}`);
}
