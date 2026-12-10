import { beforeAll, describe, expect, it } from 'vitest';
import { AXES, AXIS_COUNT, AXIS_NAMES, NEIGHBOURS, axisIndex } from '../../src/andromeda/geometry';
import { formatMove, nameTurn, parseSequence, playSequence, resolveMove } from '../../src/andromeda/notation';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { AndromedaModel, AndromedaState, type Turn, invertTurn } from '../../src/andromeda/state';
import { dot } from '../../src/puzzle/vec';

const model = new AndromedaModel();
let solved: AndromedaState;
beforeAll(() => {
  solved = AndromedaState.solved(model);
});

const degrees = (r: number) => (Math.abs(r) * 180) / Math.PI;

/** Which pieces are not where the solved cube has them, by shape. */
function movedShapes(state: AndromedaState): Record<string, number> {
  const out: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    if (state.pose[i] === solved.pose[i]) return;
    const kind = SHAPES[p.shape].kind;
    out[kind] = (out[kind] ?? 0) + 1;
  });
  return out;
}

function play(text: string): AndromedaState {
  const state = AndromedaState.solved(model);
  const failed = playSequence(state, parseSequence(text));
  expect(failed, `move ${failed + 1} of "${text}" is not available`).toBe(-1);
  return state;
}

describe('geometry', () => {
  it('has 24 distinct axes, each with 5 neighbours 43.69 degrees away', () => {
    expect(new Set(AXIS_NAMES).size).toBe(24);
    expect(AXES.length).toBe(24);
    for (let i = 0; i < AXIS_COUNT; i++) {
      expect(NEIGHBOURS[i].length).toBe(5);
      for (const j of NEIGHBOURS[i]) expect((Math.acos(dot(AXES[i], AXES[j])) * 180) / Math.PI).toBeCloseTo(43.691, 2);
    }
  });

  it('is chiral: the mirror image of an axis is not an axis', () => {
    const [x, y, z] = AXES[0];
    expect(AXES.some((a) => Math.hypot(a[0] + x, a[1] - y, a[2] - z) < 1e-6)).toBe(false);
  });
});

describe('pieces', () => {
  it('counts 116 moving pieces and 192 stickers, 32 on each face', () => {
    const count = (kind: string) => PIECES.filter((p) => SHAPES[p.shape].kind === kind).length;
    expect([count('corner'), count('wing'), count('midge'), count('wedge'), count('petal'), count('leaf')]).toEqual([8, 24, 12, 24, 24, 24]);
    expect(PIECES.length).toBe(116);
    const perFace: Record<string, number> = {};
    for (const p of PIECES) for (const s of p.stickers) perFace[s.color] = (perFace[s.color] ?? 0) + 1;
    expect(perFace).toEqual({ U: 32, D: 32, F: 32, B: 32, R: 32, L: 32 });
  });

  it('turns 10 pieces with each axis, and the pieces lie where their shape says', () => {
    for (let j = 0; j < AXIS_COUNT; j++) {
      const members = solved.members(j);
      expect(members.length).toBe(10);
      expect(members).toEqual(PIECES.map((p, i) => (p.homeMask & (1 << j) ? i : -1)).filter((i) => i >= 0));
    }
    PIECES.forEach((p, i) => expect(model.sidesOf(p.shape, solved.pose[i]).inMask).toBe(p.homeMask));
  });
});

describe('turns', () => {
  it('lets every axis turn on the solved cube, to 8 other places', () => {
    expect(solved.freeAxes().length).toBe(24);
    for (let j = 0; j < AXIS_COUNT; j++) {
      const stops = solved.stops(j, 1);
      expect(stops.map((s) => degrees(s.angle).toFixed(2))).toEqual(['65.19', '99.25', '130.38', '164.44', '195.56', '229.62', '260.75', '294.81']);
      expect(stops.map((s) => s.unlocks.length)).toEqual([4, 1, 3, 2, 2, 3, 1, 4]);
      expect(solved.stops(j, -1).map((s) => degrees(s.angle).toFixed(2))).toEqual(stops.map((s) => degrees(s.angle).toFixed(2)));
    }
  });

  it('jumbles: after a turn, some neighbours are blocked', () => {
    const state = play('Ufr');
    expect(state.isCubeShape()).toBe(false);
    expect(state.canTurn(axisIndex('Ufr'))).toBe(true);
    const blocked = NEIGHBOURS[axisIndex('Ufr')].filter((j) => !state.canTurn(j));
    expect(blocked.length).toBeGreaterThan(0);
    expect(state.stops(blocked[0], 1)).toEqual([]);
    expect(() => state.apply({ ...solved.stops(blocked[0], 1)[0] })).toThrow(/blocked/);
  });

  it('undoes a turn, and stepping through all nine positions of an axis comes home', () => {
    const state = play("Fur2 Fur2'");
    expect(state.pose).toEqual(solved.pose);
    const round = AndromedaState.solved(model);
    for (let i = 0; i < 9; i++) round.apply(round.stops(axisIndex('Fur'), 1)[0]);
    expect(round.pose).toEqual(solved.pose);
  });

  it('keeps exact positions over a long random walk and back', () => {
    const state = AndromedaState.solved(model);
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const turns: Turn[] = [];
    for (let i = 0; i < 250; i++) {
      const free = state.freeAxes();
      expect(free.length).toBeGreaterThan(0);
      const stops = state.stops(free[Math.floor(rnd() * free.length)], 1);
      const turn = stops[Math.floor(rnd() * stops.length)];
      state.apply(turn);
      turns.push(turn);
    }
    expect(state.isSolved()).toBe(false);
    for (const t of turns.reverse()) state.apply(invertTurn(t));
    expect(state.pose).toEqual(solved.pose);
    expect(state.isSolved()).toBe(true);
  });
});

describe('notation', () => {
  it('reads groups and repeats', () => {
    const text = (s: string) => parseSequence(s).map(formatMove).join(' ');
    expect(text("[Ufl' Ful] X 2 Ufr2")).toBe("Ufl' Ful Ufl' Ful Ufr2");
    expect(text("(Ufr Ful2')' Fur*")).toBe("Ful2 Ufr' Fur*");
    expect(() => parseSequence('Uxx')).toThrow();
    expect(() => parseSequence('(Ufr')).toThrow();
  });

  it('numbers the stops where two or more neighbours line up, and stars the others', () => {
    const f = (m: string) => degrees(resolveMove(solved, parseSequence(m)[0])!.angle).toFixed(2);
    expect([f('Ufr'), f('Ufr2'), f('Ufr3'), f('Ufr*'), f("Ufr3'")]).toEqual(['65.19', '130.38', '164.44', '99.25', '164.44']);
    for (const t of solved.stops(axisIndex('Rub'), 1)) {
      const name = formatMove(nameTurn(solved, t));
      const back = resolveMove(solved, parseSequence(name)[0])!;
      expect(Math.cos(back.angle - t.angle)).toBeCloseTo(1, 9);
    }
  });
});

/**
 * Sequences shown on screen in PeteTheGeek196's videos "Andromeda Cube Companion" (algorithms) and
 * "Solve: Andromeda Cube" (parts of a solve). A wrong axis, cut size, handedness or stop table makes
 * some move impossible or leaves the puzzle out of shape.
 */
describe('filmed sequences', () => {
  it.each([
    ["(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'", { corner: 1, wedge: 2 }],
    ["Ufr (Ufl' Ful Ufl Ful') Ufr' (Ful Ufl' Ful' Ufl)", { corner: 1, wedge: 2 }],
    ["(Ufr Fur' Ufr' Fur) Ful (Fur' Ufr Fur Ufr') Ful'", { corner: 1, wedge: 2 }],
    ["Ful (Ufr Fur' Ufr' Fur) Ful' (Fur' Ufr Fur Ufr')", { corner: 1, wedge: 2 }],
    ["[Ufl' Ful Ufl Ful'] X 2 Ufr [Ful Ufl' Ful' Ufl] X 2 Ufr'", { wedge: 2 }],
    ["Ufr [Ufl' Ful Ufl Ful'] X 2 Ufr' [Ful Ufl' Ful' Ufl] X 2", { wedge: 2 }],
  ])('algorithm %s moves only a few three-cap pieces', (text, moved) => {
    expect(movedShapes(play(text))).toEqual(moved);
  });

  // The last two differ from the captions: the second has a prime missing on its fourth move; the
  // third plays only with the primes of its third and fifth moves swapped.
  it.each([
    ["Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl", 6],
    ["Ubl2' Fdl3' (Ufl3 Ful2 Ufl3' Ful2') Fdl3 Ubl2", 9],
    ["Bul' Ful' (Lub2 Ufl2 Lub2' Ufl2') Ful Bul", 9],
    ["Bdr' Fur2 Rub3 Ruf3' Rub3' Bdr Ruf3 Fur2'", 6],
    ["Bul2 Fdl' Luf3 Lub3' Luf3' Fdl Lub3 Bul2'", 6],
  ])('solve segment %s ends cube shaped, cycling %i pieces', (text, count) => {
    const state = play(text);
    expect(state.isCubeShape()).toBe(true);
    expect(Object.values(movedShapes(state)).reduce((a, b) => a + b, 0)).toBe(count);
  });
});
