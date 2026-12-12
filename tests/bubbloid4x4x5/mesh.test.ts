import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { type Mat3, type Vec3, add, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';
import { CORNERS, type Move, moveAngle } from '../../src/bubbloid4x4x5/geometry';
import { PIECES, PIECE_COUNT, PIECE_KINDS, type PieceKind, SHAPES, pieceAt } from '../../src/bubbloid4x4x5/pieces';
import { type ShapeGeometry, buildShapeGeometry, defaultCsgOptions, shapeSolid } from '../../src/bubbloid4x4x5/render/csg';
import { BubbloidState } from '../../src/bubbloid4x4x5/state';
import { scrambleMoves } from '../../src/bubbloid4x4x5/scramble';
import { mulberry32 } from '../../src/puzzle/moves';

let wasm: ManifoldToplevel;
let geo: Record<PieceKind, ShapeGeometry>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  geo = Object.fromEntries(PIECE_KINDS.map((k) => [k, buildShapeGeometry(wasm, SHAPES[k])])) as Record<PieceKind, ShapeGeometry>;
}, 120_000);

describe('bubbloid meshes', () => {
  it('gives every shape one sticker per face, each in one part', () => {
    for (const kind of PIECE_KINDS) {
      const { stickers } = geo[kind];
      expect(stickers.map((s) => s.face)).toEqual([...SHAPES[kind].faces]);
      expect(stickers.map((s) => s.contours)).toEqual(SHAPES[kind].faces.map(() => 1));
    }
  });

  it('fills the box with its 53 exact pieces', () => {
    const count = (k: PieceKind) => PIECES.filter((p) => p.kind === k).length;
    const total = PIECE_KINDS.reduce((v, k) => v + count(k) * geo[k].volume, 0);
    const [x, y, z] = [2 * 2.4142136, 2 * 2.9142136, 2 * 2.4142136];
    expect(total / (x * y * z)).toBeGreaterThan(0.995);
    expect(total / (x * y * z)).toBeLessThan(1.002);
  });

  it('fits every piece of a scrambled position exactly into the slot it sits in', () => {
    const state = BubbloidState.solved();
    scrambleMoves(mulberry32(11), 40).forEach((m) => state.apply(m));
    scoped((keep) => {
      const exact = Object.fromEntries(
        PIECE_KINDS.map((k) => [k, shapeSolid(wasm, SHAPES[k], 0, 0, 96, keep).solid]),
      ) as Record<PieceKind, Manifold>;
      const place = (i: number, pose: { m: Mat3; t: Vec3 }) => {
        const p = PIECES[i];
        const m: Mat3 = mat3Mul(pose.m, p.rot);
        const t = add(mat3Vec(pose.m, p.offset), pose.t);
        const c = [mat3Vec(m, [1, 0, 0]), mat3Vec(m, [0, 1, 0]), mat3Vec(m, [0, 0, 1])];
        return keep(exact[p.kind].transform([...c[0], 0, ...c[1], 0, ...c[2], 0, ...t, 1] as never));
      };
      let moved = 0;
      for (let i = 0; i < PIECE_COUNT; i++) {
        const slot = pieceAt(state.point(i));
        expect(slot).toBeGreaterThanOrEqual(0);
        if (slot !== i) moved++;
        const here = place(i, state.pose(i));
        const home = place(slot, { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] });
        const shared = keep(here.intersect(home)).volume();
        expect(shared / home.volume()).toBeGreaterThan(0.999);
        expect(here.volume() / home.volume()).toBeGreaterThan(0.999);
        expect(here.volume() / home.volume()).toBeLessThan(1.001);
      }
      expect(moved).toBeGreaterThan(20);
    });
  }, 120_000);

  /** Total volume shared between turning and standing pieces, `part` of the way through a turn. */
  function clash(state: BubbloidState, move: Move, part: number, leaveBehind = 0): number {
    const opts = defaultCsgOptions();
    return scoped((keep) => {
      const solids = Object.fromEntries(
        PIECE_KINDS.map((k) => [k, shapeSolid(wasm, SHAPES[k], opts.gap / 2, opts.boxRound, 96, keep).solid]),
      ) as Record<PieceKind, Manifold>;
      const moving = new Set(state.members(move.corner).slice(leaveBehind));
      const angle = moveAngle(move) * part;
      const corner = CORNERS[move.corner];
      const spin = (v: Vec3): Vec3 => {
        const n = Math.hypot(...corner.sign);
        const [x, y, z] = [corner.sign[0] / n, corner.sign[1] / n, corner.sign[2] / n];
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const d = (x * v[0] + y * v[1] + z * v[2]) * (1 - c);
        return [c * v[0] + s * (y * v[2] - z * v[1]) + d * x, c * v[1] + s * (z * v[0] - x * v[2]) + d * y, c * v[2] + s * (x * v[1] - y * v[0]) + d * z];
      };
      const placed = Array.from({ length: PIECE_COUNT }, (_, i) => {
        const p = PIECES[i];
        const pose = state.pose(i);
        const m: Mat3 = mat3Mul(pose.m, p.rot);
        const t = add(mat3Vec(pose.m, p.offset), pose.t);
        let cols: Vec3[] = [mat3Vec(m, [1, 0, 0]), mat3Vec(m, [0, 1, 0]), mat3Vec(m, [0, 0, 1])];
        let at = t;
        if (moving.has(i)) {
          cols = cols.map(spin);
          at = add(spin(sub(t, corner.origin)), corner.origin);
        }
        return keep(solids[p.kind].transform([...cols[0], 0, ...cols[1], 0, ...cols[2], 0, ...at, 1] as never));
      });
      let shared = 0;
      for (let i = 0; i < PIECE_COUNT; i++) {
        if (!moving.has(i)) continue;
        for (let j = 0; j < PIECE_COUNT; j++) {
          if (moving.has(j)) continue;
          shared += keep(placed[i].intersect(placed[j])).volume();
        }
      }
      return shared;
    });
  }

  it('lets a corner turn without any piece passing through another', () => {
    const state = BubbloidState.solved();
    for (const move of [{ corner: 0, dir: 1 }, { corner: 6, dir: -1 }] as const) {
      for (const part of [0.1, 0.5, 0.77]) expect(clash(state, move, part)).toBeLessThan(1e-4);
    }
    // The check does see a collision: hold one of the ten pieces back and the others run into it.
    expect(clash(state, { corner: 0, dir: 1 }, 0.5, 1)).toBeGreaterThan(0.1);
    // And from a scrambled position.
    for (let c = 0; c < 8; c++) state.apply({ corner: (c * 3) % 8, dir: c % 2 ? 1 : -1 });
    expect(clash(state, { corner: 2, dir: 1 }, 0.4)).toBeLessThan(1e-4);
  }, 120_000);
});
