/** npx vite-node tools/duo/mixing.gen.ts [scrambles]: how well the Duo scrambles mix, and what the numbers would be by chance. */
import { GRID_MODS } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn } from '../../src/gridmods/notation';
import { ROUNDS, duoScramble, reopenerOf } from '../../src/gridmods/reopen';
import { mulberry32 } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';

const count = Number(process.argv[2] ?? 300);
for (const { id } of GRID_MODS.filter((p) => specOf(p.id).thin)) {
  const model = new Model(specOf(id));
  const { grips, lead, thin } = model.spec;
  const start = State.solved(model);
  const names = (f: Iterable<number>) => [...f].map((g) => grips[g].name).join(' ');
  console.log(`\n${id}: ${model.pieces.length} pieces, ${model.stickerCount} stickers, half layers on axis ${thin!.k}, lead ${lead.join(' ') || '-'}\n  free when solved: ${names(start.free())}`);
  const t0 = performance.now();
  try { reopenerOf(model); } catch (e) { console.log(String(e)); continue; }
  const t1 = performance.now();
  const half = (i: number) => { const b = model.pieces[i].block; const k = [0, 1, 2].find((q) => Math.min(Math.abs(b.lo[q]), Math.abs(b.hi[q])) > thin!.cut - 1e-6 || (Number.isFinite(b.lo[q] + b.hi[q]) && b.lo[q] * b.hi[q] > 0)); return k; };
  const pairs = model.pieces.flatMap((p, i) => model.pieces.flatMap((q, j) => (j > i && half(i) !== undefined && [0, 1, 2].every((k) => Math.sign(p.block.lo[k] + p.block.hi[k] || 0) === Math.sign(q.block.lo[k] + q.block.hi[k] || 0) && !(Number.isNaN(p.block.lo[k] + p.block.hi[k]) !== Number.isNaN(q.block.lo[k] + q.block.hi[k]))) ? [[i, j] as const] : [])));
  let whole = 0, open = 0, len = 0, max = 0, solved = 0, longest = 0;
  const reach = new Map<string, number>();
  for (let s = 1; s <= count; s++) {
    const a = performance.now();
    let turns;
    try { turns = duoScramble(model, mulberry32(s)); } catch (e) { console.log('  ' + String(e)); break; }
    longest = Math.max(longest, performance.now() - a);
    const state = State.solved(model);
    for (const t of turns) if (!state.apply(t)) throw new Error('blocked');
    whole += pairs.filter(([i, j]) => state.turnOf(i) === state.turnOf(j)).length / pairs.length;
    open += Number(grips.some((g, i) => /^[12]/.test(g.name) && state.canTurn(i)));
    solved += Number(state.isSolved());
    len += turns.length; max = Math.max(max, turns.length);
    if (s === 1) console.log('  ' + turns.map((t) => formatTurn(model, t)).join(' '));
  }
  console.log(`  ${pairs.length} pairs of halves; still together ${(100 * whole / count).toFixed(1)}% (by chance ${(100 / 8).toFixed(1)}%), a half layer free at the end ${(100 * open / count).toFixed(1)}%, solved ${solved}, turns ${(len / count).toFixed(0)} (most ${max}), tables ${(t1 - t0).toFixed(0)} ms, slowest ${longest.toFixed(0)} ms`);
}
