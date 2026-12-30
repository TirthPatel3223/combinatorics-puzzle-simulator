/**
 * The app's final meshes for layover.py, solved or with the layers of one axis turned, and mirrored along some axes with the colours
 * kept (the other choice of which thick layer hides the cut). Reads fit-out/camouflage/wanted.json, written by layover.py.
 *   npx vitest run --config tools/camouflage/vitest.config.ts tools/camouflage/mesh.gen.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { buildPieces } from '../../src/bandaged/render/build';
import { parseTurns } from '../../src/bandaged/notation';
import { specOf } from '../../src/bandaged/specs';
import { State, move, turnMatrix } from '../../src/bandaged/state';
import type { Vec3 } from '../../src/puzzle/vec';

interface Wanted { readonly name: string; readonly id: BandagedId; readonly flip: readonly number[]; readonly axis: number; readonly angles: readonly number[]; readonly moves?: string; readonly last?: readonly [string, number] }
const wanted = JSON.parse(readFileSync('fit-out/camouflage/wanted.json', 'utf8')) as Wanted[];
mkdirSync('fit-out/camouflage/mesh', { recursive: true });
/** Faces U R F D L B, and the one across. */
const AXIS = [1, 0, 2, 1, 0, 2];
it('writes the meshes', () => {
  const made = new Map<BandagedId, { model: Model; built: ReturnType<typeof buildPieces> }>();
  for (const { name, id, flip, axis, angles, moves, last } of wanted) {
    if (!made.has(id)) {
      const model = new Model(specOf(id));
      made.set(id, { model, built: buildPieces(model) });
    }
    const { model, built } = made.get(id)!;
    const odd = flip[0] * flip[1] * flip[2] < 0;
    const colour = (c: number) => (c >= 0 && model.spec.colors.length === 6 && flip[AXIS[c]] < 0 ? (c + 3) % 6 : c);
    // Layers of the axis, from its positive end.
    const middle = (i: number) => {
      const x = model.hulls[i].map((q) => q[axis] * flip[axis]);
      return (Math.min(...x) + Math.max(...x)) / 2;
    };
    const levels = [...new Set(model.pieces.flatMap((q, i) => (q.hidden ? [] : [Math.round(middle(i) * 1000)])))].sort((a, b) => b - a);
    // Moves of the app first, then one part left on its way.
    const s = State.solved(model);
    for (const t of parseTurns(model, moves ?? '')) if (!s.apply(t)) throw new Error(`${name}: blocked`);
    const g = last && model.gripNamed(last[0]);
    const going = new Set(g === undefined ? [] : s.members(g) ?? []);
    if (last && !going.size) throw new Error(`${name}: ${last[0]} is blocked`);
    const way = last && { r: turnMatrix(model.spec.grips[g!].axis, (-last[1] * Math.PI) / 180), t: [0, 0, 0] as Vec3 };
    const p: number[] = [];
    const c: number[] = [];
    const piece: number[] = [];
    built.forEach((b, i) => {
      const k = levels.reduce((best, l, j) => (Math.abs(l - middle(i) * 1000) < Math.abs(levels[best] - middle(i) * 1000) ? j : best), 0);
      const t = (-(angles[k] ?? 0) * Math.PI) / 180;
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (let q = 0; q < b.indices.length; q += 3) {
        for (const j of odd ? [0, 2, 1] : [0, 1, 2]) {
          let from = move(s.motion(i), [0, 1, 2].map((a) => b.positions[3 * b.indices[q + j] + a]) as unknown as Vec3);
          if (way && going.has(i)) from = move(way, from);
          const at = from.map((x, a) => x * flip[a]);
          const [x, y] = [at[u], at[v]];
          at[u] = Math.cos(t) * x - Math.sin(t) * y;
          at[v] = Math.sin(t) * x + Math.cos(t) * y;
          p.push(...at.map((z) => +z.toFixed(4)));
        }
        c.push(colour(b.paint[b.indices[q]]));
        piece.push(i);
      }
    });
    const mid = (model.spec.middle ?? [0, 0, 0]).map((x, a) => x * flip[a]);
    writeFileSync(`fit-out/camouflage/mesh/${name}.json`, JSON.stringify({ p, c, piece, colors: model.spec.colors, plastic: model.spec.look.plastic, middle: mid }));
  }
});
