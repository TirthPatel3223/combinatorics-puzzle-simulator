import Module from 'manifold-3d';
import { expect, it } from 'vitest';
import { outsideBy } from '../../src/assorted/body';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { State } from '../../src/assorted/state';
import { gap } from '../../src/assorted/surface';
import { rotationByAngle } from '../../src/curvy/orient';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const after = (id: AssortedId, text: string) => {
  const st = State.solved(modelOf(id));
  for (const m of parseSequence(modelOf(id), text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
  return st;
};

const built = new Map<AssortedId, Vec3[][]>();

/** How deep any point of a turning piece gets into a resting one, or the other way round, while a layer is part of the way round. */
async function overlap(id: AssortedId, moves: string, grip: string, degrees: readonly number[]) {
  const wasm = await Module();
  wasm.setup();
  const model = modelOf(id);
  const { spec } = model;
  const st = after(id, moves);
  const clouds = built.get(id) ?? buildPieces(wasm, model, model.pieces, false).map((b) => {
    const out: Vec3[] = [];
    const n = b.stickersFrom ? b.indices.slice(0, b.stickersFrom).reduce((m, i) => Math.max(m, i + 1), 0) : 0;
    const step = Math.max(1, Math.floor(n / 500));
    for (let i = 0; i < n; i += step) out.push([b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]]);
    return out;
  });
  built.set(id, clouds);
  /** How far inside a piece, where it was when solved, a point lies. */
  const depth = (i: number, p: Vec3) => {
    let d = Infinity;
    for (let k = 0; k < spec.cuts.length && d > 0; k++) if (model.pieces[i].sides[k]) d = Math.min(d, model.pieces[i].sides[k] * gap(spec.cuts[k].s, p));
    for (const h of spec.holes ?? []) if (d > 0) d = Math.min(d, gap(h, p));
    return d > 0 ? Math.min(d, -outsideBy(spec, p).d) : d;
  };
  const g = model.gripNamed(grip);
  const inside = new Set(st.members(g));
  expect(inside.size).toBeGreaterThan(5);
  let worst = 0;
  for (const a of degrees) {
    const turn = rotationByAngle(spec.grips[g].axis, (a * Math.PI) / 180);
    const at = model.pieces.map((_, i): Mat3 => (inside.has(i) ? mat3Mul(turn, st.matrix(i)) : st.matrix(i)));
    model.pieces.forEach((_, i) => model.pieces.forEach((_, j) => {
      if (inside.has(i) === inside.has(j)) return;
      const m = mat3Mul(mat3Transpose(at[j]), at[i]);
      for (const p of clouds[i]) worst = Math.max(worst, depth(j, mat3Vec(m, p)));
    }));
  }
  return worst;
}
/** The pieces end 0.003 before a cut; the profiles of the bent ones are drawn in facets. */
const TOUCH = 5e-3;

const BIRDS = 'calvins-bao-niao-chao-feng-fisher-cube';
const CAGE = 'lefun-deformed-3x3-centrosphere';
const SHELL = 'fanxin-nautilus-cube';
it.each([
  [BIRDS, '', 'R', [20, 45, 70]],
  [BIRDS, "R U' F", 'U', [20, 45, 70]],
  [BIRDS, '', 'M', [20, 45, 70]],
  [BIRDS, 'F R2 U', 'E', [20, 45, 70]],
  [CAGE, '', 'R', [20, 45, 70]],
  [CAGE, "R U' F", 'U', [20, 45, 70]],
  [CAGE, '', 'M', [20, 45, 70]],
  [CAGE, 'F R2 U', 'E', [20, 45, 70]],
  [SHELL, '', 'U', [25, 70, 130]],
  [SHELL, '', 'S', [25, 70, 130]],
  [SHELL, 'S U18 S', 'D', [25, 70, 130]],
  [SHELL, 'S U18', 'S', [25, 70, 130]],
] as const)('%s, after "%s", turns %s without its parts touching', async (id, moves, grip, degrees) => {
  expect(await overlap(id, moves, grip, degrees)).toBeLessThan(TOUCH);
}, 60000);
