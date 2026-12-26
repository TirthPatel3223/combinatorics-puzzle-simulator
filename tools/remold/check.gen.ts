/** npx vite-node tools/remold/check.gen.ts [id,id…]  Pieces, stickers and free turns of each model, and whether a scramble plays and undoes. */
import { REMOLD_IDS, type RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { mulberry32, scramble } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State, invertTurn } from '../../src/remold/state';

for (const id of (process.argv[2]?.split(',') ?? REMOLD_IDS) as RemoldId[]) {
  try {
    const t0 = performance.now();
    const m = new Model(specOf(id));
    const t1 = performance.now();
    const s = State.solved(m);
    const kinds = new Map<number, number>();
    for (const p of m.outside) kinds.set(p.sites.length, (kinds.get(p.sites.length) ?? 0) + 1);
    const free = m.spec.grips.filter((_, i) => s.canTurn(i)).map((g) => g.name);
    let note = '';
    try {
      const turns = scramble(m, mulberry32(5));
      const x = State.solved(m);
      for (const t of turns) x.apply(t);
      const solved = x.isSolved();
      for (const t of [...turns].reverse()) x.apply(invertTurn(t));
      note = `scramble ${turns.length} solved ${solved} back ${x.isSolved()}`;
    } catch (e) { note = `SCRAMBLE ${(e as Error).message}`; }
    console.log(id, `${m.pieces.length}/${m.outside.length} pieces`, `stickers ${m.stickerCount}`, JSON.stringify([...kinds].sort((a, b) => a[0] - b[0])), `free ${free.length}/${m.spec.grips.length}${free.length < m.spec.grips.length ? ' ' + free.join(' ') : ''}`, note, `${Math.round(t1 - t0)}+${Math.round(performance.now() - t1)} ms`);
  } catch (e) { console.log(id, 'FAILED', (e as Error).stack?.split('\n').slice(0, 4).join(' | ')); }
}
