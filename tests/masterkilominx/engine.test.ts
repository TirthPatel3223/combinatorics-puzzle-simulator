import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { type Vec3, add, dot, normalize, scale } from '../../src/puzzle/vec';
import { CUT_ANGLE, CUT_OUTER } from '../../src/masterkilominx/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  MUL,
  adjacent,
  invertMove,
  levelOf,
  moveElement,
  opposite,
} from '../../src/masterkilominx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/masterkilominx/notation';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, pieceLevel } from '../../src/masterkilominx/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/masterkilominx/scramble';
import { MasterKilominxState } from '../../src/masterkilominx/state';
import { EXAMPLES } from '../../src/masterkilominx/ui/panel';

const run = (moves: readonly Move[]): MasterKilominxState => {
  const s = MasterKilominxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: MasterKilominxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');

/** Pieces of each kind a sequence leaves turned or moved, in the order of PIECE_KINDS. */
const disturbed = (s: MasterKilominxState) =>
  PIECE_KINDS.map((k) => PIECES.filter((p, i) => p.kind === k && s.poseIndex(i) !== 0).length);

const key = (levels: readonly number[]) => levels.join('');

/** Directions evenly over the sphere (a golden-angle spiral). */
function* directions(count: number): Generator<Vec3> {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    yield [r * Math.cos(golden * i), y, r * Math.sin(golden * i)];
  }
}

/** How far the dodecahedron's surface is from the centre in a direction. */
const surface = (d: Vec3): number => 1 / Math.max(...FACES.map((f) => dot(f.n, d)));

describe('geometry', () => {
  it('has the 60 rotations of the dodecahedron, and its 12 faces', () => {
    expect(GROUP_SIZE).toBe(60);
    expect(FACE_COUNT).toBe(12);
    for (let f = 0; f < 12; f++) expect([...FACES.keys()].filter((g) => adjacent(f, g))).toHaveLength(5);
    for (let a = 0; a < 60; a++) expect(new Set(Array.from({ length: 60 }, (_, b) => MUL[a * 60 + b])).size).toBe(60);
  });

  it('has an inner cut through the edge middles, and an outer layer wholly inside it', () => {
    for (let g = 0; g < 12; g++) {
      for (let h = g + 1; h < 12; h++) {
        if (!adjacent(g, h)) continue;
        const middle = normalize(add(FACES[g].n, FACES[h].n));
        const ends = [...FACES.keys()].filter((f) => adjacent(f, g) && adjacent(f, h));
        expect(ends).toHaveLength(2);
        for (const f of ends) expect(Math.acos(dot(FACES[f].n, middle))).toBeCloseTo(CUT_ANGLE, 10);
      }
    }
    // the farthest points of the solid beyond the flat cut are still inside the cone
    for (const d of directions(100_000)) {
      const p = scale(d, surface(d));
      if (dot(FACES[0].n, p) > CUT_OUTER) expect(Math.acos(dot(FACES[0].n, d))).toBeLessThan(CUT_ANGLE);
    }
  });

  it('has a region of the surface for every piece and no other', () => {
    const named = new Set(PIECES.map((p) => key([...FACES.keys()].map((f) => pieceLevel(p, f)))));
    expect(named.size).toBe(PIECE_COUNT);
    const found = new Set<string>();
    for (const d of directions(600_000)) {
      const p = scale(d, surface(d) - 1e-9);
      const k = key([...FACES.keys()].map((f) => levelOf(p, f)));
      expect(named.has(k), k).toBe(true);
      found.add(k);
    }
    expect(found.size).toBe(PIECE_COUNT);
  }, 120_000);

  it('keeps the sets of pieces under turns: a turned piece is a piece', () => {
    const named = new Set(PIECES.map((p) => key([...FACES.keys()].map((f) => pieceLevel(p, f)))));
    const s = run(scrambleMoves(seeded(2)));
    const now = PIECES.map((_, i) => key([...FACES.keys()].map((f) => s.level(i, f))));
    expect(new Set(now)).toEqual(named);
  });
});

describe('pieces', () => {
  it('has 242 pieces and 240 stickers, 20 on every face', () => {
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind), kind).toHaveLength(COUNT[kind]);
    expect(PIECE_COUNT).toBe(242);
    expect(STICKER_COUNT).toBe(240);
    for (let f = 0; f < 12; f++) {
      const on = PIECES.filter((p) => p.stickers.includes(f));
      expect(['corner', 'wing', 'centre'].map((k) => on.filter((p) => p.kind === k).length)).toEqual([5, 10, 5]);
    }
  });

  it('turns the whole face with the outer layer, and a ring round it with the second', () => {
    const count = (move: Pick<Move, 'face' | 'layer'>) => {
      const kinds = MasterKilominxState.solved()
        .members(move)
        .map((i) => PIECES[i].kind);
      return PIECE_KINDS.map((k) => kinds.filter((x) => x === k).length);
    };
    for (let f = 0; f < 12; f++) {
      // corner, wing, centre, tip, arm, cap
      expect(count({ face: f, layer: 0 })).toEqual([5, 10, 5, 5, 5, 1]);
      // wings beside the face's ring, the centres round the face's neighbours, arms
      expect(count({ face: f, layer: 1 })).toEqual([0, 5, 10, 0, 5, 0]);
    }
  });
});

describe('moves', () => {
  it('turns every layer with order 5', () => {
    for (let f = 0; f < 12; f++) {
      for (const layer of [0, 1]) {
        const m: Move = { face: f, k: 1, layer };
        expect(signature(run([m]))).not.toBe(signature(MasterKilominxState.solved()));
        expect(signature(run([m, m, m, m, m]))).toBe(signature(MasterKilominxState.solved()));
      }
    }
  });

  it('commutes turns about one axis, and face turns of faces that do not touch', () => {
    const same = (x: Move, y: Move) => signature(run([x, y])) === signature(run([y, x]));
    for (let a = 0; a < 12; a++) {
      expect(same({ face: a, k: 1, layer: 0 }, { face: a, k: 2, layer: 1 })).toBe(true);
      expect(same({ face: a, k: 1, layer: 1 }, { face: opposite(a), k: 2, layer: 1 })).toBe(true);
      for (let b = 0; b < 12; b++) {
        if (a === b) continue;
        expect(same({ face: a, k: 1, layer: 0 }, { face: b, k: 2, layer: 0 }), `${a} ${b}`).toBe(!adjacent(a, b));
      }
    }
  });

  it('turns clockwise seen from outside the face', () => {
    // U clockwise, seen from above, takes the front-right of the layer to the front-left
    const s = run(parseSequence('U'));
    const i = PIECES.findIndex((p) => p.kind === 'corner' && p.outer.join() === '0,1,2'); // U F R
    expect(PIECES[i].outer.map((f) => s.spot(i, f)).sort((a, b) => a - b)).toEqual([0, 1, 5]); // now U F L
  });

  it('a face turn and a slice turn each take 20 stickers off their face', () => {
    expect(run(parseSequence('R')).wrongStickers()).toBe(20);
    // the slice: five wings of two stickers and ten centres of one
    expect(run(parseSequence('2R')).wrongStickers()).toBe(20);
  });

  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) {
      walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)], layer: Math.floor(rng() * 2) });
    }
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(signature(MasterKilominxState.solved()));
    expect(s.isSolved()).toBe(true);
  });

  it('counts the puzzle as solved however it is held', () => {
    const s = MasterKilominxState.solved();
    const g = moveElement({ face: 3, k: 1, layer: 0 });
    for (let i = 0; i < PIECE_COUNT; i++) (s as unknown as { poses: Int16Array }).poses[i] = MUL[g * 60 + s.poseIndex(i)];
    expect(s.isSolved()).toBe(true);
  });
});

describe('notation', () => {
  it('reads faces, layers and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 2L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "2L'"]);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence('[2R, U]').map(formatMove)).toEqual(['2R', 'U', "2R'", "U'"]);
    expect(parseSequence("(R 2U)'").map(formatMove)).toEqual(["2U'", "R'"]);
  });

  it('reads a slice after a bracket as a slice, not as a repeat count', () => {
    expect(parseSequence('(R U) 2F').map(formatMove)).toEqual(['R', 'U', '2F']);
    expect(parseSequence('[R, U] 2R').map(formatMove)).toEqual(['R', 'U', "R'", "U'", '2R']);
    expect(parseSequence('(R U)2 F')).toHaveLength(5);
    expect(parseSequence("(R U) 3 2F'")).toHaveLength(7);
    expect(() => parseSequence('[R, U] 3R')).toThrow();
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['Q', '3R', 'r', 'Rw', 'R++', 'y', '(R U', 'R U)', '[R, U, F]']) {
      expect(() => parseSequence(bad), bad).toThrow();
    }
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let face = 0; face < 12; face++) {
      for (const layer of [0, 1]) {
        for (const k of [-2, -1, 1, 2]) expect(parseSequence(formatMove({ face, k, layer }))).toEqual([{ face, k, layer }]);
      }
    }
  });

  it('undoes and redoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = MasterKilominxState.solved();
    for (const m of parseSequence("R 2U F' 2DBL2 BR2' D")) {
      h.push(m);
      s.apply(m);
    }
    const end = signature(s);
    for (let m = h.undo(); m; m = h.undo()) s.apply(m);
    expect(signature(s)).toBe(signature(MasterKilominxState.solved()));
    for (let m = h.redo(); m; m = h.redo()) s.apply(m);
    expect(signature(s)).toBe(end);
  });
});

describe('panel examples', () => {
  const example = (name: string) => parseSequence(EXAMPLES.find((e) => e.name === name)!.text);

  it('do what they say', () => {
    const sexy = example('Sexy move');
    const s = MasterKilominxState.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(example('Sexy ×6')).isSolved()).toBe(true);
    // the commutators leave most of the puzzle alone
    expect(run(example('Commutator')).wrongStickers()).toBeLessThan(40);
    const slice = run(example('Slice commutator'));
    expect(slice.wrongStickers()).toBeGreaterThan(0);
    expect(disturbed(slice)[0]).toBe(0); // no corner moves
  });
});

describe('scramble', () => {
  it('is lines of random face and slice turns with none wasted', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines).toHaveLength(7);
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    for (let seed = 1; seed <= 50; seed++) {
      let axis = -1;
      let used = new Set<string>();
      for (const m of scrambleMoves(seeded(seed))) {
        expect([-2, -1, 1, 2]).toContain(m.k);
        expect([0, 1]).toContain(m.layer);
        const a = Math.min(m.face, opposite(m.face));
        if (a !== axis) used = new Set();
        axis = a;
        expect(used.has(`${m.face}:${m.layer}`)).toBe(false);
        used.add(`${m.face}:${m.layer}`);
      }
    }
  });

  it('is deterministic for a seed, replays from its text, and undoes to solved', () => {
    const a = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(a);
    const replay = run(parseSequence(a.map(formatMove).join(' ')));
    expect(signature(replay)).toBe(signature(run(a)));
    for (const m of invertSequence(a)) replay.apply(m);
    expect(signature(replay)).toBe(signature(MasterKilominxState.solved()));
  });

  it('mixes: most stickers leave their face and every stickered orbit moves', () => {
    let wrong = 0;
    const moved = [0, 0, 0];
    for (let seed = 1; seed <= 60; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 60;
      disturbed(s)
        .slice(0, 3)
        .forEach((n, i) => (moved[i] += n / [20, 60, 60][i] / 60));
    }
    expect(wrong).toBeGreaterThan(0.76);
    for (const m of moved) expect(m).toBeGreaterThan(0.9);
  });
});
