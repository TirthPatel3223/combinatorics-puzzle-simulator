import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { type Scoop, dip, gap, normalAt } from '../../src/gridmods/surface';
import { BURR4, BURR5, SIZES, TWISTED, bricks } from '../../src/gridmods/twisted';
import { type Vec3, add, cross, dot, length, scale, sub } from '../../src/puzzle/vec';
import { checkBodies } from './bodies';

checkBodies(Object.keys(TWISTED) as GridModId[]);
const modelOf = (id: GridModId) => new Model(specOf(id));
const shapes = (sides: typeof BURR4) => {
  const n = new Map<string, number>();
  for (const { lo, hi } of bricks(sides)) {
    const key = lo.map((x, k) => hi[k] - x).sort().join('');
    n.set(key, (n.get(key) ?? 0) + 1);
  }
  return Object.fromEntries([...n].sort());
};

describe('the bricks of the Burr Mirrors', () => {
  it('fill the outside once, each a bar one cell thick', () => {
    expect(shapes(BURR4)).toEqual({ '112': 28 });
    const five = shapes(BURR5);
    expect(Object.keys(five)).toEqual(['111', '112', '113']);
    expect(five['111'] + 2 * five['112'] + 3 * five['113']).toBe(98);
  });
  it.each(['manqube-4x4-burr-mirror', 'manqube-5x5-burr-mirror'] as const)('%s: turned layers open others', (id) => {
    const model = modelOf(id);
    const start = State.solved(model).free();
    const seen = new Set(start);
    for (let seed = 1; seed <= 4; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        s.apply(t);
        s.free().forEach((g) => seen.add(g));
      }
    }
    expect(seen.size).toBeGreaterThan(start.size);
  });
});

/** Each layer that ever turns does so in the scrambles, and every piece that can be reached leaves its place. */
describe.each(['manqube-4x4-burr-mirror', 'manqube-5x5-burr-mirror', 'lee-super-mirror-4x4', 'xu-ai-bandaged-mirror-4x4'] as const)('scrambles of the %s', (id) => {
  it('move every piece against the rest and use every kind of layer', () => {
    const model = modelOf(id);
    const { grips } = model.spec;
    const moved = new Set<number>();
    const used = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const s = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      for (const t of turns) {
        expect(s.apply(t), formatTurn(model, t)).toBe(true);
        used.add(grips[t.grip].name);
      }
      const count = new Map<number, number>();
      model.pieces.forEach((_, i) => count.set(s.turnOf(i), (count.get(s.turnOf(i)) ?? 0) + 1));
      const still = [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      model.pieces.forEach((_, i) => s.turnOf(i) !== still && moved.add(i));
    }
    expect(moved.size).toBe(model.pieces.length);
    // The two sides of every cut are layers, so half of the names would do.
    expect(used.size).toBeGreaterThan(grips.length / 2);
  });
});

describe('Lee Super Mirror', () => {
  const model = modelOf('lee-super-mirror-4x4');
  const { thin, u, c } = SIZES.super;
  it('hides the middle layer of a 7×7: when solved one of the two middle cuts is shut on every axis', () => {
    const free = State.solved(model).free();
    for (const k of [0, 1, 2]) {
      const open = model.spec.cuts[k].map(Math.abs).sort();
      expect(open[0]).toBeCloseTo(thin / 2);
      expect(open[2]).toBeCloseTo(thin / 2 + u);
      const edges = new Set(model.spec.grips.flatMap((g, i) => (g.k === k && free.has(i) ? [g.lo, g.hi] : [])).filter(Number.isFinite));
      expect(edges.size).toBe(3);
    }
  });
  it('locks its inner layers once an outer one is turned by a quarter', () => {
    const s = State.solved(model);
    for (const t of parseTurns(model, 'R')) s.apply(t);
    const names = [...s.free()].map((g) => model.spec.grips[g].name);
    for (const n of ['R', 'L', 'U', 'D', 'F', 'B']) expect(names).toContain(n);
    expect(names.length).toBeLessThan(State.solved(model).free().size);
  });
  it('has layers of the sizes in the photos, all different', () => {
    const at = model.spec.cuts.map((l, k) => [-1, ...l.map((x) => x + c[k]), 1]);
    const wide = at.map((l) => l.slice(1).map((x, i) => x - l[i]));
    for (const w of wide) expect(new Set(w.map((x) => x.toFixed(2))).size).toBe(4);
  });
});

describe('Xu AI Bandaged Mirror', () => {
  it('has four corners of 2×2×2 that share no edge of the cube', () => {
    const model = modelOf('xu-ai-bandaged-mirror-4x4');
    const { cuts } = model.spec;
    const big = model.pieces.filter((p) => p.block.lo.every((x, k) => x === -Infinity || Math.abs(x - cuts[k][1]) < 1e-9) && p.block.hi.every((x, k) => x === Infinity || Math.abs(x - cuts[k][1]) < 1e-9));
    expect(big).toHaveLength(4);
    const signs = big.map((p) => p.block.hi.map((x) => (x === Infinity ? 1 : -1)));
    signs.forEach((a, i) => signs.slice(i + 1).forEach((b) => expect(a.filter((x, k) => x !== b[k])).toHaveLength(2)));
  });
});

describe('Penrose and Curvy Mirror', () => {
  it.each(['manqube-4x4-penrose-mirror', 'manqube-4x4-curvy-mirror'] as const)('%s never blocks', (id) => {
    const model = modelOf(id);
    const s = State.solved(model);
    expect(model.pieces).toHaveLength(56);
    for (const t of scramble(model, mulberry32(3))) {
      expect(s.apply(t)).toBe(true);
      expect(s.free().size).toBe(model.spec.grips.length);
    }
  });
  it('Penrose: every side runs into the next over a round edge, three in all', () => {
    const { faces } = specOf('manqube-4x4-penrose-mirror').bodies[0];
    expect(faces).toHaveLength(3);
    const { c, round } = SIZES.penrose;
    // On the top, half way to the round edge at the back, and on the arc itself.
    const top: Vec3 = [0 - c[0], 1 - c[1], 0 - c[2]];
    expect(gap(faces[0].s, top)).toBeCloseTo(0);
    const [r] = round;
    const m = 1 - r + r * Math.SQRT1_2;
    expect(gap(faces[0].s, [0 - c[0], m - c[1], -m - c[2]])).toBeCloseTo(0);
  });
  it('Curvy: the strips run from corner to corner, end in the arcs of both sides, and turn with the cube', () => {
    const { faces } = specOf('manqube-4x4-curvy-mirror').bodies[0];
    const strips = faces.flatMap((f) => (f.s.kind === 'scoop' ? [f.s] : []));
    expect(strips).toHaveLength(12);
    for (const s of strips) {
      expect(dot(cross(s.a, s.u), s.w)).toBeCloseTo(1);
      for (let t = -0.95; t < 0.96; t += 0.19) {
        const at = (du: number, dw: number): Vec3 => add(s.at, add(scale(s.a, t), add(scale(s.u, 1 - du), scale(s.w, 1 - dw))));
        // The two rims lie on the sides, and between them it is dented.
        expect(gap(s, at(0, dip(s.r, -t)[0]))).toBeCloseTo(0, 6);
        expect(gap(s, at(dip(s.r, t)[0], 0))).toBeCloseTo(0, 6);
        expect(gap(s, at(dip(s.r, t)[0] / 2, dip(s.r, -t)[0] / 2))).toBeGreaterThan(0);
        // The slope is that of the surface.
        const p = at(dip(s.r, t)[0] * 0.4, dip(s.r, -t)[0] * 0.8);
        const n = normalAt(s, p);
        const far = [0, 1, 2].map((k) => (gap(s, p.map((x, i) => (i === k ? x + 1e-5 : x)) as unknown as Vec3) - gap(s, p)) / 1e-5) as unknown as Vec3;
        expect(dot(n, scale(far, 1 / length(far)))).toBeGreaterThan(0.9);
      }
    }
    // The mirror image is another cube: at a corner the strip is thin on one side only.
    const [s] = strips as [Scoop];
    expect(dip(s.r, 0.9)[0]).toBeLessThan(0.01);
    expect(dip(s.r, -0.9)[0]).toBeGreaterThan(0.5);
    expect(length(sub(s.at, scale(SIZES.curvy.c, -1)))).toBeLessThan(1e-9);
  });
});
