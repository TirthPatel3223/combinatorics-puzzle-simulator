import { describe, expect, it } from 'vitest';
import { measure } from '../../src/tetra/mixing';
import { notate, resolveAlgorithm } from '../../src/tetra/notation';
import { tetraModel } from '../../src/tetra/pieces';
import { defaultScramble, generateScramble } from '../../src/tetra/scramble';
import { TETRA_IDS, type TetraId } from '../../src/tetra/specs';
import { TetraState, invertTurn } from '../../src/tetra/state';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { type Vec3, dot, mat3Vec, normalize } from '../../src/puzzle/vec';

/** Pieces that show, their coloured faces and the parts that turn (docs/tetrahedra.md); and how well a scramble mixes. */
const FACTS: Record<TetraId, { pieces: number; tiles: number; grips: number; together: number }> = {
  'lee-pyraminx-2': { pieces: 14, tiles: 28, grips: 4, together: 0.35 },
  'limcube-trefoil-1': { pieces: 52, tiles: 72, grips: 14, together: 0.2 },
  'limcube-trefoil-2': { pieces: 52, tiles: 72, grips: 14, together: 0.2 },
  'limcube-trefoil-3': { pieces: 52, tiles: 72, grips: 14, together: 0.2 },
  'mefferts-vulcano': { pieces: 36, tiles: 96, grips: 16, together: 0.15 },
  'qiyi-duomo-cube': { pieces: 14, tiles: 28, grips: 4, together: 0.2 },
  'diansheng-carnation-tetrahedron': { pieces: 20, tiles: 40, grips: 8, together: 0.15 },
  'shengshou-q-platypus-3': { pieces: 56, tiles: 80, grips: 8, together: 0.2 },
  'heshu-gear-pyraminx': { pieces: 20, tiles: 24, grips: 4, together: 0.2 },
  'moyu-pyraminx-duo': { pieces: 8, tiles: 16, grips: 4, together: 0.2 },
  'moyu-corner-twist-pyraminx': { pieces: 4, tiles: 12, grips: 4, together: 0.35 },
  'moyu-bead-pyraminx': { pieces: 8, tiles: 16, grips: 4, together: 0.2 },
  'moyu-boomerang-pyraminx': { pieces: 6, tiles: 12, grips: 4, together: 0.25 },
  'moyu-windmill-pyraminx': { pieces: 10, tiles: 16, grips: 4, together: 0.2 },
  'moyu-triangle-pyraminx': { pieces: 14, tiles: 28, grips: 4, together: 0.2 },
  'moyu-maple-leaf-pyraminx': { pieces: 10, tiles: 24, grips: 4, together: 0.2 },
  'yj-petal-pyraminx': { pieces: 34, tiles: 48, grips: 8, together: 0.15 },
  'calvins-crazy-pyraminx': { pieces: 34, tiles: 48, grips: 8, together: 0.15 },
  'calvins-time-wheel-pyraminx': { pieces: 34, tiles: 48, grips: 8, together: 0.15 },
  'qiyi-coin-pyraminx': { pieces: 20, tiles: 28, grips: 8, together: 0.25 },
  'qiyi-clover-pyraminx': { pieces: 22, tiles: 28, grips: 6, together: 0.15 },
  'mefferts-professor-pyraminx': { pieces: 54, tiles: 100, grips: 20, together: 0.2 },
  'yuxin-5x5-pyraminx': { pieces: 54, tiles: 100, grips: 20, together: 0.2 },
  'shengshou-6x6-pyraminx': { pieces: 86, tiles: 144, grips: 24, together: 0.2 },
  'timur-royal-pyraminx': { pieces: 86, tiles: 144, grips: 24, together: 0.2 },
  'qj-jing-pyraminx': { pieces: 14, tiles: 28, grips: 4, together: 0.2 },
  'mefferts-flat-jing-pyraminx': { pieces: 14, tiles: 28, grips: 4, together: 0.2 },
  'shengshou-void-pyraminx': { pieces: 10, tiles: 24, grips: 4, together: 0.2 },
  'qiyi-tori-pyraminx': { pieces: 10, tiles: 16, grips: 4, together: 0.25 },
  'kanyon-fot-face-obstructed-tetrahedron': { pieces: 24, tiles: 38, grips: 4, together: 0.25 },
  'mefferts-tetraminx-mod': { pieces: 10, tiles: 28, grips: 4, together: 0.2 },
  'qiyi-dna-pyraminx': { pieces: 10, tiles: 24, grips: 4, together: 0.2 },
  'qiyi-dimension-pyraminx': { pieces: 14, tiles: 36, grips: 8, together: 0.25 },
  'qiyi-volcano-pyraminx': { pieces: 14, tiles: 36, grips: 8, together: 0.25 },
  'zepuzzles-tricky-pyraminx': { pieces: 22, tiles: 36, grips: 6, together: 0.15 },
  'lefun-gemini-pyraminx': { pieces: 9, tiles: 24, grips: 4, together: 0.5 },
  'lee-3-axis-mutabilis-pyraminx': { pieces: 6, tiles: 16, grips: 6, together: 0.45 },
  'lanlan-star-pyraminx': { pieces: 35, tiles: 64, grips: 12, together: 0.5 },
  'mf8-oskar-more-madness-pyraminx': { pieces: 26, tiles: 48, grips: 6, together: 0.25 },
};

/** Turns that change nothing one can see: discs of one colour, and Volcano's top, whose three sides are alike. */
const LOOKS_SOLVED: Partial<Record<TetraId, (grip: string) => boolean>> = {
  'yj-petal-pyraminx': (g) => g.endsWith('o'),
  'calvins-crazy-pyraminx': (g) => g.endsWith('o'),
  'qiyi-coin-pyraminx': (g) => g.endsWith('o'),
  'qiyi-volcano-pyraminx': (g) => g.toUpperCase() === 'U',
};

describe.each(TETRA_IDS)('%s', (id) => {
  const model = tetraModel(id);
  const facts = FACTS[id];

  it('has the pieces, coloured faces and turning parts of the real puzzle', () => {
    expect({ pieces: model.surface, tiles: model.tileCount, grips: model.grips.length }).toEqual({ pieces: facts.pieces, tiles: facts.tiles, grips: facts.grips });
    expect(TetraState.solved(model).isSolved()).toBe(true);
    // The cells of a flat-cut tetrahedron fill it exactly.
    if (model.faces.length && model.convex) {
      expect(model.pieces.reduce((s, p) => s + p.atom!.volume, 0)).toBeCloseTo(polyhedronFromPlanes(model.faces)!.volume, 8);
    }
  });

  it('undoes every turn that is free from solved', () => {
    let free = 0;
    for (const g of model.grips) {
      const s = TetraState.solved(model);
      if (!s.canTurn(g.index)) continue;
      free++;
      const t = g.jumbles ? s.stops(g.index, 1)[0].turn : s.stepTurn(g.index, 1);
      expect(s.apply(t).ok, g.id).toBe(true);
      expect(s.isSolved(), g.id).toBe(LOOKS_SOLVED[id]?.(g.id) ?? false);
      expect(s.apply(invertTurn(t)).ok, g.id).toBe(true);
      expect(s.orients.every((o) => o === 0), g.id).toBe(true);
    }
    expect(free).toBeGreaterThanOrEqual(id === 'lee-pyraminx-2' ? 1 : id.startsWith('kanyon') ? 3 : 4);
  });

  it('reads its own notation and its example', () => {
    for (const g of model.grips) expect(notate(model, g.id)?.grip, g.id).toBe(g.index);
    expect(resolveAlgorithm(TetraState.solved(model), model.spec.example).error).toBeNull();
    expect(resolveAlgorithm(TetraState.solved(model), 'U XYZ').error).toBeTruthy();
  });

  it('scrambles with real, listed moves: repeatable, replayable and undoable', () => {
    for (const seed of [1, 2]) {
      const a = generateScramble(model, seed);
      expect(generateScramble(model, seed).turns).toEqual(a.turns);
      const r = resolveAlgorithm(TetraState.solved(model), a.turns.map((t) => t.label).join(' '));
      expect(r.error).toBeNull();
      const s = TetraState.solved(model);
      for (const t of r.turns) expect(s.apply(t).ok).toBe(true);
      expect([...s.orients]).toEqual([...a.state.orients]);
      for (const t of [...a.turns].reverse()) expect(s.apply(invertTurn(t)).ok).toBe(true);
      expect(s.orients.every((o) => o === 0)).toBe(true);
    }
  });

  it('scrambles leave few neighbours together', () => {
    const runs = Array.from({ length: 6 }, (_, i) => measure(generateScramble(model, 100 + i, defaultScramble(model)).state).together);
    expect(runs.reduce((a, b) => a + b, 0) / runs.length).toBeLessThan(facts.together);
  });
});

describe('tetrahedra', () => {
  it('Face Obstructed Tetrahedron: the front face is stuck when it is solved, by its two grown edges', () => {
    const s = TetraState.solved(tetraModel('kanyon-fot-face-obstructed-tetrahedron'));
    const free = Object.fromEntries(s.model.grips.map((g) => [g.id, s.check(g.index)]));
    expect(['D', 'R', 'L', 'F'].filter((f) => free[f].ok)).toEqual(['D', 'R', 'L']);
    expect(free.F.blockers).toHaveLength(2);
  });

  it('Lee Pyraminx II: a Skewb solved with one half turned by 90 degrees against its cuts', () => {
    const model = tetraModel('lee-pyraminx-2');
    const s = TetraState.solved(model);
    const u = model.gripById.get('U')!.index;
    // Only that cut is free; at the first stop, where the cuts line up, all four are.
    expect(s.freeGrips()).toEqual([u]);
    s.apply(s.stops(u, 1)[0].turn);
    expect(s.freeGrips()).toHaveLength(4);
  });

  it('Carnation: a face layer is free only after its three corners have turned by 60 degrees', () => {
    const model = tetraModel('diansheng-carnation-tetrahedron');
    const s = TetraState.solved(model);
    expect(s.freeGrips()).toHaveLength(4);
    for (const c of ['L', 'R', 'B']) s.apply(s.stepTurn(model.gripById.get(c)!.index, 1));
    expect(s.freeGrips().map((g) => model.grips[g]).filter((g) => dot(g.normal, [0, -1, 0]) > 0.999)).toHaveLength(1);
  });

  it('DuoMo, Platypus and the Vulcano keep their shape, the Gear Pyraminx does not', () => {
    for (const id of TETRA_IDS) {
      const s = TetraState.solved(tetraModel(id));
      const g = s.freeGrips()[0];
      s.apply(s.stepTurn(g, 1));
      if (['qiyi-duomo-cube', 'shengshou-q-platypus-3', 'mefferts-vulcano'].includes(id)) expect(s.isShape(), id).toBe(true);
      if (id === 'heshu-gear-pyraminx') expect(s.isShape()).toBe(false);
    }
  });
});

describe('gears of the Gear Pyraminx', () => {
  const model = tetraModel('heshu-gear-pyraminx');
  const U: Vec3 = [0, 1, 0];
  const turned = (n: number) => {
    const s = TetraState.solved(model);
    for (let i = 0; i < n; i++) s.apply(s.stepTurn(model.gripById.get('U')!.index, 1));
    return s;
  };
  const corner = model.pieces.find((p) => p.gear?.spin === 0 && dot(normalize(p.gear.axis), U) > 0.999)!;
  const edges = model.pieces.filter((p) => p.gear?.spin && dot(normalize(p.gear.axis), U) > 0.1);

  it('moves a corner by 8 of its 9 teeth while an edge rolls by 5 of 6', () => {
    const s = turned(1);
    // 320 degrees clockwise is 40 the other way.
    const at = mat3Vec(s.matrix(corner.id), [1, 0, 0]);
    expect(at[0]).toBeCloseTo(Math.cos((40 * Math.PI) / 180), 9);
    expect(at[2]).toBeCloseTo(-Math.sin((40 * Math.PI) / 180), 9);
    expect(edges).toHaveLength(3);
    for (const e of edges) {
      // Its axis goes to the next edge.
      const axis = mat3Vec(s.matrix(e.id), e.gear!.axis);
      expect(axis[1]).toBeCloseTo(e.gear!.axis[1], 9);
      expect(Math.max(...edges.filter((o) => o !== e).map((o) => dot(o.gear!.axis, axis)))).toBeCloseTo(1, 9);
    }
  });

  it('is a tetrahedron again after three turns, with the corner twisted and the edges flipped, and solved after 18', () => {
    const s = turned(3);
    expect(s.isShape()).toBe(true);
    expect(s.isSolved()).toBe(false);
    for (const e of edges) expect(mat3Vec(s.matrix(e.id), e.gear!.axis)[1]).toBeCloseTo(e.gear!.axis[1], 9);
    expect(turned(6).isSolved()).toBe(false);
    expect(turned(9).isSolved()).toBe(false);
    expect(turned(18).isSolved()).toBe(true);
    // Every corner turns freely, whatever the gears around it look like.
    expect(generateScramble(model, 3).state.freeGrips()).toHaveLength(4);
  });
});
