import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { outsideBy } from '../../src/assorted/body';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { coil, coilRadius, gap, normalAt, reach } from '../../src/assorted/surface';
import { rotationByAngle } from '../../src/curvy/orient';
import { type Mat3, type Vec3, add, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const BIRDS = 'calvins-bao-niao-chao-feng-fisher-cube';
const CAGE = 'lefun-deformed-3x3-centrosphere';
const SHELL = 'fanxin-nautilus-cube';

const after = (id: AssortedId, text: string) => {
  const st = State.solved(modelOf(id));
  for (const m of parseSequence(modelOf(id), text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
  return st;
};

/** How deep any point of a turning piece gets into a resting one, or the other way round, while a layer is part of the way round. */
async function overlap(id: AssortedId, moves: string, grip: string, degrees: readonly number[]) {
  const wasm = await Module();
  wasm.setup();
  const model = modelOf(id);
  const { spec } = model;
  const st = after(id, moves);
  const clouds = buildPieces(wasm, model, model.pieces, false).map((b) => {
    const out: Vec3[] = [];
    const n = b.stickersFrom ? b.indices.slice(0, b.stickersFrom).reduce((m, i) => Math.max(m, i + 1), 0) : 0;
    const step = Math.max(1, Math.floor(n / 500));
    for (let i = 0; i < n; i += step) out.push([b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]]);
    return out;
  });
  /** How far inside a piece, where it was when solved, a point lies. */
  const depth = (i: number, p: Vec3) => {
    let d = -outsideBy(spec, p).d;
    for (let k = 0; k < spec.cuts.length && d > 0; k++) if (model.pieces[i].sides[k]) d = Math.min(d, model.pieces[i].sides[k] * gap(spec.cuts[k].s, p));
    for (const h of spec.holes ?? []) if (d > 0) d = Math.min(d, gap(h, p));
    return d;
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

describe('Bai-Niao-Chao-Feng Fisher Cube', () => {
  it('has the pieces of a Fisher cube: five faces on the top, a leaf down the middle of every side', () => {
    const model = modelOf(BIRDS);
    const n = [0, 1, 2, 3].map((k) => model.pieces.filter((p) => p.faces.length === k).length);
    expect(n[1] + n[2] + n[3]).toBe(26);
    for (const side of [2, 3, 4, 5]) expect(model.pieces.filter((p) => p.faces.includes(side)).length).toBe(9);
    // The leaves end just under the top: their pieces show nothing there.
    for (const side of [0, 1]) expect(model.pieces.filter((p) => p.faces.includes(side)).length).toBe(5);
  });
  it('keeps its shape when the top turns, not when a side does', () => {
    expect(after(BIRDS, 'U').inShape()).toBe(true);
    expect(after(BIRDS, 'U').isSolved()).toBe(false);
    expect(after(BIRDS, 'R').inShape()).toBe(false);
  });
  it('turns without its curved layers touching', async () => {
    for (const [moves, grip] of [['', 'R'], ["R U' F", 'U'], ['', 'M'], ["F R2 U", 'E']] as const) expect(await overlap(BIRDS, moves, grip, [20, 45, 70]), `${moves} ${grip}`).toBeLessThan(TOUCH);
  }, 60000);
});

describe('Lefun Centrosphere', () => {
  it('is a 3x3 whose six middles show only on the ball', () => {
    const model = modelOf(CAGE);
    expect([1, 2, 3].map((k) => model.pieces.filter((p) => p.faces.length === k).length)).toEqual([6, 12, 8]);
    for (const p of model.pieces) for (const s of p.spots) if (p.faces.length < 3) expect(length(s.p)).toBeLessThan(1.15);
  });
  it('comes back after what brings a 3x3 back', () => {
    expect(after(CAGE, "(R U R' U') x 6").isSolved()).toBe(true);
    expect(after(CAGE, "(R U R' U') x 3").isSolved()).toBe(false);
    // The pattern of the shop's photos: every edge upside down in a frame that stays.
    expect(after(CAGE, 'M2 E2 S2').inShape()).toBe(true);
  });
  it('turns without the edges touching the frame', async () => {
    for (const [moves, grip] of [['', 'R'], ["R U' F", 'U'], ['', 'M'], ["F R2 U", 'E']] as const) expect(await overlap(CAGE, moves, grip, [20, 45, 70]), `${moves} ${grip}`).toBeLessThan(TOUCH);
  }, 60000);
});

describe('Nautilus Cube', () => {
  const model = modelOf(SHELL);
  const S = model.gripNamed('S');
  /** Tens of degrees a layer can stand from here for the slice to turn, the other two layers open. */
  const open = (from: State, name: string) => {
    const g = model.gripNamed(name);
    return Array.from({ length: 36 }, (_, k) => k).filter((k) => { const st = from.clone(); if (k) st.apply(st.step(g, k), false); return st.canTurn(S); });
  };

  it('has a shell that gets twice as wide in one turn', () => {
    const s = coil(270, 1.02);
    expect([coilRadius(0), coilRadius(180), coilRadius(360)].map((x) => +x.toFixed(4))).toEqual([0.5, 0.7071, 1]);
    const rng = seededRng(4);
    for (let i = 0; i < 300; i++) {
      const d = normalize([rng() - 0.5, (rng() - 0.5) * 1.5, rng() - 0.5]);
      const p = scale(d, reach(s, [0, 0, 0], d));
      expect(Math.abs(gap(s, p))).toBeLessThan(1e-9);
      if (Math.hypot(p[0], p[2]) < 0.08) continue;
      // The normal is the way the distance grows, away from the wall at the mouth.
      const n = normalAt(s, p);
      const e = 1e-5;
      const slope = ([0, 1, 2] as const).map((k) => { const v: Vec3 = [0, 0, 0].map((_, j) => (j === k ? e : 0)) as unknown as Vec3; return (gap(s, add(p, v)) - gap(s, add(p, scale(v, -1)))) / (2 * e); });
      if (slope.some((x) => Math.abs(x) > 2)) continue;
      expect(dot(n, slope as unknown as Vec3)).toBeCloseTo(1, 2);
    }
  });

  it('has seven widths of wedges in each of its three layers', () => {
    const wide = (y: (c: number) => boolean) => model.pieces.filter((p) => p.spots[0].color < 7 && y(p.center[1])).map((p) => p.spots[0].color).sort();
    for (const y of [(c: number) => c > 0.05, (c: number) => Math.abs(c) < 0.05, (c: number) => c < -0.05]) expect(wide(y)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('lets half of it turn over only where three edges run straight across', () => {
    const solved = State.solved(model);
    // Edges at 0 20 50 90 140 200 270 from the mouth: 20 and 200, 90 and 270 lie opposite.
    for (const name of ['U', 'E', 'D']) expect(open(solved, name), name).toEqual([0, 18, ...(name === 'U' ? [7, 25] : [11, 29])].sort((a, b) => a - b));
    expect(solved.canTurn(S)).toBe(true);
    expect(after(SHELL, 'U').canTurn(S)).toBe(false);
    expect(after(SHELL, 'S').inShape()).toBe(false);
    expect(after(SHELL, 'S S').isSolved()).toBe(true);
    // The three layers together go round without a change.
    expect(after(SHELL, "U3 E3' D3'").inShape()).toBe(true);
  });

  it('moves the hub with the slice alone', () => {
    const hub = model.pieces.flatMap((p, i) => (p.spots[0].color === 7 ? [i] : []));
    expect(hub).toHaveLength(2);
    for (const name of ['U', 'E', 'D']) expect(State.solved(model).members(model.gripNamed(name))).toHaveLength(7);
    expect(hub.filter((i) => after(SHELL, 'U4 D2 E').orientation(i) !== 0)).toHaveLength(0);
    expect(hub.filter((i) => after(SHELL, 'S').orientation(i) !== 0)).toHaveLength(1);
  });

  it('turns without its parts touching', async () => {
    for (const [moves, grip] of [['', 'U'], ['', 'S'], ['S U18 S', 'D'], ['S U18', 'S']] as const) expect(await overlap(SHELL, moves, grip, [25, 70, 130]), `${moves} ${grip}`).toBeLessThan(TOUCH);
  }, 60000);

  it('is scrambled by slices with turns between, and wedges change their layers', () => {
    let changed = 0;
    let shapes = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const st = State.solved(model);
      const { turns } = scramble(model, seededRng(seed));
      expect(turns.filter((t) => t.grip === S)).toHaveLength(model.spec.scramble);
      turns.forEach((t, i) => { if (i) expect(t.grip === turns[i - 1].grip).toBe(false); expect(formatMove(model, nameTurn(st, t))).toBe(t.name); expect(st.apply(t)).toBe(true); });
      const level = (y: number) => Math.round(Math.max(-1, Math.min(1, y / 0.1)));
      changed += model.pieces.filter((p, i) => p.spots[0].color < 7 && level(mat3Vec(st.matrix(i), p.center)[1]) !== level(p.center[1])).length / 21;
      shapes += st.inShape() ? 0 : 1;
    }
    expect(shapes).toBe(10);
    // Of the wedges in the outer layers half end up in the other one.
    expect(changed / 10).toBeGreaterThan(0.2);
  });
});
