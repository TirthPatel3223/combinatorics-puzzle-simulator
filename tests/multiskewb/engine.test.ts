import { describe, expect, it } from 'vitest';
import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec, normalize } from '../../src/puzzle/vec';
import { CUT, FACE_IDS, type FaceId, INNER_ANGLE_DEG, TIMING } from '../../src/multiskewb/config';
import { CORNERS, FACE_NORMAL, type Move, faceOfNormal, invertMove, moveRotation } from '../../src/multiskewb/geometry';
import { EXAMPLES, formatMove, invertSequence, parseSequence } from '../../src/multiskewb/notation';
import { cornerFor } from '../../src/multiskewb/pick';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, SHAPES, STICKER_COUNT, rotatedCaps } from '../../src/multiskewb/pieces';
import { scrambleMoves } from '../../src/multiskewb/scramble';
import { MultiSkewbState } from '../../src/multiskewb/state';

const ALL_MOVES: Move[] = CORNERS.flatMap((_, corner) => [
  { corner, dir: 1 },
  { corner, dir: -1 },
]);

const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

const apply = (state: MultiSkewbState, moves: readonly Move[]) => {
  for (const m of moves) state.apply(m);
  return state;
};

/** The pieces that are not in their solved pose. */
const displaced = (state: MultiSkewbState) =>
  PIECES.map((p, i) => ({ kind: p.kind, i })).filter(({ i }) => state.pose(i).some((v, k) => v !== (k % 4 === 0 ? 1 : 0)));

const tally = (kinds: readonly string[]) =>
  Object.fromEntries(PIECE_KINDS.map((k) => [k, kinds.filter((x) => x === k).length]).filter(([, n]) => n));

/** The cuts that a point of the shell, and a direction on the ball, lie beyond. */
const shellCaps = (p: Vec3) => CORNERS.map((c, k) => (dot(c.vertex, p) > CUT ? k : -1)).filter((k) => k >= 0);
const ballCaps = (d: Vec3) => {
  const limit = Math.cos((INNER_ANGLE_DEG * Math.PI) / 180);
  return CORNERS.map((c, k) => (dot(normalize(c.vertex), d) > limit ? k : -1)).filter((k) => k >= 0);
};

describe('Multi-Skewb pieces', () => {
  it('is the 59 pieces of the museum entry: core, 8 + 12 + 24 + 6 + 8', () => {
    expect(PIECE_COUNT).toBe(59);
    for (const k of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === k)).toHaveLength(COUNT[k]);
    expect(new Set(PIECES.map((p) => p.caps.join())).size).toBe(59);
    expect(STICKER_COUNT).toBe(132);
    expect(PIECES[0].kind).toBe('core');
  });

  it('is exactly the set of cells that the eight cuts make', () => {
    const rng = seeded(1);
    const found = { shell: new Set<string>(), ball: new Set<string>() };
    for (let n = 0; n < 40000; n++) {
      // a point of the cube's surface
      const p: [number, number, number] = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      p[n % 3] = n % 6 < 3 ? 1 : -1;
      found.shell.add(shellCaps(p).join());
      let d: Vec3;
      do d = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      while (dot(d, d) > 1);
      found.ball.add(ballCaps(normalize(d)).join());
    }
    const kinds = (set: Set<string>) =>
      tally([...set].map((key) => PIECES.find((p) => p.caps.join() === key)?.kind ?? 'unknown'));
    expect(kinds(found.shell)).toEqual({ edge: 12, bar: 24, centre: 6, corner: 8 });
    expect(kinds(found.ball)).toEqual({ core: 1, ballCorner: 8, edge: 12 });
  });

  it('shows 13 stickers on each face of the shell and 9 on the ball under each window', () => {
    for (const face of FACE_IDS) {
      const slots = PIECES.flatMap((p) => p.colors.map((c, k) => ({ c, layer: SHAPES[p.kind].stickers[k].layer })));
      expect(slots.filter((s) => s.c === face && s.layer === 'shell')).toHaveLength(13);
      expect(slots.filter((s) => s.c === face && s.layer === 'ball')).toHaveLength(9);
    }
  });
});

describe('Multi-Skewb turns', () => {
  it('carries 20 pieces with every turn: 1 ball corner, 3 edges, 9 bars, 3 centres, 4 corners', () => {
    const state = apply(MultiSkewbState.solved(), scrambleMoves(seeded(2)));
    for (let corner = 0; corner < 8; corner++) {
      const kinds = state.members(corner).map((i) => PIECES[i].kind);
      expect(tally(kinds)).toEqual({ ballCorner: 1, edge: 3, bar: 9, centre: 3, corner: 4 });
    }
  });

  it('never moves the core', () => {
    const state = apply(MultiSkewbState.solved(), scrambleMoves(seeded(3), 200));
    expect(state.caps(0)).toEqual([]);
    expect(state.pose(0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('keeps each piece with the corners whose layer it lies in', () => {
    // Turning the points of a piece lands them in the cells that its new corners describe.
    const rng = seeded(4);
    for (let n = 0; n < 3000; n++) {
      const p: [number, number, number] = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      p[n % 3] = n % 6 < 3 ? 1 : -1;
      const move = ALL_MOVES[n % 16];
      const caps = shellCaps(p);
      if (!caps.includes(move.corner)) continue;
      expect(shellCaps(mat3Vec(moveRotation(move), p))).toEqual(rotatedCaps(caps, moveRotation(move)));
      const d = normalize(p);
      const inner = ballCaps(d);
      if (inner.includes(move.corner)) {
        expect(ballCaps(mat3Vec(moveRotation(move), d))).toEqual(rotatedCaps(inner, moveRotation(move)));
      }
    }
  });

  it('has turns of order 3 that are never blocked, and undoes any sequence', () => {
    for (const move of ALL_MOVES) {
      const state = MultiSkewbState.solved();
      state.apply(move);
      expect(state.isSolved()).toBe(false);
      apply(state, [move, move]);
      expect(state.isSolved()).toBe(true);
      apply(state, [move, invertMove(move)]);
      expect(state.isSolved()).toBe(true);
    }
    const moves = scrambleMoves(seeded(5), 300);
    const state = apply(MultiSkewbState.solved(), moves);
    expect(state.isSolved()).toBe(false);
    expect(apply(state, invertSequence(moves)).isSolved()).toBe(true);
  });

  it('turns clockwise as seen from the corner: UFR takes the top face to the right', () => {
    const m = moveRotation({ corner: 0, dir: 1 });
    expect(faceOfNormal(mat3Vec(m, FACE_NORMAL.U))).toBe('R');
    expect(faceOfNormal(mat3Vec(m, FACE_NORMAL.R))).toBe('F');
    expect(faceOfNormal(mat3Vec(m, FACE_NORMAL.F))).toBe('U');
  });

  it('turns a middle slice as the real puzzle does (museum photo "after one turn")', () => {
    // UFR and DBL' turn both tips of one axis by the same rotation; turning the whole puzzle back by
    // it leaves the tips where they were and the middle slice (with the core) turned instead.
    const [first, second] = parseSequence("UFR DBL'");
    expect(moveRotation(first)).toEqual(moveRotation(second));
    const state = apply(MultiSkewbState.solved(), [first, second]);
    const back = mat3Transpose(moveRotation(first));

    const stickers = PIECES.flatMap((piece, i) =>
      piece.colors.map((color, k) => {
        const slot = SHAPES[piece.kind].stickers[k];
        const placed = mat3Vec(back, mat3Vec(state.pose(i) as Mat3, FACE_NORMAL[color]));
        return { face: faceOfNormal(placed), color, kind: piece.kind, layer: slot.layer };
      }),
    );
    for (const face of FACE_IDS) {
      const on = (layer: 'shell' | 'ball') => stickers.filter((s) => s.face === face && s.layer === layer);
      // Shell: one bar and the two small triangles at its ends change.
      const shell = on('shell').filter((s) => s.color !== face);
      expect(tally(shell.map((s) => s.kind))).toEqual({ edge: 2, bar: 1 });
      // Under the window: six of nine change, all to one colour; a ball corner and its two edges stay.
      const changed = on('ball').filter((s) => s.color !== face);
      expect(tally(changed.map((s) => s.kind))).toEqual({ core: 1, ballCorner: 3, edge: 2 });
      expect(new Set(changed.map((s) => s.color)).size).toBe(1);
      expect(tally(on('ball').filter((s) => s.color === face).map((s) => s.kind))).toEqual({ ballCorner: 1, edge: 2 });
    }
  });

  it('offers algorithms that change what their names say', () => {
    const changes = EXAMPLES.map((e) => {
      const state = apply(MultiSkewbState.solved(), parseSequence(e.text));
      return tally(displaced(state).map((d) => d.kind));
    });
    expect(changes[0]).toMatchInlineSnapshot(`
      {
        "bar": 10,
        "centre": 4,
        "corner": 4,
        "edge": 3,
      }
    `);
    expect(changes[1]).toMatchInlineSnapshot(`
      {
        "bar": 6,
        "centre": 3,
        "corner": 4,
      }
    `);
    expect(changes[2]).toMatchInlineSnapshot(`
      {
        "ballCorner": 2,
        "bar": 18,
        "centre": 6,
        "corner": 8,
        "edge": 6,
      }
    `);
  });
});

describe('Multi-Skewb notation', () => {
  it('round-trips every turn', () => {
    for (const move of ALL_MOVES) expect(parseSequence(formatMove(move))).toEqual([move]);
  });

  it('reads counts, groups and commutators', () => {
    expect(parseSequence('UFR2')).toEqual(parseSequence("UFR'"));
    expect(parseSequence('ufr3')).toEqual([]);
    expect(parseSequence('rfu')).toEqual(parseSequence('UFR'));
    expect(parseSequence('(UFR UBL)2')).toEqual(parseSequence('UFR UBL UFR UBL'));
    expect(parseSequence("(UFR UBL)'")).toEqual(parseSequence("UBL' UFR'"));
    expect(parseSequence('[UFR, UBL]')).toEqual(parseSequence("UFR UBL UFR' UBL'"));
  });

  it('rejects what it does not understand', () => {
    for (const bad of ['UDF', 'UF', 'X', '(UFR', '[UFR, UBL', 'UFR)']) expect(() => parseSequence(bad), bad).toThrow();
  });
});

describe('Multi-Skewb clicks and scrambles', () => {
  it('turns the nearest corner that carries the clicked piece, and nothing for the core', () => {
    const state = MultiSkewbState.solved();
    expect(cornerFor(state, 0, [0, 0, 0.65])).toBeNull();
    PIECES.forEach((p, i) => {
      if (!p.caps.length) return;
      const near = p.caps[p.caps.length - 1];
      const hit = CORNERS[near].vertex.map((v) => v * 0.9) as unknown as Vec3;
      expect(cornerFor(state, i, hit)).toBe(near);
    });
  });

  it('scrambles with listed turns, never one corner twice running, and moves every face', () => {
    const moves = scrambleMoves(seeded(6));
    expect(moves).toHaveLength(TIMING.scrambleTurns);
    moves.forEach((m, i) => i && expect(m.corner).not.toBe(moves[i - 1].corner));
    expect(apply(MultiSkewbState.solved(), moves).wrongStickers()).toBeGreaterThan(60);
  });

  it('names its faces in the standard scheme', () => {
    const corners = CORNERS.map((c) => c.name.split('') as FaceId[]);
    for (const [i, names] of corners.entries()) {
      for (const f of names) expect(dot(FACE_NORMAL[f], CORNERS[i].vertex)).toBe(1);
    }
  });
});
