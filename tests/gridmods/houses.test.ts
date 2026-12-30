import { describe, expect, it } from 'vitest';
import { HOUSES } from '../../src/gridmods/houses';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { GAP, buildFlat, sticker, stickerAtCrossings } from '../../src/gridmods/render/rounded';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { type Vec3, cross, dot, length, normalize, sub } from '../../src/puzzle/vec';

const IDS = Object.keys(HOUSES) as GridModId[];
const modelOf = (id: GridModId) => new Model(specOf(id));

/** How many stickers of each colour the mesh shows in the solved puzzle, counted by their flat tops. */
function stickers(model: Model): number[] {
  const count = model.spec.colors.map(() => 0);
  for (const piece of model.pieces) {
    const { faces } = model.spec.bodies[piece.block.body];
    const b = buildFlat(model.spec, piece);
    const tops = new Set<string>();
    for (let i = b.stickersFrom; i < b.indices.length; i++) {
      const v = b.indices[i];
      if (b.paint[v] >= 0) tops.add(`${b.paint[v]} ${[0, 1, 2].map((k) => Math.round(200 * b.normals[3 * v + k]) + 0)}`);
    }
    // The rims of raised tiles look sideways; only what looks out of a face of the body counts.
    for (const t of tops) {
      const [color, n] = t.split(' ');
      if (faces.some((f) => f.s.kind === 'plane' && f.color === Number(color) && f.s.n.map((x) => Math.round(200 * x) + 0).join() === n)) count[Number(color)]++;
    }
  }
  return count;
}

const order = (model: Model, alg: string) => {
  const s = State.solved(model);
  const start = s.key();
  for (let n = 1; n <= 500; n++) {
    for (const t of parseTurns(model, alg)) expect(s.apply(t)).toBe(true);
    if (s.key() === start) return n;
  }
  return Infinity;
};

describe.each(IDS)('%s', (id) => {
  const model = modelOf(id);
  const { spec } = model;

  it('is a plain 3×3: nine layers of nine pieces, and none of them ever blocked', () => {
    expect(model.pieces).toHaveLength(26);
    expect(spec.grips).toHaveLength(9);
    expect(spec.recipe).toBeUndefined();
    for (let seed = 1; seed <= 20; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        expect(s.free().size).toBe(9);
        s.apply(t);
      }
      for (let g = 0; g < 9; g++) expect(s.members(g)).toHaveLength([8, 9][+(Math.min(Math.abs(spec.grips[g].lo), Math.abs(spec.grips[g].hi)) > 0.4 || !Number.isFinite(spec.grips[g].lo + spec.grips[g].hi))]);
    }
  });

  it("has a 3×3's turn orders, with the turns of the centres counted", () => {
    // 105 on a cube with plain centres; the two centres turn a quarter each time round.
    expect(order(model, 'R U')).toBe(420);
    expect(order(model, "R U R' U'")).toBe(6);
  });

  it('counts the stickers it draws', () => {
    expect(model.stickerCount).toBe(model.pieces.reduce((n, p) => n + p.faces.length - buildFlat(spec, p).faults, 0));
    expect(model.stickerCount).toBe(stickers(model).reduce((a, b) => a + b, 0));
  });

  it('shows plastic round every sticker, about as wide on a sharp edge as elsewhere', () => {
    const { border, round } = spec.look;
    for (const piece of model.pieces) {
      const b = buildFlat(spec, piece);
      const at = (v: number): Vec3 => [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]];
      const used = (from: number, to: number) => [...new Set(b.indices.slice(from, to))];
      const plastic = used(0, b.stickersFrom).map(at);
      for (const f of piece.solid) {
        const own = used(b.stickersFrom, b.indices.length).filter((v) => Math.abs(dot(f.n, at(v)) - f.d - (spec.look.lift ?? 0.004)) < 1e-5).map(at);
        if (!own.length) continue;
        // Seen from the front, on each side of the face: how far the plastic reaches beyond the sticker.
        f.pts.forEach((a, i) => {
          const side = sub(f.pts[(i + 1) % f.pts.length], a);
          if (length(side) < 0.1) return;
          const out = normalize(cross(side, f.n));
          const reach = (list: Vec3[]) => list.reduce((m, p) => Math.max(m, dot(out, p)), -Infinity);
          expect(reach(plastic) - reach(own)).toBeGreaterThan(0.45 * border - 0.004);
          const next = piece.solid.find((g) => g !== f && [a, f.pts[(i + 1) % f.pts.length]].every((p) => Math.abs(dot(g.n, p) - g.d) < 1e-6));
          // A blunt edge loses less to the rounding than one at a right angle: at most all that such a one loses is given back.
          if (next && dot(next.n, f.n) > 0.3) expect(reach(own)).toBeLessThan(dot(out, a) - border + GAP + round * (1 - Math.SQRT1_2) + 1e-6);
          // On a sharp edge the rounding takes more of the face: the sticker lies on the flat part that is left.
          if (next && dot(next.n, f.n) < -0.3) {
            const angle = Math.PI - Math.acos(dot(next.n, f.n));
            expect(reach(own)).toBeLessThan(dot(out, a) - round / Math.tan(angle / 2));
          }
        });
      }
    }
  });
});

it('the FangCun houses have the stickers of the photos', () => {
  //                          right left roof bottom front back
  const plain = stickers(modelOf('fangcun-house-cube-i'));
  expect(plain).toEqual([9, 9, 12, 9, 6, 6]);
  // A chimney has two red slopes and a front in the colour of its side, where the roof piece had one slope.
  expect(stickers(modelOf('fangcun-house-cube-ii'))).toEqual([9, 9, 13, 9, 7, 6]);
  expect(stickers(modelOf('fangcun-house-cube-iii'))).toEqual([9, 9, 14, 9, 7, 7]);
  const [i, ii, iii] = (['fangcun-house-cube-i', 'fangcun-house-cube-ii', 'fangcun-house-cube-iii'] as const).map((id) => modelOf(id).spec);
  expect([i.colors[4], i.colors[5]]).toEqual([iii.colors[4], iii.colors[5]]);
  expect([ii.colors[4], ii.colors[5]]).toEqual([i.colors[5], i.colors[4]]);
});

it("Calvin's houses show nine white stickers in front, and one centre of the lower cube in the roof", () => {
  for (const [id, chimney] of [['calvins-inverted-house-cube', [0, 1]], ['calvins-monster-house-cube', [1, 0]]] as const) {
    const model = modelOf(id);
    expect(stickers(model)[4]).toBe(9);
    const { bodies } = model.spec;
    expect(bodies).toHaveLength(2);
    // Which cells of the middle slice come from the lower cube.
    const slice = model.pieces.filter((p) => Math.abs(p.block.lo[2]) < 0.5 && Math.abs(p.block.hi[2]) < 0.5);
    const place = (v: number, w: number) => (Number.isFinite(v) ? (Number.isFinite(w) ? 0 : 1) : -1);
    const under = slice.filter((p) => p.block.body === 0).map((p) => [0, 1].map((k) => place(p.block.lo[k], p.block.hi[k])).join());
    expect(under).toContain(chimney.join());
    expect(under).not.toContain([chimney[1], chimney[0]].join());
    expect(under).not.toContain('1,1');
  }
});

it('the prism has seven tiles on every side and seven on each end', () => {
  const n = stickers(modelOf('fanxin-hexagonal-prism'));
  expect(n.slice(0, 6)).toEqual([7, 7, 7, 7, 7, 7]);
  expect(n.slice(6)).toEqual([7, 7]);
});

it('the double pyramid has six colours, the same number of stickers each, above and below', () => {
  const n = stickers(modelOf('diansheng-3x3-hexagonal-dipyramid'));
  expect(new Set(n).size).toBe(1);
  const { bodies } = specOf('diansheng-3x3-hexagonal-dipyramid');
  const up = bodies[0].faces.map((f) => (f.s.kind === 'plane' ? Math.sign(f.s.n[0] + f.s.n[1] + f.s.n[2]) : 0));
  expect(up.filter((s) => s > 0)).toHaveLength(6);
  for (let c = 0; c < 6; c++) expect(up[2 * c] + up[2 * c + 1]).toBe(0);
});

it('the 4-corner one has seven stickers on every coloured side and seven grey ones round every blunt corner', () => {
  const n = stickers(modelOf('diansheng-3x3-4-corner-hexagonal-dipyramid'));
  expect(n.slice(0, 6)).toEqual([7, 7, 7, 7, 7, 7]);
  // Round each blunt corner: its own triangle, and two on each of the three slants.
  expect(n[6]).toBe(4 * (1 + 3 * 2));
});

it('a sticker is rounder where two cuts cross, and keeps its border everywhere', () => {
  const square: Vec3[] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
  const walls = [{ n: [1, 0, 0] as Vec3, d: 1 }, { n: [0, 1, 0] as Vec3, d: 1 }];
  const out = stickerAtCrossings(square, [0, 0, 1], 0.1, 0.02, 0.2, walls);
  const near = (x: number, y: number) => Math.min(...out.map((p) => Math.hypot(p[0] - x, p[1] - y)));
  expect(near(0.9, 0.9)).toBeCloseTo(0.2 * (Math.SQRT2 - 1), 3);
  expect(near(0.1, 0.1)).toBeCloseTo(0.02 * (Math.SQRT2 - 1), 3);
  for (const k of [0, 1]) {
    expect(Math.min(...out.map((p) => p[k]))).toBeCloseTo(0.1, 9);
    expect(Math.max(...out.map((p) => p[k]))).toBeCloseTo(0.9, 9);
  }
  // With one radius it is the sticker the other puzzles have.
  const same = stickerAtCrossings(square, [0, 0, 1], 0.1, 0.05, 0.05, walls);
  const plain = sticker(square, [0, 0, 1], 0.1, 0.05);
  for (const p of plain) expect(Math.min(...same.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))).toBeLessThan(0.001);
});
