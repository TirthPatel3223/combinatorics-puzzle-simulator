import { describe, expect, it } from 'vitest';
import { NORMALS, faceOfNormal, mulVec } from '../../src/timemachine/geometry';
import type { Vec3 } from '../../src/puzzle/vec';
import { formatMove, formatSequence, mergeMoves, parseSequence } from '../../src/oscube/notation';
import { CORNERS, FACES, FACE_LETTERS, OsCubeState, TILES, cornerSigns, invertMove, turn } from '../../src/oscube/state';

const after = (text: string, state = OsCubeState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};
const slot = (x: number, y: number, z: number) => [0, 1, 2, 3, 4, 5, 6, 7].find((i) => cornerSigns(i).join() === [x, y, z].join())!;

/** What is seen on the outside: at each place the home face of the tile there, and whether it stands out. */
function look(state: OsCubeState): Map<string, { colour: string; out: boolean }> {
  const raised = state.raised();
  const seen = new Map<string, { colour: string; out: boolean }>();
  for (let i = 0; i < CORNERS; i++) {
    const s = cornerSigns(i);
    for (let a = 0; a < 3; a++) {
      const home = [0, 1, 2].map((k) => (k === a ? s[k] : 0)) as unknown as Vec3;
      const face = FACE_LETTERS[faceOfNormal(mulVec(state.corners[i], home)) as number];
      seen.set(`${face}@${state.positionOf(i).join()}`, { colour: FACE_LETTERS[faceOfNormal(home) as number], out: raised[3 * i + a] });
    }
  }
  return seen;
}

describe('the magnets of the OS Cube', () => {
  it('has four corners with two north poles and four with one', () => {
    const norths = OsCubeState.solved().poles.map((p) => p.filter((v) => v > 0).length);
    expect(norths.filter((n) => n === 2)).toHaveLength(4);
    expect(norths.filter((n) => n === 1)).toHaveLength(4);
  });

  it('starts solved: every tile in, the colours matched', () => {
    const s = OsCubeState.solved();
    expect(s.isFlat()).toBe(true);
    expect(s.isRaised()).toBe(false);
    expect(s.coloursMatch()).toBe(true);
  });

  it('gives the tiles of the real cube in museum photo 07945-10', () => {
    // The colours in the photo are two turns from solved, and tell the three faces that are seen apart from their backs.
    const seen = look(after("R' F'"));
    const photo: readonly (readonly [place: string, colour: string, out: boolean])[] = [
      // orange U, red D, blue F, green B, yellow R
      ['U@-1,1,1', 'R', true], ['U@1,1,1', 'R', true], ['U@-1,1,-1', 'U', false], ['U@1,1,-1', 'B', false],
      ['F@-1,1,1', 'U', true], ['F@1,1,1', 'U', false], ['F@-1,-1,1', 'F', false], ['F@1,-1,1', 'F', true],
      ['R@1,1,1', 'F', false], ['R@1,1,-1', 'R', true], ['R@1,-1,1', 'D', false], ['R@1,-1,-1', 'R', true],
    ];
    for (const [place, colour, out] of photo) expect(seen.get(place), place).toEqual({ colour, out });
  });

  it('moves tiles on opposite faces together, whatever the position', () => {
    const s = OsCubeState.solved();
    let seed = 5;
    for (let n = 0; n < 200; n++) {
      seed = (seed * 48271) % 2147483647;
      s.apply(turn((seed % 6) as 0, 1 + (seed % 3)));
      const seen = look(s);
      for (const [place, { out }] of seen) {
        const [face, at] = place.split('@');
        const normal = NORMALS[FACE_LETTERS.indexOf(face as 'U')];
        const across = at.split(',').map((v, k) => (normal[k] ? -Number(v) : Number(v)));
        const back = FACE_LETTERS[faceOfNormal(normal.map((v) => (v ? -v : 0)) as unknown as Vec3) as number];
        expect(seen.get(`${back}@${across.join()}`)!.out).toBe(out);
      }
    }
  });

  it('changes only tiles of the turning face and the face opposite', () => {
    const s = after("R U2 F' L D B2 U' R2");
    for (const f of FACES) {
      const before = s.raised();
      const t = s.clone();
      t.apply(turn(f, 1));
      const now = t.raised();
      const axis = NORMALS[f].findIndex((v) => v !== 0);
      const changed = now.flatMap((v, k) => (v === before[k] ? [] : [k]));
      for (const k of changed) {
        // The tile points along the axis of the turn.
        const m = t.corners[Math.floor(k / 3)];
        expect(Math.abs(m[3 * axis + (k % 3)])).toBe(1);
      }
      expect(changed.length).toBeLessThanOrEqual(8);
    }
  });

  it('agrees with the video tutorial: norths below, souths above, and one column of norths on every side lies flat', () => {
    // twistypuzzling, "OS Cube Tutorial", 22:46: blue tack marks the norths of a QiYi cube at the moment it is solved.
    const poles = Array.from({ length: CORNERS }, (_, i) => {
      const [x, y, z] = cornerSigns(i);
      // The left column of a side face, seen from outside: x = -1 on the front, z = 1 on the right, and so on round.
      return [x === z ? 1 : -1, -y, x === -z ? 1 : -1];
    });
    const s = OsCubeState.solved(poles);
    expect(s.isFlat()).toBe(true);
    // Both tutorials: turning the bottom layer then changes nothing on the top.
    for (const q of [1, 2, 3]) {
      const t = s.clone();
      t.apply(turn(1, q));
      const top = [...look(t)].filter(([place]) => place.startsWith('U'));
      expect(top.every(([, v]) => !v.out)).toBe(true);
    }
  });
});

describe('positions of the OS Cube', () => {
  /** Every arrangement of poles that turns can reach, as 24-bit numbers, by distance from the given ones. */
  const at = (s: OsCubeState) => s.polesNow().reduce((n, v, i) => n + (v > 0 ? 2 ** i : 0), 0);
  const TURNS = FACES.flatMap((f) => [1, 2, 3].map((q) => {
    const to = new Int32Array(TILES);
    for (let i = 0; i < TILES; i++) {
      // Follow one marked place through the turn.
      const poles = Array.from({ length: CORNERS }, (_, c) => [0, 1, 2].map((a) => (3 * c + a === i ? 1 : -1)));
      const s = OsCubeState.solved(poles);
      s.apply(turn(f, q));
      to[i] = s.polesNow().indexOf(1);
    }
    return to;
  }));
  const move = (n: number, to: Int32Array) => {
    let o = 0;
    for (let i = 0; i < TILES; i++) if ((n >> i) & 1) o |= 1 << to[i];
    return o;
  };
  const spread = (start: readonly number[]) => {
    const depth = new Map<number, number>(start.map((n) => [n, 0]));
    for (const [n, d] of depth) for (const t of TURNS) {
      const m = move(n, t);
      if (!depth.has(m)) depth.set(m, d + 1);
    }
    return depth;
  };
  const pairsOut = (n: number) => {
    let c = 0;
    for (let i = 0; i < CORNERS; i++) for (let a = 0; a < 3; a++) if (i & (1 << a)) c += ((n >> (3 * i + a)) & 1) === ((n >> (3 * (i ^ (1 << a)) + a)) & 1) ? 1 : 0;
    return c;
  };

  it('reaches both solutions from the start, and either of them from anywhere in six turns', () => {
    const all = spread([at(OsCubeState.solved())]);
    expect(all.size).toBe(153090);
    const flat = [...all.keys()].filter((n) => pairsOut(n) === 0);
    const out = [...all.keys()].filter((n) => pairsOut(n) === 12);
    expect(flat).toHaveLength(246);
    expect(out).toHaveLength(108);
    for (const goal of [flat, out]) {
      const from = spread(goal);
      expect(from.size).toBe(153090);
      expect([...from.values()].reduce((a, b) => Math.max(a, b))).toBe(6);
    }
  }, 60_000);

  it('goes from every tile in to every tile out in three turns, and back', () => {
    const s = after('R U2 F2');
    expect(s.raisedCount()).toBe(TILES);
    expect(s.isRaised()).toBe(true);
    expect(s.coloursMatch()).toBe(false);
    expect(after('F2 U2 R\'', s).isFlat()).toBe(true);
    expect(s.coloursMatch()).toBe(true);
  });

  it('can lie flat with the colours mixed', () => {
    const found = FACES.flatMap((f) => [1, 2, 3].map((q) => {
      const s = OsCubeState.solved();
      s.apply(turn(f, q));
      return s;
    })).filter((s) => s.isFlat());
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((s) => !s.coloursMatch())).toBe(true);
  });

  it('turns like a 2x2x2', () => {
    const start = OsCubeState.solved().key();
    for (const f of FACES) {
      expect(OsCubeState.solved().layer(f)).toHaveLength(4);
      expect(after(`(${FACE_LETTERS[f]})4`).key()).toBe(start);
    }
    // Known orders: the corner twist twice moves two corners round in place, three times that is nothing.
    expect(after("(R' D' R D)6").key()).toBe(start);
    expect(after("(R U R' U')6").key()).toBe(start);
    const twist = after("(R' D' R D)2");
    expect(twist.key()).not.toBe(start);
    expect(twist.corners.every((_, i) => twist.positionOf(i).join() === cornerSigns(i).join())).toBe(true);
    // Turning two opposite layers against each other is a turn of the whole cube.
    expect(after("R L'").coloursMatch()).toBe(true);
    // Clockwise from outside: R brings the front corner up.
    const r = after('R');
    expect(r.positionOf(slot(1, -1, 1))).toEqual([1, 1, 1]);
  });
});

describe('notation of the OS Cube', () => {
  it('reads what it writes', () => {
    const all = FACES.flatMap((f) => [1, 2, 3].map((q) => turn(f, q)));
    expect(parseSequence(formatSequence(all))).toEqual(all);
    expect(parseSequence("(R U′)2").map(formatMove)).toEqual(['R', "U'", 'R', "U'"]);
    expect(parseSequence("R2'").map(formatMove)).toEqual(['R2']);
    for (const bad of ['', 'X', 'R3', '(R', 'r']) expect(() => parseSequence(bad), bad).toThrow();
  });

  it('merges turns of one layer', () => {
    expect(formatSequence(mergeMoves(parseSequence("R R U U' F F2")))).toBe("R2 F'");
    expect(mergeMoves(parseSequence("R U U' R'"))).toEqual([]);
  });

  it('undoes every move', () => {
    for (const f of FACES) for (const q of [1, 2, 3]) {
      const s = after("R U' F2 L");
      const key = s.key();
      s.apply(turn(f, q));
      s.apply(invertMove(turn(f, q)));
      expect(s.key()).toBe(key);
    }
  });
});
