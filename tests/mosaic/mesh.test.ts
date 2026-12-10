import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { type Mat3, type Vec3, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { MM } from '../../src/mosaic/config';
import { CORNERS, FACE_NORMAL, type Move, moveAngle } from '../../src/mosaic/geometry';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, type PieceKind, SHAPES } from '../../src/mosaic/pieces';
import { type ShapeGeometry, buildShapeGeometry, defaultCsgOptions, shapeSolid } from '../../src/mosaic/render/csg';
import { scrambleMoves } from '../../src/mosaic/scramble';
import { MosaicState } from '../../src/mosaic/state';

let wasm: ManifoldToplevel;
let geo: Record<PieceKind, ShapeGeometry>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  geo = Object.fromEntries(PIECE_KINDS.map((k) => [k, buildShapeGeometry(wasm, SHAPES[k])])) as Record<PieceKind, ShapeGeometry>;
}, 300_000);

/** The outline edges of a flat triangle mesh: those used by exactly one triangle. */
function outline(indices: Uint32Array): [number, number][] {
  const seen = new Map<string, [number, number]>();
  for (let k = 0; k < indices.length; k += 3) {
    for (const [a, b] of [[indices[k], indices[k + 1]], [indices[k + 1], indices[k + 2]], [indices[k + 2], indices[k]]]) {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (seen.has(key)) seen.delete(key);
      else seen.set(key, [a, b]);
    }
  }
  return [...seen.values()];
}

describe('mosaic meshes', () => {
  it('gives every shape one sticker per coloured face, each in one part', () => {
    for (const kind of PIECE_KINDS) {
      const { stickers } = geo[kind];
      expect(stickers.map((s) => s.face)).toEqual([...SHAPES[kind].faces]);
      expect(stickers.map((s) => s.contours)).toEqual(SHAPES[kind].faces.map(() => 1));
    }
  });

  it('keeps the same black margin on every side of every sticker', () => {
    const opts = defaultCsgOptions();
    for (const kind of PIECE_KINDS) {
      for (const s of geo[kind].stickers) {
        const normal = FACE_NORMAL[s.face];
        const axis = normal.findIndex((v) => v !== 0);
        // Distance from a point of the face to each boundary of the piece there, less the margin it should keep.
        const slack = (p: Vec3): number[] => {
          const cuts = SHAPES[kind].balls.map((b) => {
            const d = Math.hypot(p[0] - b.centre[0], p[1] - b.centre[1], p[2] - b.centre[2]);
            return (b.inside ? b.radius - d : d - b.radius) - opts.cutMargin;
          });
          const rim = [0, 1, 2].filter((k) => k !== axis).flatMap((k) => [1 - p[k] - opts.edgeMargin, 1 + p[k] - opts.edgeMargin]);
          return [...cuts, ...rim];
        };
        let min = Infinity;
        let total = 0;
        let atMargin = 0;
        // the sticker's vertex, brought down onto the face
        const point = (a: number): Vec3 =>
          [0, 1, 2].map((k) => (k === axis ? normal[axis] : s.positions[3 * a + k])) as unknown as Vec3;
        for (const [a, b] of outline(s.indices)) {
          const [p, q] = [point(a), point(b)];
          min = Math.min(min, ...slack(p));
          const length = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
          const mid = Math.min(...slack([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]));
          total += length;
          if (Math.abs(mid) < 0.03 * MM) atMargin += length;
        }
        // Never closer than the margin, and running at exactly the margin along all but the rounded
        // corners, which pull away from it.
        expect(min).toBeGreaterThan(-0.03 * MM);
        expect(atMargin / total).toBeGreaterThan(0.7);
      }
    }
  });

  it('fills the cube with its 53 exact pieces', () => {
    const total = PIECE_KINDS.reduce((v, k) => v + COUNT[k] * geo[k].volume, 0);
    expect(total / 8).toBeGreaterThan(0.995);
    expect(total / 8).toBeLessThan(1.002);
  });

  /** Total volume shared between turning and standing pieces, `part` of the way through a turn. */
  function clash(state: MosaicState, move: Move, part: number, leaveBehind = 0): number {
    const opts = defaultCsgOptions();
    return scoped((keep) => {
      const solids = Object.fromEntries(
        PIECE_KINDS.map((k) => [k, shapeSolid(wasm, SHAPES[k], opts.gap / 2, opts.boxRound, 96, keep).solid]),
      ) as Record<PieceKind, Manifold>;
      const moving = new Set(state.members(move).slice(leaveBehind));
      const angle = moveAngle(move) * part;
      const axis = CORNERS[move.corner].vertex;
      const spin = (v: Vec3): Vec3 => {
        const n = Math.hypot(...axis);
        const [x, y, z] = [axis[0] / n, axis[1] / n, axis[2] / n];
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const d = (x * v[0] + y * v[1] + z * v[2]) * (1 - c);
        return [c * v[0] + s * (y * v[2] - z * v[1]) + d * x, c * v[1] + s * (z * v[0] - x * v[2]) + d * y, c * v[2] + s * (x * v[1] - y * v[0]) + d * z];
      };
      const placed = Array.from({ length: PIECE_COUNT }, (_, i) => {
        const m: Mat3 = mat3Mul(state.pose(i), PIECES[i].rot);
        let cols: Vec3[] = [mat3Vec(m, [1, 0, 0]), mat3Vec(m, [0, 1, 0]), mat3Vec(m, [0, 0, 1])];
        if (moving.has(i)) cols = cols.map(spin);
        return keep(solids[PIECES[i].kind].transform([...cols[0], 0, ...cols[1], 0, ...cols[2], 0, 0, 0, 0, 1] as never));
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

  it('lets both depths turn without any piece passing through another', () => {
    const state = MosaicState.solved();
    for (const move of scrambleMoves(Math.random, 40)) state.apply(move);
    for (const move of [{ corner: 0, depth: 'deep', dir: 1 }, { corner: 6, depth: 'tip', dir: -1 }] as const) {
      for (const part of [0.15, 0.5, 0.85]) expect(clash(state, move, part)).toBeLessThan(1e-6);
    }
  }, 300_000);

  it('notices a clash when a piece is left behind', () => {
    expect(clash(MosaicState.solved(), { corner: 0, depth: 'deep', dir: 1 }, 0.5, 1)).toBeGreaterThan(1e-4);
  }, 300_000);
});
