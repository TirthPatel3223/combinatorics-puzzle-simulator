/** Facts of the crazy (circle) cubes, from the sources in docs/crazy.md. */
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import type { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { State, invertTurn } from '../../src/assorted/state';
import { type Vec3, dot, mat3Vec, sub } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const run = (model: Model, text: string, st = State.solved(model)): State => {
  for (const m of parseSequence(model, text)) {
    const turn = resolveMove(st, m);
    if (!turn || !st.apply(turn)) throw new Error(`${text}: blocked`);
  }
  return st;
};
const near = (a: Vec3, b: Vec3, by = 0.02) => Math.hypot(...sub(a, b)) < by;
/** Where every piece stands. */
const places = (st: State): Vec3[] => st.model.pieces.map((p, i) => mat3Vec(st.matrix(i), p.center));
const facing = (model: Model, way: Vec3) => model.pieces.flatMap((p, i) => (p.spots.some((s) => dot(s.p, way) > 0.99) && Math.hypot(...sub(p.center, way.map((x) => x * dot(p.center, way)) as unknown as Vec3)) < 0.75 && p.faces.length === 1 ? [i] : []));
const WAYS: Record<'U' | 'D' | 'F' | 'B' | 'R' | 'L', Vec3> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
const cube = (n: string): Vec3 => WAYS[n as 'U'];
/** Where another colour shows than in the solved puzzle, as `face @ place`. */
function wrong(st: State): string[] {
  const { model } = st;
  const home = places(State.solved(model));
  const at = places(st);
  return at.flatMap((p, i) => {
    const slot = home.findIndex((q) => near(p, q));
    if (slot < 0) return ['nowhere'];
    return model.pieces[slot].faces.flatMap((f) => {
      const n = f as number;
      const way = Object.values(WAYS)[n];
      const from = Object.values(WAYS).findIndex((w) => dot(mat3Vec(st.matrix(i), w), way) > 0.99);
      return from === n ? [] : [`${'UDFBRL'[n]}<${'UDFBRL'[from]} ${home[slot].map((x) => x.toFixed(2)).join(' ')}`];
    });
  });
}
function* walk(model: Model, moves: number, seed: number): Generator<State> {
  const st = State.solved(model);
  for (let k = 0; k < moves; k++) {
    seed = (seed * 48271) % 2147483647;
    const g = seed % model.spec.grips.length;
    if (!st.canTurn(g)) continue;
    const n = st.leastSteps(g);
    st.apply(st.step(g, n > 1 ? n : (seed >> 8) % 2 ? 1 : -1));
    yield st;
  }
}

const TWOS: [AssortedId, string][] = [
  ['mf8-crazy-2x2-plus-type-000', 'URF'],
  ['mf8-crazy-2x2-plus-type-001', 'UR'],
  ['mf8-crazy-2x2-plus-type-011', 'U'],
  ['shengshou-full-function-crazy-2x2', 'ULB'],
  ['super-crazy-2x2', 'ULB'],
];

describe('crazy 2x2x2s', () => {
  it.each(TWOS)('%s: only the circles of %s stay when their faces turn', (id, still) => {
    const model = modelOf(id);
    for (const f of 'UDFBRL') {
      const st = run(model, f);
      const circle = model.pieces.flatMap((p, i) => (p.faces.length === 1 && p.spots.every((s) => dot(s.p, cube(f)) > 0.99) ? [i] : []));
      expect(circle).toHaveLength(4);
      // A quarter turn of a face with a circle that stays, or of the half across from it, turns the circle against its rim.
      const moved = circle.filter((i) => st.orientation(i) !== 0).length;
      expect(moved, f).toBe(still.includes(f) ? 0 : 4);
    }
  });

  it.each(TWOS)('%s: every part always stands where a part of its kind belongs, and the glued corner leads', (id) => {
    const model = modelOf(id);
    const home = places(State.solved(model));
    for (const st of walk(model, 150, 7)) {
      const at = places(st);
      const taken = at.map((p) => home.findIndex((q) => near(p, q)));
      expect(taken).not.toContain(-1);
      expect(new Set(taken).size).toBe(taken.length);
      expect(taken.every((to, i) => model.pieces[to].faces.length === model.pieces[i].faces.length)).toBe(true);
    }
  });

  it('type 000 ties every quarter of a circle to the one straight across the cube, like an edge (PuzzleMad)', () => {
    const model = modelOf('mf8-crazy-2x2-plus-type-000');
    const inner = model.pieces.flatMap((p, i) => (p.faces.length === 1 ? [i] : []));
    const pairs = inner.flatMap((a) => inner.filter((b) => b > a && near(model.pieces[a].center.map((x) => (Math.abs(x) > 0.6 ? -x : x)) as unknown as Vec3, model.pieces[b].center)).map((b) => [a, b] as const));
    expect(pairs).toHaveLength(12);
    for (const st of walk(model, 300, 11)) for (const [a, b] of pairs) expect(st.orientation(a)).toBe(st.orientation(b));
  });

  it('the discs of the ShengShou Crazy 2x2 turn by themselves', () => {
    const model = modelOf('shengshou-crazy-2x2');
    const st = run(model, 'u');
    expect(model.pieces.filter((_, i) => st.orientation(i) !== 0)).toHaveLength(4);
    expect(run(model, "B u u' B'").isSolved()).toBe(true);
  });
});

describe('crazy 3x3x3s', () => {
  const PLANETS: Record<string, string> = { mercury: 'DFBRL', venus: 'FBRL', earth: 'DBRL', mars: 'BRL', jupiter: 'U', saturn: 'UD', uranus: 'UF', neptune: 'UFR' };
  it.each(Object.entries(PLANETS))('%s: the circles of %s stay (mf8s own chart)', (planet, still) => {
    const model = modelOf(`dayan-mf8-crazy-3x3-plus-${planet}` as AssortedId);
    for (const f of 'UDFBRL') {
      const st = run(model, f);
      const circle = facing(model, cube(f));
      expect(circle).toHaveLength(9);
      expect(circle.filter((i) => st.orientation(i) !== 0), f).toHaveLength(still.includes(f) ? 0 : 9);
      expect(model.pieces.filter((_, i) => st.orientation(i) !== 0)).toHaveLength(still.includes(f) ? 20 : 29);
    }
  });

  it('a whole layer still turns as one: face, middle and far face together turn the puzzle over', () => {
    for (const id of ['dayan-mf8-crazy-3x3-plus-neptune', 'shengshou-crazy-3x3', 'dayan-mf8-crazy-3x3-plus-mars'] as const) {
      const model = modelOf(id);
      const st = run(model, "U E' D'");
      expect(new Set(model.pieces.map((_, i) => st.orientation(i))).size).toBe(1);
    }
  });

  it('blocks a circle while a whole piece lies across it', () => {
    const two = modelOf('dayan-mf8-crazy-3x3-2-faces');
    const st = run(two, 'R');
    expect(st.canTurn(two.gripNamed('U'))).toBe(false);
    expect(st.canTurn(two.gripNamed('D'))).toBe(false);
    expect(run(two, 'R2').canTurn(two.gripNamed('U'))).toBe(true);
    const four = modelOf('dayan-mf8-crazy-3x3-4-faces');
    expect(run(four, 'R').canTurn(four.gripNamed('F'))).toBe(false);
    expect(run(four, 'U').canTurn(four.gripNamed('F'))).toBe(true);
    for (const m of [two, four]) for (const s of walk(m, 200, 3)) expect(s.free().length).toBeGreaterThan(1);
  });
});

describe('DianSheng Crazy 3x3x2 (after Jaap Scherphuis)', () => {
  const model = () => modelOf('diansheng-crazy-3x3x2');
  const changed = (st: State) => model().pieces.filter((_, i) => st.orientation(i) !== 0).length;
  it('takes both circles along with the layer of the glued corner, and none with the other', () => {
    const m = model();
    const counts = ['U', 'D'].map((f) => changed(run(m, f)));
    // 8 outer parts, and 9 + 9 parts of the circles.
    expect(counts.sort((a, b) => a - b)).toEqual([8, 26]);
  });
  it('allows only half turns of the top while a slice stands on end, and they change the shape', () => {
    const m = model();
    const st = run(m, 'M');
    const u = m.gripNamed('U');
    expect(st.leastSteps(u)).toBe(2);
    expect(resolveMove(st, parseSequence(m, 'U')[0])).toBeNull();
    expect(run(m, "M U2 M'").isSolved()).toBe(false);
    expect(run(m, "M U2 U2 M'").isSolved()).toBe(true);
  });
  it.each([
    ['R U2 F U2 R U2 F U2', ['RF', 'RB']],
    ['F U2 R U2 F R U2 F U2 R U2 F R U2', ['RF', 'RB']],
    ['R L U2 F U2 R L U2 F U2', ['F', 'B']],
    ["M' U2 M U2 M' U2 M U2 M' U2 M U2", ['F']],
    ["R L F B U' F R F U R L F B U R F R U'", ['F', 'R']],
    ['R L F R U2 F B R L D2 F B R F', ['F', 'B', 'R', 'L']],
  ] as const)('%s solves it when the circle parts at %s are upside down, and nothing else is', (text, flipped) => {
    const m = model();
    // Undone from solved, the published sequence makes the case it is for.
    const st = State.solved(m);
    const seen = State.solved(m);
    const turns = parseSequence(m, text).map((move) => {
      const turn = resolveMove(seen, move)!;
      seen.apply(turn);
      return turn;
    });
    for (const t of turns.reverse()) expect(st.apply(invertTurn(m, t))).toBe(true);
    const where = wrong(st).filter((w) => w.startsWith('U')).map((w) => {
      const [x, , z] = w.split(' ').slice(1).map(Number);
      return `${x > 0.3 ? 'R' : x < -0.3 ? 'L' : ''}${z > 0.3 ? 'F' : z < -0.3 ? 'B' : ''}`;
    });
    expect(where.sort()).toEqual([...flipped].sort());
    expect(wrong(st)).toHaveLength(2 * flipped.length);
  });
});

describe('crazy 4x4x4s and 5x5x5s', () => {
  it.each(['shengshou-crazy-4x4', 'shengshou-crazy-4x4-v2', 'shengshou-crazy-4x4-v3', 'shengshou-crazy-5x5-v1', 'shengshou-crazy-5x5-v2', 'shengshou-crazy-5x5-v3', 'shengshou-crazy-5x5-v4'] as const)('%s: circles stay with their face, go with the layer below', (id) => {
    const model = modelOf(id);
    const inside = { 'shengshou-crazy-4x4': 4, 'shengshou-crazy-4x4-v2': 12, 'shengshou-crazy-4x4-v3': 16, 'shengshou-crazy-5x5-v1': 5, 'shengshou-crazy-5x5-v2': 9, 'shengshou-crazy-5x5-v3': 21, 'shengshou-crazy-5x5-v4': 25 }[id];
    const up = model.pieces.flatMap((p, i) => (p.spots.some((s) => s.face === 0) ? [i] : []));
    const [face, second] = [run(model, 'U'), run(model, '2U')];
    expect(up.filter((i) => face.orientation(i) === 0)).toHaveLength(inside);
    expect(up.filter((i) => second.orientation(i) !== 0)).toHaveLength(inside);
  });

  it('the first 4x4x4 carries a 2x2x2: the three circle parts at a corner never part', () => {
    const model = modelOf('shengshou-crazy-4x4');
    const small = model.pieces.flatMap((p, i) => (p.faces.length === 1 && Math.hypot(...p.center.map((x) => (Math.abs(x) > 0.6 ? 0 : x))) < 0.3 ? [i] : []));
    expect(small).toHaveLength(24);
    const corner = (i: number) => model.pieces[i].center.map(Math.sign).join();
    for (const st of walk(model, 300, 5)) for (const i of small) for (const j of small) if (corner(i) === corner(j)) expect(st.orientation(i)).toBe(st.orientation(j));
  });
});
