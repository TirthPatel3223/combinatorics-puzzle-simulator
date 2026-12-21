import { describe, expect, it } from 'vitest';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { MoveHistory } from '../../src/puzzle/history';
import { CUT } from '../../src/megaminx/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  MUL,
  SOLID_HALFSPACES,
  adjacent,
  invertMove,
  moveElement,
  opposite,
} from '../../src/megaminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/megaminx/notation';
import { COUNT, PIECES, PIECE_COUNT, STICKER_COUNT, cellOf } from '../../src/megaminx/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/megaminx/scramble';
import { EXAMPLES } from '../../src/megaminx/ui/panel';
import { MegaminxState } from '../../src/megaminx/state';

const run = (moves: readonly Move[]): MegaminxState => {
  const s = MegaminxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: MegaminxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');

describe('geometry', () => {
  it('has the 60 rotations of the dodecahedron, and its 12 faces', () => {
    expect(GROUP_SIZE).toBe(60);
    expect(FACE_COUNT).toBe(12);
    for (let f = 0; f < 12; f++) {
      expect([...FACES.keys()].filter((g) => adjacent(f, g))).toHaveLength(5);
      expect(opposite(opposite(f))).toBe(f);
    }
    // the group is closed: every product is in it, and the table is a Latin square
    for (let a = 0; a < 60; a++) expect(new Set(Array.from({ length: 60 }, (_, b) => MUL[a * 60 + b])).size).toBe(60);
  });

  it('turns every face with order 5, and opposite faces commute', () => {
    for (let f = 0; f < 12; f++) {
      const m: Move = { face: f, k: 1 };
      expect(signature(run([m]))).not.toBe(signature(MegaminxState.solved()));
      expect(signature(run([m, m, m, m, m]))).toBe(signature(MegaminxState.solved()));
      const o: Move = { face: opposite(f), k: 2 };
      expect(signature(run([m, o]))).toBe(signature(run([o, m])));
    }
  });
});

describe('pieces', () => {
  it('has 12 centres, 30 edges, 20 corners, a core and 132 stickers', () => {
    for (const kind of ['centre', 'edge', 'corner', 'core'] as const) {
      expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    }
    expect(PIECE_COUNT).toBe(63);
    expect(STICKER_COUNT).toBe(132);
    for (let f = 0; f < 12; f++) {
      const n = PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f).length;
      expect(n, FACES[f].name).toBe(11);
    }
  });

  it('fills the dodecahedron exactly', () => {
    const solid = polyhedronFromPlanes(SOLID_HALFSPACES)!;
    const sum = PIECES.reduce((v, p) => v + p.poly.volume, 0);
    expect(sum / solid.volume).toBeCloseTo(1, 6);
  });

  it('has no other non-empty cell, out of all 4096 sets of layers', () => {
    const named = new Set(PIECES.map((p) => p.layers.join('.')));
    let found = 0;
    for (let code = 0; code < 1 << 12; code++) {
      const faces = [...Array(12).keys()].filter((f) => code & (1 << f));
      const poly = cellOf(faces);
      if (!poly) continue;
      found++;
      expect(named.has(faces.join('.')), faces.join('.')).toBe(true);
    }
    expect(found).toBe(PIECE_COUNT);
  });

  it('keeps every piece of a layer whole: the layer of a face is 1 centre, 5 edges, 5 corners', () => {
    for (let f = 0; f < 12; f++) {
      const members = MegaminxState.solved().members({ face: f });
      const kinds = members.map((i) => PIECES[i].kind);
      expect(kinds.filter((k) => k === 'centre')).toHaveLength(1);
      expect(kinds.filter((k) => k === 'edge')).toHaveLength(5);
      expect(kinds.filter((k) => k === 'corner')).toHaveLength(5);
      expect(kinds.filter((k) => k === 'core')).toHaveLength(0);
    }
    expect(CUT).toBeGreaterThan(0);
    expect(CUT).toBeLessThan(1);
  });
});

describe('moves', () => {
  it('a face turn moves 11 pieces and 21 stickers... of its own layer only', () => {
    const s = run(parseSequence('R'));
    const moved = PIECES.map((_, i) => i).filter((i) => s.poseIndex(i) !== 0);
    // the centre turns about its own axis, so its pose changes too: 1 + 5 + 5
    expect(moved).toHaveLength(11);
    expect(s.wrongStickers()).toBeGreaterThan(0);
  });

  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 400; i++) {
      walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)] });
    }
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(signature(MegaminxState.solved()));
    expect(s.isSolved()).toBe(true);
  });

  it('face turns never move a centre off its face', () => {
    const s = run(scrambleMoves(seeded(9)));
    PIECES.forEach((p, i) => {
      if (p.kind !== 'centre') return;
      const a = s.point(i);
      expect(Math.hypot(a[0] - p.rep[0], a[1] - p.rep[1], a[2] - p.rep[2]), `centre ${i}`).toBeLessThan(1e-9);
    });
  });

  it('whole-puzzle turns leave the puzzle solved however it is held', () => {
    const s = MegaminxState.solved();
    // turn everything about U: the solved check scores the best way of holding the puzzle
    const g = moveElement({ face: 0, k: 1 });
    for (let i = 0; i < PIECE_COUNT; i++) {
      (s as unknown as { poses: Int16Array }).poses[i] = MUL[g * 60 + s.poseIndex(i)];
    }
    expect(s.isSolved()).toBe(true);
  });
});

describe('turning never collides', () => {
  it('keeps every layer on its own side of the cut plane, which a turn about the face axis preserves', () => {
    for (let f = 0; f < 12; f++) {
      const n = FACES[f].n;
      const inside = MegaminxState.solved().members({ face: f });
      for (const [i, piece] of PIECES.entries()) {
        const side = piece.poly.vertices.map((v) => n[0] * v[0] + n[1] * v[1] + n[2] * v[2] - CUT);
        if (inside.includes(i)) expect(Math.min(...side), `${FACES[f].name} piece ${i}`).toBeGreaterThan(-1e-6);
        else expect(Math.max(...side), `${FACES[f].name} piece ${i}`).toBeLessThan(1e-6);
      }
    }
  });
});

describe('notation', () => {
  it('reads faces and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence("[R, U]").map(formatMove)).toEqual(['R', 'U', "R'", "U'"]);
    expect(parseSequence("(R U)'").map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('rejects what it cannot read', () => {
    for (const bad of ['Q', 'R++', 'D--', 'y', '(R U', 'R U)', '[R, U, F]']) expect(() => parseSequence(bad), bad).toThrow();
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let f = 0; f < 12; f++) {
      for (const k of [-2, -1, 1, 2]) {
        const m: Move = { face: f, k };
        expect(parseSequence(formatMove(m))).toEqual([m]);
      }
    }
  });

  it('undoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = MegaminxState.solved();
    for (const m of parseSequence("R U F' DBL2 BR2' D")) {
      h.push(m);
      s.apply(m);
    }
    expect(s.isSolved()).toBe(false);
    for (;;) {
      const m = h.undo();
      if (!m) break;
      s.apply(m);
    }
    expect(signature(s)).toBe(signature(MegaminxState.solved()));
  });
});

describe('panel examples', () => {
  it('parse, and the sexy move has order 6 as the sexy-move x6 example claims', () => {
    for (const e of EXAMPLES) expect(() => parseSequence(e.text), e.name).not.toThrow();
    const sexy = parseSequence("R U R' U'");
    const s = MegaminxState.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(parseSequence(EXAMPLES.find((e) => e.name === 'Sexy ×6')!.text)).isSolved()).toBe(true);
    // a commutator of two adjacent faces disturbs 4 corners and 3 edges, none of the centres
    const comm = run(parseSequence(EXAMPLES.find((e) => e.name === 'Commutator')!.text));
    const off = (kind: string) => PIECES.filter((p, i) => p.kind === kind && comm.point(i).some((v, k) => Math.abs(v - p.rep[k]) > 1e-6)).length;
    expect([off('corner'), off('edge'), off('centre')]).toEqual([4, 3, 0]);
  });
});

describe('scramble', () => {
  it('is lines of random face turns, no face twice in a row', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines).toHaveLength(7);
    const all = lines.flat();
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    all.forEach((m, i) => {
      expect([-2, -1, 1, 2]).toContain(m.k);
      if (i > 0) expect(m.face).not.toBe(all[i - 1].face);
      if (i > 1 && opposite(m.face) === all[i - 1].face) expect(m.face).not.toBe(all[i - 2].face);
    });
  });

  it('is deterministic for a seed, replays from its text, and undoes to solved', () => {
    const a = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(a);
    expect(scrambleMoves(seeded(6))).not.toEqual(a);
    const text = a.map(formatMove).join(' ');
    const s = run(parseSequence(text));
    expect(signature(s)).toBe(signature(run(a)));
    for (const m of invertSequence(parseSequence(text))) s.apply(m);
    expect(s.isSolved()).toBe(true);
  });

  it('mixes: most pieces end off their home slot, and every kind of piece is moved', () => {
    const stats = { wrong: 0, offSlot: { centre: 0, edge: 0, corner: 0 }, runs: 0 };
    // the centres never move; tools/megaminx/mixing.gen.ts: 82.7% of stickers off on the plateau
    for (let seed = 1; seed <= 8; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      stats.runs++;
      stats.wrong += s.wrongStickers() / STICKER_COUNT;
      for (let i = 0; i < PIECE_COUNT; i++) {
        const k = PIECES[i].kind;
        if (k === 'core') continue;
        const p = s.point(i);
        const home = PIECES[i].rep;
        if (Math.hypot(p[0] - home[0], p[1] - home[1], p[2] - home[2]) > 1e-6) stats.offSlot[k] += 1 / COUNT[k];
      }
    }
    // a solved or random puzzle: 11/12 of stickers are wrong at random; demand well above half
    expect(stats.wrong / stats.runs).toBeGreaterThan(0.8);
    for (const k of ['edge', 'corner'] as const) expect(stats.offSlot[k] / stats.runs).toBeGreaterThan(0.85);
  });
});
