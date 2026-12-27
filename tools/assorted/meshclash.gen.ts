/**
 * Whether the drawn pieces stay on their own side of every cut while scrambles are played: all vertices of the built meshes,
 * also of parts that stand out of the body, which clash.gen.ts leaves out. ONLY=id,id -> fit-out/assorted/meshclash-<id>.txt
 */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { homeShare, pairShares, scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { gap } from '../../src/assorted/surface';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';

const mean = (a: readonly number[]) => a.reduce((x, y) => x + y, 0) / a.length;
it.each(env.ONLY!.split(',').map((x) => [x as AssortedId] as const))('%s', async (id) => {
  const wasm = await Module();
  wasm.setup();
  const m = new Model(specOf(id));
  const points = buildPieces(wasm, m, m.pieces).map((b) => {
    const seen = new Map<string, Vec3>();
    for (let i = 0; i < b.positions.length; i += 3) {
      const p: Vec3 = [b.positions[i], b.positions[i + 1], b.positions[i + 2]];
      seen.set(p.map((x) => Math.round(x * 40)).join(), p);
    }
    return [...seen.values()];
  });
  let worst = 0, where = '', turns = 0;
  for (let s = 0; s < 3; s++) {
    const st = State.solved(m);
    for (const t of scramble(m, seededRng(100 + s)).turns) {
      const inside = new Set(st.members(t.grip));
      points.forEach((own, i) => {
        const M = st.matrix(i);
        for (const p of own) {
          const q = mat3Vec(M, p);
          const d = Math.min(...m.spec.grips[t.grip].region.map(([f, side]) => gap(f, q) * side));
          const over = inside.has(i) ? -d : d;
          if (over > worst) [worst, where] = [over, `${t.name}, piece ${i}`];
        }
      });
      if (!st.apply(t)) where += ` BLOCKED ${t.name}`;
      turns++;
    }
  }
  const mixed = Array.from({ length: 40 }, (_, s) => {
    const { turns: own } = scramble(m, seededRng(500 + s)), st = State.solved(m);
    for (const t of own) st.apply(t);
    return [own.length, homeShare(st), mean(pairShares(st).map((p) => p.share))];
  });
  writeFileSync(`fit-out/assorted/meshclash-${id}.txt`, `${id}: ${points.flat().length} points, ${turns} turns, deepest ${worst.toFixed(4)} ${where} | scrambles: ${[0, 1, 2].map((k) => mean(mixed.map((x) => x[k])).toFixed(2)).join(' ')}\n`);
});
