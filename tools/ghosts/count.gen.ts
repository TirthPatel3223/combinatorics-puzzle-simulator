/** npx vite-node tools/ghosts/count.gen.ts <key of GHOSTS_FIT> <id> '<curve>' ...  Pieces in all and seen, for other cut curves: scraps inside mean that layers cross where no photo shows them. */
import { GHOSTS_FIT } from '../../src/remold/ghosts';
import type { RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { specOf } from '../../src/remold/specs';

const [, , key, id, ...curves] = process.argv;
for (const c of curves) {
  if (c !== '-') (GHOSTS_FIT as any)[key].curve = JSON.parse(c);
  const m = new Model(specOf(id as RemoldId));
  const kinds = new Map<string, number>();
  for (const p of m.pieces) {
    const k = `${m.outside.includes(p) ? 'out' : 'in'}${p.sites.length}`;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
  }
  console.log(c, m.pieces.length, m.outside.length, m.stickerCount, JSON.stringify([...kinds].sort()));
}
