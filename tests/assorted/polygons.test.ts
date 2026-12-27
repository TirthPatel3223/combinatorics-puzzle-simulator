import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { gripAt } from '../../src/assorted/render/picking';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { type Vec3, dot, length, mat3Vec, sub, scale } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const ODD = ['kanyon-triangle-1', 'kanyon-curvy-pentagon-1', 'kanyon-heptagon-1'] as const;
const SHIFTING = ['mf8-super-square-1', 'kanyon-hexagon-1', 'kanyon-octagon-1'] as const;
const ZERO = ['kanyon-hexagon-0', 'kanyon-hexagon-0-tower'] as const;
const ALL: readonly AssortedId[] = [...ODD, ...SHIFTING, ...ZERO];

const after = (id: AssortedId, text: string) => {
  const model = modelOf(id);
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) {
    const turn = resolveMove(st, m);
    expect(turn, `${id} ${text}`).not.toBeNull();
    st.apply(turn!);
  }
  return st;
};
const sliceFree = (id: AssortedId, text: string) => after(id, text).canTurn(modelOf(id).gripNamed('S'));
const steps = (id: AssortedId, grip = 'U') => 360 / modelOf(id).spec.grips[modelOf(id).gripNamed(grip)].degrees;

describe('Square-1s of other shapes', () => {
  it('slice at the places their cuts line up', () => {
    const open = (id: AssortedId) => Array.from({ length: steps(id) }, (_, k) => k).filter((k) => sliceFree(id, k ? `U${k}` : ''));
    // A corner is two steps wide and an edge one: every third place has a corner across the slice.
    expect(open('mf8-super-square-1')).toEqual([0, 2, 3, 5, 6, 8, 9, 11]);
    for (const id of ['kanyon-hexagon-1', 'kanyon-octagon-1'] as const) expect(open(id)).toEqual(Array.from({ length: steps(id) }, (_, k) => k).filter((k) => k % 3 !== 2));
    for (const id of ZERO) expect(open(id)).toHaveLength(6);
    for (const id of ODD) expect(open(id)).toEqual(Array.from({ length: steps(id) / 2 }, (_, k) => 2 * k));
  });

  it.each(ODD)('%s only slices with like pieces above and below, and keeps its shape', (id) => {
    for (const [text, free] of [['U', false], ["D'", false], ['U D', true], ["U3 D'", true], ['U2 D', false], ['U D S', true], ['U D S U', false], ['U D S U D2', false], ['U2 S D2 S U D', true]] as const) expect(sliceFree(id, text), text).toBe(free);
    // Both layers half a side on, sliced, and back again.
    expect(after(id, "U D S U' D'").inShape()).toBe(true);
    expect(after(id, "U D S U' D'").isSolved()).toBe(false);
    for (let seed = 1; seed < 9; seed++) {
      const st = State.solved(modelOf(id));
      for (const t of scramble(modelOf(id), seededRng(seed)).turns) st.apply(t);
      // Each layer has a corner over a side or over a corner of the middle one: a step puts it right.
      expect(['', 'U', 'D', 'U D'].filter((fix) => {
        const s = st.clone();
        for (const m of parseSequence(modelOf(id), fix)) s.apply(resolveMove(s, m)!);
        return s.inShape();
      })).toHaveLength(1);
    }
  });

  it.each(SHIFTING)('%s changes its shape', (id) => {
    expect(after(id, 'S').inShape()).toBe(false);
    expect(after(id, 'S S').isSolved()).toBe(true);
  });
  it.each(ZERO)('%s never does', (id) => {
    expect(after(id, 'U S D2 S').inShape()).toBe(true);
    expect(after(id, 'U S D2 S').isSolved()).toBe(false);
  });

  it('turns the four rings of the Super Square-1 round a column that stays, and flips half of that with the slice', () => {
    const id = 'mf8-super-square-1';
    const model = modelOf(id);
    const column = model.pieces.flatMap((p, i) => (p.sides[0] === -1 ? [i] : []));
    expect(column).toHaveLength(2);
    for (const name of ['U', '2U', '2D', 'D']) {
      const members = State.solved(model).members(model.gripNamed(name));
      expect(members).toHaveLength(8);
      expect(members.some((i) => column.includes(i))).toBe(false);
    }
    const st = after(id, 'S');
    expect(column.filter((i) => st.orientation(i) !== 0)).toHaveLength(1);
  });

  it('reads steps of two digits', () => {
    const [move] = parseSequence(modelOf('kanyon-octagon-1'), "U11'");
    expect([move.steps, move.dir]).toEqual([11, 1]);
    expect(parseSequence(modelOf('kanyon-octagon-1'), 'U23')[0]).toMatchObject({ steps: 1, dir: 1 });
  });

  it('turns the slice on a click on either half of the middle layer', () => {
    for (const id of ALL) {
      const model = modelOf(id);
      const st = State.solved(model);
      const middle = model.pieces.flatMap((p, i) => (Math.abs(p.center[1]) < 0.05 && model.spec.grips.every((g, k) => g.name === 'S' || !st.members(k).includes(i)) ? [i] : []));
      expect(middle.length, id).toBe(2);
      for (const i of middle) expect(model.spec.grips[gripAt(st, i, model.pieces[i].center)].name).toBe('S');
    }
  });

  it.each(ALL)('scrambles %s with a slice after every round of layer turns', (id) => {
    const model = modelOf(id);
    const seen = new Set<string>();
    let moved = 0;
    const N = 60;
    for (let seed = 1; seed <= N; seed++) {
      const { turns } = scramble(model, seededRng(seed));
      const names = turns.map((t) => t.name);
      expect(names.filter((n) => n === 'S')).toHaveLength(model.spec.scramble);
      expect(names[names.length - 1]).toBe('S');
      expect(names.join(' ')).not.toMatch(/S S/);
      // No layer turns twice in a round.
      for (const round of names.join(' ').split('S')) expect(new Set(round.match(/2?[UD]/g)).size).toBe((round.match(/2?[UD]/g) ?? []).length);
      const st = State.solved(model);
      for (const t of turns) expect(st.apply(t)).toBe(true);
      seen.add(model.pieces.map((_, i) => st.orientation(i)).join());
      moved += model.pieces.filter((p, i) => length(sub(mat3Vec(st.matrix(i), p.center), p.center)) > 1e-3).length / model.count;
    }
    expect(seen.size).toBe(N);
    expect(moved / N).toBeGreaterThan(0.75);
  });

  it('are coloured plastic all through', async () => {
    const wasm = await Module();
    wasm.setup();
    for (const id of ALL.filter((i) => i !== 'mf8-super-square-1')) {
      const model = modelOf(id);
      for (const b of buildPieces(wasm, model, model.pieces, false)) expect(b.paint.some((c) => c < 0), id).toBe(false);
    }
  });

  /**
   * A half turns about the slice's axis: every point of it keeps its height along the axis and its distance from it. So the halves
   * pass each other where, at every distance, the resting half ends lower than the turning one begins.
   */
  it.each(ODD)('lets the halves of %s pass each other with like pieces above and below, and not otherwise', async (id) => {
    const wasm = await Module();
    wasm.setup();
    const model = modelOf(id);
    const built = buildPieces(wasm, model, model.pieces);
    const axis = model.spec.grips[model.gripNamed('S')].axis;
    const overlap = (text: string): number => {
      const st = after(id, text);
      const lowest = new Map<number, number>();
      const highest = new Map<number, number>();
      built.forEach((b, i) => {
        const m = st.matrix(i);
        const turning = dot(mat3Vec(m, model.pieces[i].center), axis) > 0;
        const at = (k: number): Vec3 => mat3Vec(m, [b.positions[3 * k], b.positions[3 * k + 1], b.positions[3 * k + 2]]);
        for (let t = 0; t < b.indices.length; t += 3) {
          const [p, q, r] = [at(b.indices[t]), at(b.indices[t + 1]), at(b.indices[t + 2])];
          // Only what faces the other half counts, and large triangles are looked at in many places.
          if ([p, q, r].every((x) => Math.abs(dot(x, axis)) > 0.25)) continue;
          const n = Math.min(24, Math.max(1, Math.ceil(Math.max(length(sub(p, q)), length(sub(q, r)), length(sub(r, p))) / 0.02)));
          for (let u = 0; u <= n; u++) {
            for (let v = 0; u + v <= n; v++) {
              const x = [0, 1, 2].map((c) => (p[c] * u + q[c] * v + r[c] * (n - u - v)) / n) as unknown as Vec3;
              const h = dot(x, axis);
              const bin = Math.round(length(sub(x, scale(axis, h))) / 0.004);
              if (turning) lowest.set(bin, Math.min(lowest.get(bin) ?? 9, h));
              else highest.set(bin, Math.max(highest.get(bin) ?? -9, h));
            }
          }
        }
      });
      return Math.max(...[...lowest].map(([bin, low]) => (highest.get(bin) ?? -9) - low));
    };
    // The bends, and with them the overlap, are 0.07 to 0.17 deep.
    expect(overlap('')).toBeLessThan(0.012);
    expect(overlap('U D')).toBeLessThan(0.012);
    expect(overlap('U')).toBeGreaterThan(0.06);
  }, 60000);
});
