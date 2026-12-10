import { describe, expect, it } from 'vitest';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { cross, dot, length, mat3Vec, normalize, sub, type Vec3 } from '../../src/puzzle/vec';
import { COLOR_FACES, CUT_SPLIT, LOOK, MM } from '../../src/duoaxis/config';
import {
  COLOR_NORMALS,
  MECH_FACES,
  MECH_FACE_ORDER,
  ROTATIONS,
  WORLD_ROTATIONS,
  faceRotation,
  toMech,
} from '../../src/duoaxis/geometry';
import { formatMove, invertAlgorithm, parseAlgorithm, parseMove } from '../../src/duoaxis/notation';
import { DUO_PIECES, splitAxisOf } from '../../src/duoaxis/pieces';
import { shrunkPiece, stickerWorldPolygons } from '../../src/duoaxis/render/pieces';
import {
  SWAP_SEQUENCES,
  generateDuoScramble,
  rotateSequence,
  thinLayersFree,
} from '../../src/duoaxis/scramble';
import { type Depth, DuoState, invertMove } from '../../src/duoaxis/state';

const run = (alg: string, state = DuoState.solved()) => {
  for (const m of parseAlgorithm(alg)) expect(state.apply(m), `${alg}: ${formatMove(m)}`).not.toBeNull();
  return state;
};

describe('Duo Axis pieces', () => {
  it('has 16 corner halves, 24 edge halves, 2 split centres in two parts and 4 solid centres', () => {
    const count = (kind: string, half?: string) =>
      DUO_PIECES.filter((p) => p.kind === kind && (!half || p.half === half)).length;
    expect(count('corner')).toBe(16);
    expect(count('edge')).toBe(24);
    expect(count('centre', 'whole')).toBe(4);
    expect(count('centre', 'inner')).toBe(2);
    expect(count('centre', 'outer')).toBe(2);
    // Only the inner part of a split centre is buried.
    const bare = DUO_PIECES.filter((p) => p.stickers.length === 0);
    expect(bare.map((p) => `${p.kind} ${p.half}`)).toEqual(['centre inner', 'centre inner']);
  });

  it('fills the cube except for the core, with no overlaps', () => {
    const volume = DUO_PIECES.reduce((acc, p) => acc + p.poly.volume, 0);
    // The core cell is a cube of side 2/3 in mechanism coordinates.
    expect(volume + (2 / 3) ** 3).toBeCloseTo(8, 6);
  });

  it('puts the colours of a standard cube on all six faces', () => {
    for (const face of COLOR_FACES) {
      let area = 0;
      for (const p of DUO_PIECES) {
        for (const s of p.stickers) {
          if (s.face !== face) continue;
          let acc: Vec3 = [0, 0, 0];
          for (let i = 0; i < s.verts.length; i++) {
            const a = s.verts[i];
            const b = s.verts[(i + 1) % s.verts.length];
            acc = [
              acc[0] + a[1] * b[2] - a[2] * b[1],
              acc[1] + a[2] * b[0] - a[0] * b[2],
              acc[2] + a[0] * b[1] - a[1] * b[0],
            ];
          }
          const n = COLOR_NORMALS[face];
          area += (acc[0] * n[0] + acc[1] * n[1] + acc[2] * n[2]) / 2;
        }
      }
      expect(area, face).toBeCloseTo(4, 6);
    }
  });

  it('shows twelve stickers on every face, as the real puzzle does', () => {
    const shown = DUO_PIECES.flatMap((p) => {
      const outlines = stickerWorldPolygons(p);
      return p.stickers.filter((_, i) => outlines[i].length > 0);
    });
    for (const face of COLOR_FACES) expect(shown.filter((s) => s.face === face), face).toHaveLength(12);
  });

  it('leaves the same border of bare plastic on every side of every sticker', () => {
    const margin = LOOK.stickerMarginMm * MM;
    for (const p of DUO_PIECES) {
      const shrunk = shrunkPiece(p.poly);
      stickerWorldPolygons(p).forEach((outline, i) => {
        const normal = p.stickers[i].normal;
        const face = shrunk.faces.find((f) => f.plane.n.every((c, k) => Math.abs(c - normal[k]) < 1e-6))!;
        const verts = face.verts.map((v) => shrunk.vertices[v]);
        verts.forEach((a, e) => {
          // Inward direction of this edge of the plastic face.
          const b = verts[(e + 1) % verts.length];
          const edge = sub(b, a);
          if (length(edge) < 1e-6) return;
          const inward = normalize(cross(normal, edge));
          const closest = Math.min(...outline.map((v) => dot(sub(v, a), inward)));
          // No side is tighter than the margin, and the sticker reaches it on every long side.
          expect(closest).toBeGreaterThan(margin - 1e-6);
          if (length(edge) > 8 * margin) expect(closest).toBeLessThan(margin + 1e-3);
        });
      });
    }
  });

  it('names the mechanism centres by the colours they carry', () => {
    for (const f of MECH_FACE_ORDER) {
      const info = MECH_FACES[f];
      const centre = DUO_PIECES.filter(
        (p) => p.kind === 'centre' && p.cell[info.axis] === info.sign && p.half !== 'inner',
      );
      expect(centre).toHaveLength(1);
      expect(new Set(centre[0].stickers.map((s) => s.face)), f).toEqual(new Set(info.centre));
    }
  });

  it('has a split pattern that repeats after a quarter turn about the 3×3×5 axis', () => {
    const quarter = ROTATIONS[faceRotation('D', 1)];
    for (const p of DUO_PIECES) {
      if (p.splitAxis === null) continue;
      const cell = mat3Vec(quarter, p.cell as Vec3).map((v) => Math.round(v) + 0) as [number, number, number];
      const e: Vec3 = [p.splitAxis === 0 ? 1 : 0, p.splitAxis === 1 ? 1 : 0, p.splitAxis === 2 ? 1 : 0];
      const axis = mat3Vec(quarter, e).findIndex((v) => Math.abs(v) > 0.5);
      expect(splitAxisOf(cell), p.cell.join()).toBe(axis);
    }
  });

  it('keeps every split half big enough to be a real part', () => {
    for (const p of DUO_PIECES) expect(p.poly.volume, p.cell.join()).toBeGreaterThan(0.01);
  });
});

describe('Duo Axis rotations', () => {
  it('uses the 24 proper rotations of the mechanism frame', () => {
    expect(ROTATIONS).toHaveLength(24);
    expect(ROTATIONS[0].map((v) => v + 0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('turns clockwise as seen from outside the face', () => {
    // R U F is right-handed, so a clockwise R takes F to U and a clockwise U takes F to L.
    const at = (face: 'R' | 'U', v: 'F') => mat3Vec(WORLD_ROTATIONS[faceRotation(face, 1)], MECH_FACES[v].dir);
    MECH_FACES.U.dir.forEach((c, i) => expect(at('R', 'F')[i]).toBeCloseTo(c, 9));
    MECH_FACES.L.dir.forEach((c, i) => expect(at('U', 'F')[i]).toBeCloseTo(c, 9));
  });
});

describe('Duo Axis turns', () => {
  it('never blocks a whole face turn, and every one carries a full 3×3 layer', () => {
    let seed = 7;
    const state = DuoState.solved();
    for (let i = 0; i < 400; i++) {
      seed = (seed * 48271) % 2147483647;
      const face = MECH_FACE_ORDER[seed % 6];
      const check = state.checkTurn(face, 0);
      expect(check.ok).toBe(true);
      // 4 corners and 4 edges in two halves each, plus the centre (in two parts on U and D).
      expect(check.moving.length).toBe(face === 'U' || face === 'D' ? 18 : 17);
      state.apply({ face, depth: 0, turns: seed % 2 ? 1 : -1 });
    }
  });

  it('never puts two pieces in the same place', () => {
    for (const seed of [11, 12, 13]) {
      const state = generateDuoScramble(seed).state;
      const solids = DUO_PIECES.map((p) => {
        const m = WORLD_ROTATIONS[state.orientationIndex(p.id)];
        return p.poly.planes.map((pl) => ({ n: mat3Vec(m, pl.n), d: pl.d }));
      });
      for (let i = 0; i < solids.length; i++) {
        for (let j = i + 1; j < solids.length; j++) {
          const shared = polyhedronFromPlanes([...solids[i], ...solids[j]], 1e-6);
          expect(shared, `seed ${seed}: pieces ${i} and ${j}`).toBeNull();
        }
      }
    }
  });

  it('only blocks a thin layer on pieces that cross the cut by a visible amount', () => {
    let least = Infinity;
    for (const seed of [21, 22, 23, 24, 25]) {
      const state = DuoState.solved();
      for (const move of generateDuoScramble(seed).moves) {
        state.apply(move);
        for (const face of ['U', 'D'] as const) {
          for (const id of state.checkTurn(face, 1).straddlers) {
            const [lo, hi] = state.extent(id, face);
            least = Math.min(least, hi - CUT_SPLIT, CUT_SPLIT - lo);
          }
        }
      }
    }
    // Model units: 0.03 is just under a millimetre on the 62 mm cube.
    expect(least).toBeGreaterThan(0.03);
  });

  it('turns the thin layers of U and D from solved, and no thin layer elsewhere', () => {
    const s = DuoState.solved();
    for (const f of MECH_FACE_ORDER) {
      for (const depth of [1, 2] as Depth[]) {
        expect(s.checkTurn(f, depth).ok, `${depth}${f}`).toBe(f === 'U' || f === 'D');
      }
    }
    // Outer thin layer: 4 corner halves, 4 edge halves and the centre cap.
    expect(s.checkTurn('U', 1).moving).toHaveLength(9);
    expect(s.checkTurn('U', 2).moving).toHaveLength(9);
  });

  it('keeps the thin layers free after U, D and 180° side turns', () => {
    expect(thinLayersFree(run("U R2 1U F2 D' 2D B2 L2 1D' U2 R2"))).toBe(true);
  });

  it('locks the thin layers after a quarter turn of a side face', () => {
    for (const f of ['R', 'L', 'F', 'B']) {
      const s = run(f);
      expect(thinLayersFree(s), f).toBe(false);
      const blocked = (['U', 'D'] as const).flatMap((d) => s.checkTurn(d, 1).straddlers);
      expect(blocked.length).toBeGreaterThan(0);
    }
  });

  it('never splits a piece with a thin turn: nothing it carries crosses the cut', () => {
    const state = generateDuoScramble(3).state;
    for (const face of MECH_FACE_ORDER) {
      for (const depth of [1, 2] as Depth[]) {
        for (const id of state.checkTurn(face, depth).moving) {
          const [lo, hi] = state.extent(id, face);
          if (depth === 1) expect(lo).toBeGreaterThanOrEqual(CUT_SPLIT - 1e-6);
          else expect(hi).toBeLessThanOrEqual(CUT_SPLIT + 1e-6);
        }
      }
    }
  });

  it('solves by undoing, and four quarter turns do nothing', () => {
    const alg = parseAlgorithm("R U 1D' 2U2 F' L2 B D");
    const s = DuoState.solved();
    // Only moves that are legal in order.
    const done = alg.filter((m) => s.apply(m) !== null);
    expect(s.isSolved()).toBe(false);
    for (const m of invertAlgorithm(done)) expect(s.apply(m)).not.toBeNull();
    expect(s.isSolved()).toBe(true);
    for (const m of ['R', 'U', '1U', '2D']) {
      expect(run(`${m} ${m} ${m} ${m}`).isSolved(), m).toBe(true);
      expect(run(m).isSolved(), m).toBe(false);
    }
  });

  it('shape-shifts after one turn and is a cube again when undone', () => {
    for (const m of ['U', '1U', '2U', 'R', 'F2']) {
      const s = run(m);
      expect(s.isCube(), m).toBe(false);
      s.apply(invertMove(parseMove(m)!));
      expect(s.isCube(), m).toBe(true);
    }
  });

  it('keeps every piece orientation exact: positions are mechanism cells', () => {
    const s = generateDuoScramble(99).state;
    for (const p of DUO_PIECES) {
      const m = WORLD_ROTATIONS[s.orientationIndex(p.id)];
      const centre = toMech(mat3Vec(m, p.poly.centroid));
      const cell = s.cellOf(p.id);
      cell.forEach((sign, i) => {
        if (sign === 0) expect(Math.abs(centre[i])).toBeLessThan(1 / 3);
        else expect(centre[i] * sign).toBeGreaterThan(1 / 3);
      });
    }
  });
});

describe('Duo Axis notation', () => {
  it('round-trips every move', () => {
    for (const t of ['U', "U'", 'U2', '1U', "1D'", '2U2', 'R', "L'", 'F2', 'B']) {
      expect(formatMove(parseMove(t)!)).toBe(t);
    }
  });

  it('rejects thin side layers and nonsense', () => {
    expect(parseMove('1R')).toBeNull();
    expect(parseMove('M')).toBeNull();
    expect(() => parseAlgorithm('R U x')).toThrow(/Unknown move "x"/);
  });
});

describe('Duo Axis scramble', () => {
  /** A cell is mixed when its two halves come from different homes. */
  const mixedCells = (s: DuoState) => {
    const cells = new Map<string, Set<string>>();
    for (const p of DUO_PIECES) {
      if (p.kind === 'centre') continue;
      const key = s.cellOf(p.id).join();
      if (!cells.has(key)) cells.set(key, new Set());
      cells.get(key)!.add(p.cell.join());
    }
    return [...cells.values()].filter((homes) => homes.size > 1).length;
  };

  it('has swap sequences that really keep the thin layers free', () => {
    for (const seq of SWAP_SEQUENCES) {
      const s = DuoState.solved();
      for (const m of seq) expect(s.apply(m)).not.toBeNull();
      expect(thinLayersFree(s)).toBe(true);
    }
  });

  it('rotates a sequence about the 3×3×5 axis', () => {
    const [r] = [rotateSequence(parseAlgorithm('R F L B U'), 1)];
    expect(r.map(formatMove).join(' ')).toBe('F L B R U');
  });

  it('replays move for move to the same legal state', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sc = generateDuoScramble(seed);
      const s = DuoState.solved();
      for (const m of sc.moves) expect(s.apply(m)).not.toBeNull();
      expect(DUO_PIECES.every((p) => s.orientationIndex(p.id) === sc.state.orientationIndex(p.id))).toBe(true);
      expect(parseAlgorithm(sc.text).map(formatMove)).toEqual(sc.moves.map(formatMove));
    }
  });

  it('never turns a layer twice without another axis moving in between', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let axis = -1;
      let layers = new Set<string>();
      for (const m of generateDuoScramble(seed).moves) {
        if (MECH_FACES[m.face].axis !== axis) {
          axis = MECH_FACES[m.face].axis;
          layers = new Set();
        }
        const layer = `${m.depth}${m.face}`;
        expect(layers.has(layer), `seed ${seed}: ${formatMove(m)}`).toBe(false);
        layers.add(layer);
      }
    }
  });

  it('separates the halves of most pieces, middle-layer edges included', () => {
    let total = 0;
    let middleSplit = 0;
    const runs = 60;
    for (let seed = 1; seed <= runs; seed++) {
      const s = generateDuoScramble(seed).state;
      total += mixedCells(s);
      for (const p of DUO_PIECES) {
        if (p.kind !== 'edge' || p.cell[0] !== 0 || p.half !== 'inner') continue;
        const partner = DUO_PIECES.find((q) => q.cell === p.cell && q.half === 'outer')!;
        if (s.cellOf(p.id).join() !== s.cellOf(partner.id).join()) middleSplit++;
      }
    }
    expect(total / runs).toBeGreaterThan(14); // of 20 cells
    expect(middleSplit / runs).toBeGreaterThan(2); // of 4 middle edges
  });
});
