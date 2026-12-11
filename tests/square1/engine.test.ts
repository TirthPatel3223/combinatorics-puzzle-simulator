import { describe, expect, it } from 'vitest';
import { MIDDLE_HALF } from '../../src/square1/config';
import { CELLS, MIDDLE_RIGHT, SLICE_AXIS, homeSector, pieceMatrix } from '../../src/square1/geometry';
import { EXAMPLES } from '../../src/square1/examples';
import { formatSequence, parseSequence } from '../../src/square1/notation';
import { PIECES, SLASH, Square1State, TOP, invertMove, turn, wrapTurn } from '../../src/square1/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';
import fixtures from './fixtures/cubingjs.json';

const run = (alg: string) => {
  const s = Square1State.solved();
  for (const m of parseSequence(alg)) s.apply(m);
  return s;
};

/** Seeded, so a failure repeats. */
const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** A legal walk: any turn that frees the slice, then a slash, `length` times. */
function walk(random: () => number, length: number) {
  const state = Square1State.solved();
  const moves = [];
  for (let i = 0; i < length; ) {
    const m = turn(Math.floor(random() * 12), Math.floor(random() * 12));
    const next = state.clone();
    next.apply(m);
    if (!next.canSlash()) continue;
    for (const move of [m, SLASH]) {
      state.apply(move);
      moves.push(move);
    }
    i++;
  }
  return { state, moves };
}

/** cubing.js numbers the 24 half-slots from the other end of the slice: its top slot t is our t-6. */
function wedges(state: Square1State): number[] {
  const homeWedge = (id: number, half: number) =>
    PIECES[id].layer === TOP ? (PIECES[id].slot + half + 6) % 12 : 12 + PIECES[id].slot + half;
  const out = new Array<number>(24);
  for (const layer of [0, 1] as const) {
    state.ring(layer).forEach((id, m) => {
      const half = state.where(id).slot === m ? 0 : 1;
      out[layer === TOP ? (m + 6) % 12 : 12 + m] = homeWedge(id, half);
    });
  }
  return out;
}

describe('Square-1 engine', () => {
  it('has 8 corners and 8 edges, twelve slots a layer', () => {
    expect(PIECES.filter((p) => p.corner)).toHaveLength(8);
    expect(PIECES.filter((p) => !p.corner)).toHaveLength(8);
    const solved = Square1State.solved();
    expect(solved.top).toHaveLength(12);
    expect(solved.bottom).toHaveLength(12);
    expect(solved.isSolved()).toBe(true);
    expect(solved.isCubeShape()).toBe(true);
  });

  it('agrees with cubing.js on every fixture position', () => {
    expect(wedges(Square1State.solved())).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(fixtures.cases.length).toBeGreaterThanOrEqual(40);
    for (const c of fixtures.cases) {
      const state = run(c.alg);
      expect(wedges(state), c.alg).toEqual(c.wedges);
      expect(state.flipped, c.alg).toBe(c.flipped);
    }
  });

  it('leaves cube shape on a bare slash, but not after (1,0)', () => {
    const bare = run('/');
    expect(bare.isCubeShape()).toBe(false);
    // The top layer now has two edges side by side.
    expect(PIECES[bare.top[11]].corner || PIECES[bare.top[0]].corner).toBe(false);
    // (1,0)/ keeps both layers square and only the middle bulges.
    const set = run('(1,0) / (-1,0)');
    expect(set.flipped).toBe(true);
    const flat = set.clone();
    flat.flipped = false;
    expect(flat.isCubeShape()).toBe(true);
    expect(set.isCubeShape()).toBe(false);
    expect(run('(1,0) / (-1,0) (1,0) / (-1,0)').isSolved()).toBe(true);
  });

  it('knows the moves have the right orders', () => {
    expect(run('/ /').isSolved()).toBe(true);
    expect(run('(1,0) '.repeat(12)).isSolved()).toBe(true);
    expect(run('(6,6)').isSolved()).toBe(false);
    // Turning both layers a half turn and slashing is a known algorithm of order two.
    expect(run('/ (6,6) / / (6,6) /').isSolved()).toBe(true);
  });

  it('blocks the slash when a corner lies across it', () => {
    const s = run('(2,0)');
    expect(s.canSlash()).toBe(false);
    expect(() => s.apply(SLASH)).toThrow(/blocked/);
    expect(s.nextCut(TOP, 1)).toBe(1);
    expect(Square1State.solved().nextCut(TOP, 1)).toBe(1);
    expect(Square1State.solved().nextCut(TOP, -1)).toBe(-2);
  });

  it('returns to solved after a random walk and its inverse', () => {
    const { state, moves } = walk(seeded(7), 200);
    expect(state.isSolved()).toBe(false);
    for (const m of [...moves].reverse()) state.apply(invertMove(m));
    expect(state.isSolved()).toBe(true);
  });

  it('writes and reads WCA notation', () => {
    expect(wrapTurn(-6)).toBe(6);
    expect(wrapTurn(7)).toBe(-5);
    const text = '(1,0) / (-3,6) / (0,-5) /';
    expect(formatSequence(parseSequence(text))).toBe(text);
    expect(formatSequence(parseSequence('1,0/-3,6/0,−5/'))).toBe(text);
    expect(formatSequence(parseSequence('(1,0) (2,0) / / (0,0)'))).toBe('(3,0)');
    expect(() => parseSequence('R U')).toThrow(/Cannot read/);
    expect(() => parseSequence('')).toThrow();
  });
});

const near = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-9;
const sameSet = (a: readonly Vec3[], b: readonly Vec3[]) =>
  a.length === b.length && a.every((p) => b.some((q) => near(p, q)));
/** The home piece that covers a slot's wedge: its cell is the target a posed piece must fill. */
const posed = (state: Square1State, id: number) => CELLS[id].poly.vertices.map((v) => mat3Vec(pieceMatrix(state, id), v));

describe('Square-1 geometry', () => {
  it('has pieces that fill the cube', () => {
    expect(CELLS).toHaveLength(18);
    expect(CELLS.reduce((sum, c) => sum + c.poly.volume, 0)).toBeCloseTo(8, 9);
  });

  it('puts the slice 15° off square, short middle sticker front-left', () => {
    const front = CELLS.slice(16).map((c) => c.stickers.find((s) => s.face === '+z')!.polygon);
    const width = front.map((p) => Math.max(...p.map((v) => v[0])) - Math.min(...p.map((v) => v[0])));
    const t = Math.tan((15 * Math.PI) / 180);
    expect(width[0]).toBeCloseTo(1 - t, 9);
    expect(width[1]).toBeCloseTo(1 + t, 9);
    expect(Math.max(...front[0].map((v) => v[0]))).toBeCloseTo(-t, 9);
  });

  it('colours the pieces as their names say', () => {
    const face: Record<string, string> = { U: '+y', D: '-y', F: '+z', B: '-z', R: '+x', L: '-x' };
    PIECES.forEach((p, id) => {
      expect(CELLS[id].stickers.map((s) => s.face).sort()).toEqual([...p.name].map((c) => face[c]).sort());
    });
  });

  it('leaves every posed piece exactly in the slot the position gives it', () => {
    const random = seeded(99);
    for (let n = 0; n < 40; n++) {
      const { state } = walk(random, 1 + (n % 20));
      state.apply(turn(Math.floor(random() * 12), Math.floor(random() * 12)));
      PIECES.forEach((p, id) => {
        const at = state.where(id);
        const { from, to } = homeSector(id);
        // The home sector, carried from the home slot to the slot it is in now.
        const first = at.layer === TOP ? 75 - 30 * at.slot - (to - from) : -105 + 30 * at.slot;
        const [low, high] = at.layer === TOP ? [MIDDLE_HALF, 1] : [-1, -MIDDLE_HALF];
        // A piece keeps its own outline wherever it goes: its cut sides end 1/cos 15° out, and a
        // corner's tip is √2 out, even when the layer has turned it off the cube's diagonal.
        const out = 1 / Math.cos((15 * Math.PI) / 180);
        const point = (a: number, r: number, y: number): Vec3 => [r * Math.cos((a * Math.PI) / 180), y, -r * Math.sin((a * Math.PI) / 180)];
        const rim: [number, number][] = p.corner
          ? [[first, out], [first + 30, Math.SQRT2], [first + 60, out]]
          : [[first, out], [first + 30, out]];
        const want = [low, high].flatMap((y): Vec3[] => [[0, y, 0], ...rim.map(([a, r]) => point(a, r, y))]);
        expect(sameSet(posed(state, id), want), `${p.name} after walk ${n}`).toBe(true);
      });
    }
  });

  it('turns the right half of the middle over, which then sticks out of the cube', () => {
    const state = run('/');
    const v = posed(state, MIDDLE_RIGHT);
    // It stays in its layer and on its own side of the slice.
    expect(v.every((p) => Math.abs(p[1]) <= MIDDLE_HALF + 1e-9 && dot(p, SLICE_AXIS) >= -1e-9)).toBe(true);
    expect(Math.max(...v.flatMap((p) => [Math.abs(p[0]), Math.abs(p[2])]))).toBeGreaterThan(1.1);
  });
});

describe('Square-1 panel algorithms', () => {
  const moved = (state: Square1State) =>
    PIECES.filter((p, id) => state.where(id).layer !== p.layer || state.where(id).slot !== p.slot).map((p) => p.name);

  it('do what their names say, starting and ending with square layers', () => {
    const [middle, pairs, cycles, parity] = EXAMPLES.map((e) => run(e.text));
    expect(moved(middle)).toEqual([]);
    expect(middle.flipped).toBe(true);
    expect(moved(pairs)).toEqual(['UF', 'UB', 'DF', 'DB']);
    expect(pairs.isCubeShape()).toBe(true);
    expect(moved(cycles)).toEqual(['UBR', 'UR', 'UFL', 'UL', 'UBL', 'UB']);
    expect(cycles.isCubeShape()).toBe(true);
    // Impossible with the layers kept square throughout: it has to change the cube's shape.
    expect(moved(parity)).toEqual(['UF', 'UB']);
    expect(parity.isCubeShape()).toBe(true);
  });
});
