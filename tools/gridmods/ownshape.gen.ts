/**
 * npx vite-node tools/gridmods/ownshape.gen.ts [id,id…]  Pieces of the ghosts in solids that come close to fitting another
 * place, or their own another way round: how far they would stick out or fall short there. 1 is from the middle to a side.
 */
import { GHOST_SOLIDS } from '../../src/gridmods/ghostSolids';
import type { GridModId } from '../../src/gridmods/ids';
import { misfits } from './misfit';
import { Model } from '../../src/gridmods/model';
import { specOf } from '../../src/gridmods/specs';

for (const id of (process.argv[2]?.split(',') ?? Object.keys(GHOST_SOLIDS)) as GridModId[]) {
  const model = new Model(specOf(id));
  const list = misfits(model).sort((x, y) => x.off - y.off);
  const kind = (p: number) => ['', 'centre', 'edge', 'corner'][model.pieces[p].block.lo.filter((lo, k) => !Number.isFinite(lo) || !Number.isFinite(model.pieces[p].block.hi[k])).length];
  for (const k of ['centre', 'edge', 'corner']) {
    const own = list.filter((m) => kind(m.a) === k);
    // Groups of pieces that would pass for each other within 0.02.
    const alike = new Map<number, number>();
    const root = (p: number): number => (alike.has(p) ? root(alike.get(p)!) : p);
    for (const m of own) if (m.off < 0.02 && root(m.a) !== root(m.b)) alike.set(root(m.a), root(m.b));
    const groups = new Map<number, number[]>();
    for (const p of new Set(own.map((m) => m.a))) groups.set(root(p), [...(groups.get(root(p)) ?? []), p]);
    console.log(`  ${k.padEnd(7)} least ${own[0].off.toFixed(4)}  alike: ${[...groups.values()].filter((g) => g.length > 1).map((g) => `[${g}]`).join(' ') || 'none'}  the same another way round: ${own.filter((m) => m.a === m.b && m.off < 0.02).map((m) => m.a).join(', ') || 'none'}`);
  }
}
