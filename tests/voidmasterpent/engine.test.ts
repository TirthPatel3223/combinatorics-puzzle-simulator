import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MoveHistory } from '../../src/puzzle/history';
import { CUT, HOLLOW } from '../../src/voidmasterpent/config';
import {
  FACES,
  FACE_COUNT,
  FACE_NAMES,
  GROUP,
  type Move,
  adjacent,
  faceIndex,
  invertMove,
  opposite,
  slabOf,
} from '../../src/voidmasterpent/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/voidmasterpent/notation';
import { partAt } from '../../src/voidmasterpent/pick';
import {
  COUNT,
  OPEN_STICKER_COUNT,
  PIECES,
  PIECE_COUNT,
  PIECE_KINDS,
  STICKER_COUNT,
  buildPieces,
  cells,
  reachesSurface,
} from '../../src/voidmasterpent/pieces';
import { VoidMasterPentAnimator } from '../../src/voidmasterpent/render/animator';
import type { PieceVisual } from '../../src/voidmasterpent/render/meshes';
import { LAYERS, axisOf, scrambleMoves, seeded } from '../../src/voidmasterpent/scramble';
import { VoidMasterPentState } from '../../src/voidmasterpent/state';
import { EXAMPLES } from '../../src/voidmasterpent/ui/panel';

/** Volume of the regular dodecahedron of inradius 1: its edge is 2 / sqrt(5/2 + 11/(2 sqrt 5)). */
const EDGE = 2 / Math.sqrt(5 / 2 + 11 / (2 * Math.sqrt(5)));
const DODECAHEDRON_VOLUME = ((15 + 7 * Math.sqrt(5)) / 4) * EDGE ** 3;

const run = (text: string, state = VoidMasterPentState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};
/** The pieces that are not in their solved pose, counted by kind. */
const moved = (state: VoidMasterPentState) =>
  PIECE_KINDS.map((k) => PIECES.filter((p, i) => p.kind === k && state.poseIndex(i) !== 0).length);
const allMoves: readonly Move[] = LAYERS.flatMap(({ face, layer }) => [1, -1, 2, -2].map((k) => ({ face, layer, k })));

describe('pieces', () => {
  it('are 122: 12 centres, 60 x-centres, 30 edges and 20 corners', () => {
    expect(PIECE_COUNT).toBe(122);
    for (const k of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === k)).toHaveLength(COUNT[k]);
    expect(STICKER_COUNT).toBe(192);
    expect(OPEN_STICKER_COUNT).toBe(180);
  });

  it('show 16 stickers on every face: a centre, five x-centres, five edge triangles and five tips', () => {
    for (let f = 0; f < FACE_COUNT; f++) {
      const on = PIECES.filter((p) => p.stickers.some((s) => s.face === f));
      expect(PIECE_KINDS.map((k) => on.filter((p) => p.kind === k).length)).toEqual([1, 5, 5, 5]);
    }
  });

  it('are the same set for any depth round the fitted one', () => {
    for (const cut of [0.08, 0.106, 0.118, 0.15]) {
      const p = buildPieces(cut);
      expect(PIECE_KINDS.map((k) => p.filter((q) => q.kind === k).length)).toEqual([12, 60, 30, 20]);
    }
  });

  it('are all the cells that reach the surface; the other 63 lie inside the hollow', () => {
    const all = cells();
    const inner = all.filter((c) => !reachesSurface(c));
    expect(all).toHaveLength(PIECE_COUNT + 63);
    expect(inner).toHaveLength(63);
    for (const c of inner) for (const v of c.vertices) expect(Math.hypot(...v)).toBeLessThan(HOLLOW);
    // the cells fill the whole solid (volume of the dodecahedron of inradius 1): nothing is lost
    expect(all.reduce((v, c) => v + c.volume, 0)).toBeCloseTo(DODECAHEDRON_VOLUME, 6);
  });

  it('draw two lines per neighbouring face, at the fitted depth', () => {
    expect(CUT).toBeCloseTo(0.10557, 5);
    const centre = PIECES[0];
    const n = FACES[centre.stickers[0].face].n;
    const radius = centre.stickers[0].polygon.map((v) => Math.hypot(v[0] - n[0], v[1] - n[1], v[2] - n[2]));
    for (const r of radius) expect(r * Math.cos(Math.PI / 5)).toBeCloseTo(0.5 - CUT * (Math.sqrt(5) / 2), 6);
  });
});

describe('moves', () => {
  it('a face layer carries six centres, a slice none, and the three layers of an axis are everything', () => {
    const s = VoidMasterPentState.solved();
    for (let f = 0; f < FACE_COUNT; f++) {
      const layers = [s.members({ face: f, layer: 0 }), s.members({ face: f, layer: 1 }), s.members({ face: opposite(f), layer: 0 })];
      expect(layers.flat().sort((a, b) => a - b)).toEqual(PIECES.map((_, i) => i));
      expect(layers[0].filter((i) => PIECES[i].kind === 'centre')).toHaveLength(6);
      expect(layers[1].some((i) => PIECES[i].kind === 'centre')).toBe(false);
      expect(layers[0].length).toBe(layers[2].length);
      expect(layers[1].length).toBeGreaterThan(0);
    }
  });

  it('every turn has order five and carries pieces exactly onto places of their own kind', () => {
    for (const { face, layer } of LAYERS) {
      const s = VoidMasterPentState.solved();
      for (let i = 1; i <= 5; i++) {
        s.apply({ face, layer, k: 1 });
        expect(s.isSolved()).toBe(i === 5);
        for (let p = 0; p < PIECE_COUNT; p++) {
          const at = s.point(p);
          const home = PIECES.findIndex((q) => Math.hypot(q.rep[0] - at[0], q.rep[1] - at[1], q.rep[2] - at[2]) < 1e-6);
          expect(PIECES[home].kind).toBe(PIECES[p].kind);
        }
      }
    }
  });

  it('2R is the middle of the axis: the same turn as 2L reversed, L being opposite R', () => {
    const l = FACE_NAMES[opposite(faceIndex('R'))];
    const a = run('2R');
    const b = run(`2${l}'`);
    for (let p = 0; p < PIECE_COUNT; p++) expect(a.poseIndex(p)).toBe(b.poseIndex(p));
  });

  it("the three layers together turn the whole puzzle, which still counts as solved", () => {
    const l = FACE_NAMES[opposite(faceIndex('R'))];
    const s = run(`R 2R ${l}'`);
    const g = s.poseIndex(0);
    expect(g).not.toBe(0);
    for (let p = 0; p < PIECE_COUNT; p++) expect(s.poseIndex(p)).toBe(g);
    expect(s.isSolved()).toBe(true);
    expect(s.isSolved(true)).toBe(true);
  });

  it("turning both face layers one way is the slice turned the other, up to how it is held", () => {
    const l = FACE_NAMES[opposite(faceIndex('R'))];
    const s = run(`R ${l}' 2R`);
    expect(s.isSolved()).toBe(true);
  });

  it('random turns and their inverses return to solved', () => {
    const rng = seeded(7);
    const moves = Array.from({ length: 300 }, () => allMoves[Math.floor(rng() * allMoves.length)]);
    const s = VoidMasterPentState.solved();
    for (const m of moves) s.apply(m);
    expect(s.isSolved()).toBe(false);
    expect(s.wrongStickers(true)).toBeGreaterThanOrEqual(s.wrongStickers(false));
    for (const m of invertSequence(moves)) s.apply(m);
    for (let p = 0; p < PIECE_COUNT; p++) expect(s.poseIndex(p)).toBe(0);
  });

  it('the example algorithms move what they are meant to', () => {
    for (const e of EXAMPLES) expect(run(e.text).isSolved()).toBe(false);
    // counts by kind: centres, x-centres, edges, corners
    expect(moved(run('[2R, U]'))[0]).toBe(0);
    expect(moved(run('[2R, U]')).reduce((a, b) => a + b)).toBeLessThan(moved(run('[R, U]')).reduce((a, b) => a + b));
    let s = VoidMasterPentState.solved();
    let order = 0;
    do {
      s = run("R U R' U'", s);
      order++;
    } while (moved(s).some((n) => n > 0) && order < 2000);
    expect(order).toBeLessThan(2000);
  });
});

describe('notation', () => {
  it('round-trips every move', () => {
    for (const m of allMoves) expect(parseSequence(formatMove(m))).toEqual([m]);
  });

  it('reads groups and commutators, and refuses what the puzzle cannot do', () => {
    expect(parseSequence('(R U)2')).toEqual(parseSequence('R U R U'));
    expect(parseSequence('[R, U]')).toEqual(parseSequence("R U R' U'"));
    expect(parseSequence("(R 2U)'")).toEqual(parseSequence("2U' R'"));
    for (const bad of ['3R', 'r', 'Rw', 'y', 'R++', 'X', '(R', 'R,']) expect(() => parseSequence(bad), bad).toThrow();
  });
});

describe('scramble', () => {
  it('has 18 layers and repeats none within a run about one axis', () => {
    expect(LAYERS).toHaveLength(18);
    for (let seed = 1; seed <= 20; seed++) {
      let axis = -1;
      let used = new Set<string>();
      for (const m of scrambleMoves(seeded(seed))) {
        if (axisOf(m.face) !== axis) {
          axis = axisOf(m.face);
          used = new Set();
        }
        const key = m.layer ? 'mid' : `face ${m.face}`;
        expect(used.has(key)).toBe(false);
        used.add(key);
      }
    }
  });

  it('is deterministic when seeded, replays from its own text and undoes to solved', () => {
    const moves = scrambleMoves(seeded(3));
    expect(scrambleMoves(seeded(3))).toEqual(moves);
    const a = VoidMasterPentState.solved();
    for (const m of moves) a.apply(m);
    const b = run(moves.map(formatMove).join(' '));
    for (let p = 0; p < PIECE_COUNT; p++) expect(b.poseIndex(p)).toBe(a.poseIndex(p));
    const history = new MoveHistory<Move>(invertMove);
    for (const m of moves) history.push(m);
    for (let m = history.undo(); m; m = history.undo()) a.apply(m);
    expect(a.isSolved(true)).toBe(true);
  });

  it('plays through the real animator to the same position, and undo goes back', () => {
    const visuals = PIECES.map((_, piece) => ({ piece, group: new THREE.Group() }) as unknown as PieceVisual);
    const animator = new VoidMasterPentAnimator(visuals, VoidMasterPentState.solved());
    const moves = scrambleMoves(seeded(11), 30);
    let applied = 0;
    animator.onApplied = () => applied++;
    for (const m of moves) animator.enqueue(m, 10, true);
    for (let now = 0; animator.busy && now < 1e5; now += 7) animator.update(now);
    expect(applied).toBe(30);
    const want = VoidMasterPentState.solved();
    for (const m of moves) want.apply(m);
    const q = new THREE.Quaternion();
    for (let p = 0; p < PIECE_COUNT; p++) {
      expect(animator.visualState.poseIndex(p)).toBe(want.poseIndex(p));
      const m = GROUP[want.poseIndex(p)];
      q.setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
      expect(Math.abs(q.dot(visuals[p].group.quaternion))).toBeCloseTo(1, 6);
    }
    for (const m of invertSequence(moves)) animator.enqueue(m, 10, true);
    for (let now = 2e5; animator.busy && now < 3e5; now += 7) animator.update(now);
    for (let p = 0; p < PIECE_COUNT; p++) expect(Math.abs(visuals[p].group.quaternion.w)).toBeCloseTo(1, 6);
  });
});

describe('picking', () => {
  it('names the face a point lies on and ignores the far wall seen through a hole', () => {
    for (let f = 0; f < FACE_COUNT; f++) {
      const n = FACES[f].n;
      expect(partAt(n)).toEqual({ face: f });
      expect(partAt([n[0] * HOLLOW, n[1] * HOLLOW, n[2] * HOLLOW])).toBeNull();
    }
    expect(adjacent(0, 1)).toBe(true);
    expect(slabOf([0, 0.5, 0], 0)).toBe(0);
    expect(slabOf([0, 0, 0], 0)).toBe(1);
    expect(slabOf([0, -0.5, 0], 0)).toBe(2);
  });
});
