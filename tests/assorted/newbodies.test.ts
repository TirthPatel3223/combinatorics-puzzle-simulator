import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { mat3Vec } from '../../src/puzzle/vec';

const models = new Map<AssortedId, Model>();
const model = (id: AssortedId) => models.get(id) ?? models.set(id, new Model(specOf(id))).get(id)!;
const after = (id: AssortedId, text: string) => {
  const m = model(id);
  const st = State.solved(m);
  for (const move of parseSequence(m, text)) expect(st.apply(resolveMove(st, move)!), text).toBe(true);
  return st;
};
const free = (id: AssortedId, text: string) => after(id, text).free().map((g) => model(id).spec.grips[g].name).sort();
const FRUITS = ['zepuzzles-devil-fruit-2x2-v1', 'zepuzzles-devil-fruit-2x2-v2'] as const;

it.each(['calvins-x-2x2-v2', 'calvins-x-2x2-v3', 'witeden-sq224', 'sq224-plus', ...FRUITS] as const)('%s: its example can be played', (id) => {
  expect(after(id, specOf(id).example).isSolved()).toBe(false);
});

describe('X-2x2 V2 and V3', () => {
  it('V3: only its two layers turn when solved; once they line up three halves do', () => {
    const id = 'calvins-x-2x2-v3';
    expect(free(id, '')).toEqual(['B', 'F']);
    expect(free(id, 'F')).toEqual(['B', 'DDR', 'F', 'R', 'UUR']);
    expect(free(id, 'B')).toEqual(['B', 'DRR', 'F', 'U', 'URR']);
    // Half of a layer that is askew cannot leave it.
    expect(free(id, 'F2')).toEqual(['B', 'F']);
    expect(after(id, 'F').inShape()).toBe(false);
    // Both layers the same way round turn the whole cube.
    expect(after(id, "F3 B3'").isSolved()).toBe(true);
    expect(after(id, 'F R').members(model(id).gripNamed('F'))).toHaveLength(6);
  });

  it('V2: only the level halves turn when solved; a quarter turn frees two layers and two slanted halves', () => {
    const id = 'calvins-x-2x2-v2';
    expect(free(id, '')).toEqual(['D', 'U']);
    expect(free(id, 'U')).toEqual(['D', 'L', 'R', 'U', 'UB', 'UF']);
    expect(free(id, 'D')).toEqual(['B', 'D', 'F', 'U', 'UL', 'UR']);
    expect(after(id, 'U2').inShape()).toBe(true);
    expect(after(id, "U D'").isSolved()).toBe(true);
    // A layer turned by a sixth still leaves the level cut open.
    expect(free(id, 'U R')).toEqual(['D', 'L', 'R', 'U', 'UB', 'UF']);
  });
});

describe.each([['witeden-sq224', 12, 24], ['sq224-plus', 16, 48]] as const)('%s', (id, ring, pairs) => {
  it('has eight caps and two rings of wedges', () => {
    const m = model(id);
    const solved = State.solved(m);
    expect(m.pieces).toHaveLength(8 + 2 * ring);
    expect(solved.members(m.gripNamed('u'))).toHaveLength(ring);
    expect(solved.members(m.gripNamed('U'))).toHaveLength(ring + 4);
    expect(solved.members(m.gripNamed('R'))).toHaveLength(ring + 4);
  });

  it('turns every half always, a ring only under four caps', () => {
    const halves = ['B', 'D', 'F', 'L', 'R', 'U'];
    expect(free(id, '')).toEqual([...halves, 'u', 'd'].sort());
    expect(free(id, 'u')).toEqual([...halves, 'u', 'd'].sort());
    expect(free(id, 'R')).toEqual(halves);
    expect(free(id, 'u3 R2')).toEqual([...halves, 'u', 'd'].sort());
    // Everything on its side: the rings lie under the front and the back.
    expect(free(id, "R L'")).toEqual([...halves, 'b', 'f'].sort());
  });

  it('mixes the wedges of both rings and leaves the puzzle out of shape', { timeout: 60000 }, () => {
    const m = model(id);
    const wedges = m.pieces.flatMap((p, i) => (Math.abs(p.center[1]) < 0.5 ? [i] : []));
    expect(wedges).toHaveLength(2 * ring);
    /** Corners start with their wedges together; how many pairs of them still are. */
    const corner = (i: number) => m.pieces[i].sides.slice(0, 3).join();
    for (const seed of [1, 2, 3]) {
      const st = State.solved(m);
      for (const t of scramble(m, seededRng(seed)).turns) expect(st.apply(t)).toBe(true);
      expect(st.inShape()).toBe(false);
      const now = (i: number) => mat3Vec(st.matrix(i), m.pieces[i].center).map((x) => (x > 0 ? 1 : 0)).join();
      let [together, all] = [0, 0];
      for (const a of wedges) for (const b of wedges) if (a < b && corner(a) === corner(b)) [together, all] = [together + (now(a) === now(b) ? 1 : 0), all + 1];
      expect(all).toBe(pairs);
      expect(together).toBeLessThan(pairs / 2);
    }
  });
});

describe('WitEden SQ224', () => {
  const id = 'witeden-sq224';
  it('is half as high again as wide: a half turn keeps its shape, a quarter turn of an upright half does not', () => {
    expect(after(id, 'U').inShape()).toBe(true);
    expect(after(id, 'R2').inShape()).toBe(true);
    expect(after(id, 'R').inShape()).toBe(false);
  });

  it('a ring comes round after twelve steps, in shape after every third', () => {
    const quarter = after(id, 'u3');
    expect(quarter.inShape()).toBe(true);
    expect(quarter.isSolved()).toBe(false);
    expect(after(id, 'u').inShape()).toBe(false);
    expect(after(id, '(u3) x 4').isSolved()).toBe(true);
    expect(after(id, 'u2 u2 u2 u2 u2 u2').isSolved()).toBe(true);
  });

  it('has a wedge round every upright edge of a ring, with both its colours', () => {
    const wedges = model(id).pieces.filter((p) => Math.abs(p.center[1]) < 0.5);
    const edge = wedges.filter((p) => Math.abs(Math.abs(p.center[0]) - Math.abs(p.center[2])) < 1e-3);
    expect(edge).toHaveLength(8);
  });
});

describe('Devil Fruits', () => {
  it.each(FRUITS)('%s: a 2x2x2 on which a corner turned on the spot shows', (id) => {
    expect(after(id, "(R U R' U') x 6").isSolved()).toBe(true);
    expect(after(id, "(R' D' R D) x 2").isSolved()).toBe(false);
    expect(after(id, "R L'").isSolved()).toBe(true);
    expect(after(id, 'R').inShape()).toBe(true);
  });

  it.each(FRUITS)('%s: closed pieces, a stem on one of them, all in the colours of the fruit', async (id) => {
    const wasm = await Module();
    wasm.setup();
    const m = model(id);
    const { colors, sculpt } = m.spec;
    const built = buildPieces(wasm, m, m.pieces);
    const green = INK + sculpt!.tubes[0].color;
    expect(built.map((b) => b.paint.includes(green)).filter(Boolean)).toHaveLength(1);
    built.forEach((b, i) => {
      expect(Math.max(...b.paint)).toBeLessThan(INK + colors.length);
      expect(b.positions.every(Number.isFinite) && b.normals.every(Number.isFinite)).toBe(true);
      for (let k = 0; k < b.paint.length; k += 7) {
        expect(Math.hypot(b.normals[3 * k], b.normals[3 * k + 1], b.normals[3 * k + 2])).toBeCloseTo(1, 2);
        for (let a = 0; a < 3; a++) expect(b.positions[3 * k + a] * (m.pieces[i].sides[a] as number)).toBeGreaterThan(-1e-4);
      }
    });
  });

  it('the yellow flowers lie on a cut, across from each other', () => {
    const { leaves } = model('zepuzzles-devil-fruit-2x2-v2').spec.sculpt!;
    const domes = leaves!.filter((l) => l.top.length < 12).map((l) => l.top[0][0]);
    expect(domes).toHaveLength(2);
    for (const p of domes) expect(Math.abs(p[0])).toBeLessThan(0.08);
    expect(domes[0].reduce((s, x, i) => s + x * domes[1][i], 0)).toBeLessThan(-0.95);
  });
});
