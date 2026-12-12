import { describe, expect, it } from 'vitest';
import { FACE_LETTERS, NORMALS, faceOfNormal, mulVec, numberOfSlot } from '../../src/timemachine/geometry';
import { formatMove, formatSequence, mergeMoves, parseSequence } from '../../src/timemachine/notation';
import { type Move, PIECES, TimeMachineState, dial, homeOf, invertMove, turn } from '../../src/timemachine/state';

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

function randomMoves(random: () => number, n: number): Move[] {
  return Array.from({ length: n }, () =>
    random() < 0.6 ? turn(Math.floor(random() * 6) as 0, 1 + Math.floor(random() * 3)) : dial(Math.floor(random() * 6) as 0, 1 + Math.floor(random() * 11)),
  );
}

const run = (moves: readonly Move[]) => {
  const s = TimeMachineState.solved();
  for (const m of moves) s.apply(m);
  return s;
};

describe('Time Machine state', () => {
  it('starts solved, with the numbers 1 to 12 clockwise on each wheel', () => {
    const s = TimeMachineState.solved();
    expect(s.isSolved()).toBe(true);
    expect(s.bodySolved()).toBe(true);
    expect(s.dialsHome()).toBe(true);
    expect(numberOfSlot(2)).toBe(1);
    expect(numberOfSlot(3)).toBe(12);
    expect(new Set(Array.from({ length: 12 }, (_, i) => numberOfSlot(i))).size).toBe(12);
  });

  it('has the standard clockwise turns: U carries the front to the left', () => {
    const s = run([turn(0, 1)]);
    // The front-top-right corner (bits x+, y+, z+ = 7) ends up on the left of the front.
    expect(s.cornerPosition(7)).toEqual([-1, 1, 1]);
    expect(s.bodySolved()).toBe(false);
  });

  it('every layer turn has order 4 and every dial turn order 12', () => {
    for (let f = 0; f < 6; f++) {
      const t = run([turn(f as 0, 1), turn(f as 0, 1), turn(f as 0, 1), turn(f as 0, 1)]);
      expect(t.key()).toBe(TimeMachineState.solved().key());
      const d = run(Array.from({ length: 12 }, () => dial(f as 0, 1)));
      expect(d.key()).toBe(TimeMachineState.solved().key());
      expect(run([dial(f as 0, 5), dial(f as 0, -5)]).isSolved()).toBe(true);
    }
  });

  it('a layer turn carries a whole wheel and half of each side wheel (6 sectors, never split)', () => {
    for (let f = 0; f < 6; f++) {
      const s = TimeMachineState.solved();
      const { corners, rings } = s.layer(f as 0);
      expect(corners).toHaveLength(4);
      expect(rings).toHaveLength(12 + 4 * 6);
      const own = rings.filter((p) => homeOf(p).face === f);
      expect(own).toHaveLength(12);
    }
  });

  it('after R, the U, F, D and B wheels each hold exactly 6 foreign sectors, the R wheel none', () => {
    const s = run([turn(4, 1)]);
    for (const f of [0, 1, 2, 3] as const) {
      const foreign = s.wheel(f).filter((p) => homeOf(p).face !== f);
      expect(foreign).toHaveLength(6);
      // all six come from one neighbouring wheel
      expect(new Set(foreign.map((p) => homeOf(p).face)).size).toBe(1);
    }
    expect(s.wheel(4).every((p) => homeOf(p).face === 4)).toBe(true);
    expect(s.wheel(5).every((p) => homeOf(p).face === 5)).toBe(true);
  });

  it('moves every ring sector to a rigid place: the sector keeps its neighbours inside a carried half', () => {
    const s = run([turn(0, 1)]);
    // A sector moved by U has the pose that rotates its home place onto its new one.
    for (let p = 0; p < PIECES; p++) {
      const pose = s.ringPoseOf(p);
      const home = homeOf(p);
      const f = s.faceOf(p);
      const moved = mulVec(pose, NORMALS[home.face]);
      expect(faceOfNormal(moved.map((v) => Math.round(v)) as unknown as [number, number, number])).toBe(f);
    }
  });

  it('the pose of every ring sector in a layer turn matches the 3D rotation of the turn', () => {
    // After U, the sector that was in the front wheel's top half is in the left wheel with the
    // same orientation relative to the rotation: its pose is the quarter-turn matrix itself.
    const s = run([turn(0, 1)]);
    const moved = s.layer(0).rings;
    for (const p of moved) {
      const pose = s.ringPoseOf(p);
      const rounded = pose.map((v) => Math.round(v * 1e6) / 1e6);
      // Poses of carried sectors are the U quarter-turn: [0,0,-1; 0,1,0; 1,0,0]
      expect(rounded.map((v) => (v === 0 ? 0 : v))).toEqual([0, 0, -1, 0, 1, 0, 1, 0, 0]);
    }
  });

  it('a random walk followed by its inverse returns to solved', () => {
    const random = seeded(11);
    for (let i = 0; i < 40; i++) {
      const moves = randomMoves(random, 30);
      const s = run(moves);
      for (const m of [...moves].reverse()) s.apply(invertMove(m));
      expect(s.key()).toBe(TimeMachineState.solved().key());
    }
  });

  it('keeps all 72 sectors, each exactly once', () => {
    const random = seeded(5);
    for (let i = 0; i < 20; i++) {
      const s = run(randomMoves(random, 25));
      expect(new Set(s.ring).size).toBe(PIECES);
    }
  });

  it('R then L-prime turns the whole puzzle about x: still solved, in a new orientation', () => {
    const s = run([turn(4, 1), turn(5, 3)]);
    expect(s.bodySolved()).toBe(true);
    expect(s.wrongWheel()).toBe(0);
    expect(s.isSolved()).toBe(true);
    expect(s.key()).not.toBe(TimeMachineState.solved().key());
  });

  it('the same quarter turn on two opposite layers is a whole-puzzle rotation, rings included', () => {
    const s = run([turn(0, 1), turn(1, 3)]);
    expect(s.bodySolved()).toBe(true);
    expect(s.wrongWheel()).toBe(0);
    expect(s.misplaced()).toBe(0);
    expect(s.isSolved()).toBe(true);
  });

  it('turning a dial leaves the 2x2 alone and does not unsolve it unless the numbers are out of order', () => {
    const s = run([dial(0, 3)]);
    expect(s.bodySolved()).toBe(true);
    expect(s.isSolved()).toBe(true); // numbers still in order, just turned
    expect(s.dialsHome()).toBe(false);
    expect(run([dial(0, 12)]).dialsHome()).toBe(true);
  });

  it('a dial turn between two layer turns makes a position that is not solved', () => {
    const s = run([turn(4, 1), dial(2, 1), turn(4, 3)]);
    expect(s.bodySolved()).toBe(true);
    expect(s.isSolved()).toBe(false);
    expect(s.misplaced() + s.wrongWheel()).toBeGreaterThan(0);
  });
});

describe('Time Machine notation', () => {
  it('prints and reads every move', () => {
    for (let f = 0; f < 6; f++) {
      for (const q of [1, 2, 3] as const) {
        const m = turn(f as 0, q);
        expect(parseSequence(formatMove(m))).toEqual([m]);
      }
      for (let k = -5; k <= 6; k++) {
        if (!k) continue;
        const m = dial(f as 0, k);
        expect(parseSequence(formatMove(m))).toEqual([m]);
      }
    }
    expect(formatMove(turn(0, 3))).toBe("U'");
    expect(formatMove(dial(2, -3))).toBe("*F3'");
    expect(FACE_LETTERS.join('')).toBe('UDFBRL');
  });

  it('reads groups and repeats', () => {
    expect(formatSequence(parseSequence("(R U R' U')2"))).toBe("R U R' U' R U R' U'");
    expect(formatSequence(parseSequence('*U3 R2'))).toBe('*U3 R2');
    expect(() => parseSequence('X')).toThrow();
    expect(() => parseSequence('R3')).toThrow();
    expect(() => parseSequence('(R U')).toThrow();
  });

  it('merges neighbouring moves', () => {
    expect(formatSequence(mergeMoves(parseSequence('R R U'))) ).toBe('R2 U');
    expect(formatSequence(mergeMoves(parseSequence("R R2 R U")))).toBe('U');
    expect(formatSequence(mergeMoves(parseSequence("*U3 *U3' F")))).toBe('F');
  });
});
