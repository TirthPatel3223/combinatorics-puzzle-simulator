import { describe, expect, it } from 'vitest';
import { PUZZLE_INFO } from '../../src/andromeda/config';
import { AXES, AXIS_NAMES, FACE_NORMAL, axisIndex } from '../../src/andromeda/geometry';
import { parseSequence, resolveMove } from '../../src/andromeda/notation';
import { axisAt, hitPiece } from '../../src/andromeda/pick';
import { PIECES, SHAPES, faceOfNormal } from '../../src/andromeda/pieces';
import { MIN_FREE_AXES, generateScramble, petalsAway } from '../../src/andromeda/scramble';
import { AndromedaModel, AndromedaState, invertTurn } from '../../src/andromeda/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';

const model = new AndromedaModel();

describe('scramble', () => {
  it('plays back from its own text and undoes to solved', () => {
    const { turns, text } = generateScramble(model, mulberry32(11));

    const replay = AndromedaState.solved(model);
    for (const move of parseSequence(text)) replay.apply(resolveMove(replay, move)!);
    const direct = AndromedaState.solved(model);
    for (const t of turns) direct.apply(t);
    expect(replay.pose).toEqual(direct.pose);
    expect(direct.isSolved()).toBe(false);

    for (const t of [...turns].reverse()) direct.apply(invertTurn(t));
    expect(direct.isSolved()).toBe(true);
  });

  it('mixes in cube shape first, then jumbles the whole puzzle', () => {
    for (const seed of [1, 2, 3]) {
      const { turns, mixed } = generateScramble(model, mulberry32(seed));
      const state = AndromedaState.solved(model);
      for (const t of turns.slice(0, mixed)) state.apply(t, false);
      expect(state.isCubeShape()).toBe(true);
      expect(state.freeAxes().length).toBe(PUZZLE_INFO.axes);

      for (const t of turns.slice(mixed)) state.apply(t);
      expect(state.isCubeShape()).toBe(false);
      expect(state.freeAxes().length).toBeGreaterThanOrEqual(MIN_FREE_AXES);
      expect(new Set(turns.map((t) => t.axis)).size).toBe(PUZZLE_INFO.axes);
      const solved = AndromedaState.solved(model);
      expect(state.pose.filter((p, i) => p !== solved.pose[i]).length).toBeGreaterThan(80);
      expect(petalsAway(state)).toBeGreaterThanOrEqual(4);
    }
  });

  it('is repeatable from the same random numbers', () => {
    expect(generateScramble(model, mulberry32(5)).text).toBe(generateScramble(model, mulberry32(5)).text);
  });

  it('matches the stated piece count', () => {
    expect(PIECES.length).toBe(PUZZLE_INFO.movingPieces);
    expect(AXES.length).toBe(PUZZLE_INFO.axes);
  });
});

describe('published sequences', () => {
  const play = (text: string) => {
    const state = AndromedaState.solved(model);
    for (const move of parseSequence(text)) state.apply(resolveMove(state, move)!);
    return state;
  };

  /**
   * The petal cycles of PeteTheGeek196's notes, each with the faces it says the petals travel round.
   * In five of the six one stop-3 turn has its prime the wrong way round; these are the corrected
   * forms, and each gives exactly the cycle the notes draw.
   */
  it.each([
    ["Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl", 'ULF'],
    ["Ubl Fdl' Luf3 Lub2 Luf3' Fdl Lub2' Ubl'", 'FLU'],
    ["Bul2 Fdl' Luf3 Lub3' Luf3' Fdl Lub3 Bul2'", 'FLB'],
    ["Bul2 Fdl' Lub3' Luf3 Lub3 Bul2' Luf3' Fdl", 'BLF'],
    ["Bdr' Fur2 Rub3 Ruf3' Rub3' Bdr Ruf3 Fur2'", 'BRF'],
    ["Bdr' Fur2 Ruf3' Rub3 Ruf3 Fur2' Rub3' Bdr", 'FRB'],
  ])('%s cycles %s', (text, cycle) => {
    const state = play(text);
    expect(state.isCubeShape()).toBe(true);
    expect(state.freeAxes().length).toBe(PUZZLE_INFO.axes);
    const goes: Record<string, string> = {};
    const solved = AndromedaState.solved(model);
    PIECES.forEach((p, i) => {
      if (SHAPES[p.shape].kind !== 'leaf' || state.pose[i] === solved.pose[i]) return;
      const face = FACE_NORMAL[SHAPES[p.shape].faces[0]];
      goes[p.stickers[0].color] = faceOfNormal(mat3Vec(state.matrix(i), face))!;
    });
    expect(goes).toEqual({ [cycle[0]]: cycle[1], [cycle[1]]: cycle[2], [cycle[2]]: cycle[0] });
  });

  it.each([
    "(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'",
    "Ufr (Ufl' Ful Ufl Ful') Ufr' (Ful Ufl' Ful' Ufl)",
    "(Ufr Fur' Ufr' Fur) Ful (Fur' Ufr Fur Ufr') Ful'",
    "Ful (Ufr Fur' Ufr' Fur) Ful' (Fur' Ufr Fur Ufr')",
    "[Ufl' Ful Ufl Ful'] X 2 Ufr [Ful Ufl' Ful' Ufl] X 2 Ufr'",
    "Ufr [Ufl' Ful Ufl Ful'] X 2 Ufr' [Ful Ufl' Ful' Ufl] X 2",
  ])('plays the corner sequence %s', (text) => {
    expect(play(text).freeAxes().length).toBe(PUZZLE_INFO.axes);
  });

  /**
   * Turns read frame by frame from zergosaur's videos of another simulator, by matching each frame
   * against this model: tools/andromeda/match.gen.ts. The last turn of the two scramble moves is not
   * filmed; it is the one that restores the cube shape.
   */
  it.each([
    ['petal 3-cycle', "Ldf Ufr' Fdl2 Ful3 Fdl2' Ful3' Ldf' Ufr"],
    ['petals out', "Ful2 Ufl2' Ful2' Ufl2"],
    ['edge cycle 1', "Luf' Ufl Luf Ufl'"],
    ['edge cycle 2', "Luf' Ful2' Luf Ful2"],
    ['corner cycle', "Luf' Ufl Luf Ufl' Lub Ufl Luf' Ufl' Luf Lub'"],
    ['corner twist', "Luf' Ufl Luf Ufl' Luf' Ufl Luf Ufl' Lub Ufl Luf' Ufl' Luf Ufl Luf' Ufl' Luf Lub'"],
    ['scramble move 1', "Luf' Ruf' Ful2 Ufr2 Ful2' Ufr2' Ruf Luf"],
    ['scramble move 2', "Ldf2' Ufr3' Luf3 Ufl2 Luf3' Ufl2' Ufr3 Ldf2"],
  ])('plays the filmed %s', (_, text) => {
    expect(() => play(text)).not.toThrow();
  });
});

describe('picking', () => {
  const state = () => AndromedaState.solved(model);
  /** A ray straight into the F face at (x, y). */
  const into = (x: number, y: number) => hitPiece(state(), [x, y, 5], [0, 0, -1]);

  it('finds the piece under the pointer on a face', () => {
    const corner = into(0.9, 0.9)!;
    expect(SHAPES[PIECES[corner.piece].shape].kind).toBe('corner');
    expect(corner.point[2]).toBeCloseTo(1, 9);
    expect(into(1.2, 0)).toBeNull();
  });

  it('turns the cap the click is deepest in', () => {
    // Just inside the F face above and right of centre: the front-up-right cap.
    const hit = into(0.45, 0.25)!;
    expect(AXIS_NAMES[axisAt(state(), hit)!]).toBe('Fur');
    // The corner belongs to three caps; clicking it from each face picks that face's cap.
    const from = (p: Vec3, d: Vec3) => AXIS_NAMES[axisAt(state(), hitPiece(state(), p, d)!)!];
    expect(from([0.75, 0.75, 5], [0, 0, -1])).toBe('Fur');
    expect(from([0.75, 5, 0.75], [0, -1, 0])).toBe('Ufr');
    expect(from([5, 0.75, 0.75], [-1, 0, 0])).toBe('Ruf');
  });

  it('only offers axes that carry the piece', () => {
    const s = state();
    for (const name of AXIS_NAMES) {
      const a = AXES[axisIndex(name)];
      const hit = hitPiece(s, [a[0] * 4, a[1] * 4, a[2] * 4], [-a[0], -a[1], -a[2]])!;
      expect(s.members(axisAt(s, hit)!)).toContain(hit.piece);
    }
  });
});
