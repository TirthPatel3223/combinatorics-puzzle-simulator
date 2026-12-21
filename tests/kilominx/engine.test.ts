import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { type Vec3, add, dot, normalize } from '../../src/puzzle/vec';
import { CUT_ANGLE, WEB } from '../../src/kilominx/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  MUL,
  adjacent,
  inLayer,
  invertMove,
  moveElement,
  opposite,
} from '../../src/kilominx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/kilominx/notation';
import { COUNT, PIECES, PIECE_COUNT, STICKER_COUNT } from '../../src/kilominx/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/kilominx/scramble';
import { KilominxState } from '../../src/kilominx/state';
import { EXAMPLES } from '../../src/kilominx/ui/panel';

const run = (moves: readonly Move[]): KilominxState => {
  const s = KilominxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: KilominxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');

/** Pieces of each kind a sequence leaves turned or moved. */
const disturbed = (s: KilominxState) =>
  (['corner', 'edge', 'centre'] as const).map((k) => PIECES.filter((p, i) => p.kind === k && s.poseIndex(i) !== 0).length);

describe('geometry', () => {
  it('has the 60 rotations of the dodecahedron, and its 12 faces', () => {
    expect(GROUP_SIZE).toBe(60);
    expect(FACE_COUNT).toBe(12);
    for (let f = 0; f < 12; f++) expect([...FACES.keys()].filter((g) => adjacent(f, g))).toHaveLength(5);
    for (let a = 0; a < 60; a++) expect(new Set(Array.from({ length: 60 }, (_, b) => MUL[a * 60 + b])).size).toBe(60);
  });

  it('cuts at the angle where the two cones at the ends of an edge touch at its middle', () => {
    let edges = 0;
    for (let g = 0; g < 12; g++) {
      for (let h = g + 1; h < 12; h++) {
        if (!adjacent(g, h)) continue;
        edges++;
        const middle = normalize(add(FACES[g].n, FACES[h].n));
        const ends = [...FACES.keys()].filter((f) => adjacent(f, g) && adjacent(f, h));
        expect(ends).toHaveLength(2);
        for (const f of ends) expect(Math.acos(dot(FACES[f].n, middle))).toBeCloseTo(CUT_ANGLE, 10);
      }
    }
    expect(edges).toBe(30);
  });

  it('has a region for every piece and no other, sampling every direction from the centre', () => {
    const named = new Set(PIECES.map((p) => p.layers.join('.')));
    const found = new Set<string>();
    const samples = 200_000;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < samples; i++) {
      const y = 1 - (2 * (i + 0.5)) / samples;
      const r = Math.sqrt(1 - y * y);
      const p: Vec3 = [r * Math.cos(golden * i), y, r * Math.sin(golden * i)];
      const key = [...FACES.keys()].filter((f) => inLayer(p, f)).join('.');
      expect(named.has(key), key).toBe(true);
      found.add(key);
    }
    expect(found.size).toBe(PIECE_COUNT);
    expect(WEB.angle).toBeLessThan(CUT_ANGLE);
  });
});

describe('pieces', () => {
  it('has 20 corners, 30 edges, 12 centres and 60 stickers, 5 on every face', () => {
    for (const kind of ['corner', 'edge', 'centre'] as const) {
      expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    }
    expect(PIECE_COUNT).toBe(62);
    expect(STICKER_COUNT).toBe(60);
    for (let f = 0; f < 12; f++) expect(PIECES.flatMap((p) => p.stickers).filter((s) => s === f)).toHaveLength(5);
  });

  it('gives every face layer 5 corners, 5 edges and 1 centre', () => {
    for (let f = 0; f < 12; f++) {
      const kinds = KilominxState.solved()
        .members({ face: f })
        .map((i) => PIECES[i].kind);
      expect(['corner', 'edge', 'centre'].map((k) => kinds.filter((x) => x === k).length)).toEqual([5, 5, 1]);
    }
  });
});

describe('moves', () => {
  it('turns every face with order 5', () => {
    for (let f = 0; f < 12; f++) {
      const m: Move = { face: f, k: 1 };
      expect(signature(run([m]))).not.toBe(signature(KilominxState.solved()));
      expect(signature(run([m, m, m, m, m]))).toBe(signature(KilominxState.solved()));
    }
  });

  it('commutes exactly the faces that do not touch', () => {
    for (let a = 0; a < 12; a++) {
      for (let b = 0; b < 12; b++) {
        if (a === b) continue;
        const x: Move = { face: a, k: 1 };
        const y: Move = { face: b, k: 2 };
        expect(signature(run([x, y])) === signature(run([y, x])), `${a} ${b}`).toBe(!adjacent(a, b));
      }
    }
    expect(adjacent(0, opposite(0))).toBe(false);
  });

  it('turns clockwise seen from outside the face', () => {
    // U clockwise, seen from above, takes the front-right of the layer to the front-left
    const s = run(parseSequence('U'));
    const i = PIECES.findIndex((p) => p.kind === 'corner' && p.layers.join() === '0,1,2'); // U F R
    expect(s.layers(i).sort((a, b) => a - b)).toEqual([0, 1, 5]); // now U F L
  });

  it('one turn moves 5 corners and takes 10 stickers off their face', () => {
    const s = run(parseSequence('R'));
    expect(disturbed(s)).toEqual([5, 5, 1]);
    expect(s.wrongStickers()).toBe(10);
  });

  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)] });
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(signature(KilominxState.solved()));
    expect(s.isSolved()).toBe(true);
  });

  it('counts the puzzle as solved however it is held', () => {
    const s = KilominxState.solved();
    const g = moveElement({ face: 3, k: 1 });
    for (let i = 0; i < PIECE_COUNT; i++) (s as unknown as { poses: Int16Array }).poses[i] = MUL[g * 60 + s.poseIndex(i)];
    expect(s.isSolved()).toBe(true);
  });
});

describe('notation', () => {
  it('reads faces and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence('[R, U]').map(formatMove)).toEqual(['R', 'U', "R'", "U'"]);
    expect(parseSequence("(R U)'").map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['Q', 'R++', 'D--', 'y', '(R U', 'R U)', '[R, U, F]']) expect(() => parseSequence(bad), bad).toThrow();
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let face = 0; face < 12; face++) {
      for (const k of [-2, -1, 1, 2]) expect(parseSequence(formatMove({ face, k }))).toEqual([{ face, k }]);
    }
  });

  it('undoes and redoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = KilominxState.solved();
    for (const m of parseSequence("R U F' DBL2 BR2' D")) {
      h.push(m);
      s.apply(m);
    }
    const end = signature(s);
    for (let m = h.undo(); m; m = h.undo()) s.apply(m);
    expect(signature(s)).toBe(signature(KilominxState.solved()));
    for (let m = h.redo(); m; m = h.redo()) s.apply(m);
    expect(signature(s)).toBe(end);
  });
});

describe('panel examples', () => {
  const example = (name: string) => parseSequence(EXAMPLES.find((e) => e.name === name)!.text);

  it('do what they say', () => {
    const sexy = example('Sexy move');
    const s = KilominxState.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(example('Sexy ×6')).isSolved()).toBe(true);
    // two neighbouring faces' commutator disturbs 4 corners and 3 edges, none of the centres
    expect(disturbed(run(example('Commutator')))).toEqual([4, 3, 0]);
    expect(run(example('Sune')).wrongStickers()).toBe(11);
  });
});

describe('scramble', () => {
  it('is lines of random face turns with none wasted', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines).toHaveLength(5);
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    for (let seed = 1; seed <= 50; seed++) {
      const all = scrambleMoves(seeded(seed));
      all.forEach((m, i) => {
        expect([-2, -1, 1, 2]).toContain(m.k);
        if (i > 0) expect(m.face).not.toBe(all[i - 1].face);
        if (i > 1 && !adjacent(m.face, all[i - 1].face)) expect(m.face).not.toBe(all[i - 2].face);
      });
    }
  });

  it('is deterministic for a seed, replays from its text, and undoes to solved', () => {
    const a = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(a);
    const replay = run(parseSequence(a.map(formatMove).join(' ')));
    expect(signature(replay)).toBe(signature(run(a)));
    for (const m of invertSequence(a)) replay.apply(m);
    expect(signature(replay)).toBe(signature(KilominxState.solved()));
  });

  it('mixes: most corners leave home and most stickers their face', () => {
    let wrong = 0;
    let moved = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 100;
      moved += disturbed(s)[0] / COUNT.corner / 100;
    }
    expect(wrong).toBeGreaterThan(0.76);
    expect(moved).toBeGreaterThan(0.9);
  });
});
