import { describe, expect, it } from 'vitest';
import { CUT } from '../../src/deceth/config';
import { EDGES, EDGE_HANDLE, type EdgeName, OPPOSITE } from '../../src/deceth/geometry';
import { formatTurns, parseTurns, resolveAlgorithm } from '../../src/deceth/notation';
import { type PieceKind, buildModel, cutCells } from '../../src/deceth/pieces';
import { DecethState, type Layer, type Turn } from '../../src/deceth/state';

const model = buildModel();
const of = (kind: PieceKind) => model.pieces.filter((p) => p.kind === kind);
const half = (edge: EdgeName, layer: Layer = 'cap'): Turn => ({ edge, layer, angle: -Math.PI, c: -1, s: 0 });

/** Apply an algorithm from solved (or from `start`); throws if a move is impossible. */
function play(alg: string, start = DecethState.solved(model)) {
  const parsed = parseTurns(alg);
  if (!parsed.ok) throw new Error(parsed.error);
  const res = resolveAlgorithm(start, parsed.turns);
  if (!res.ok) throw new Error(res.error);
  const state = start.clone();
  for (const t of res.turns) state.apply(t);
  return { state, turns: res.turns };
}

/** Visible pieces that are not where they started. */
function displaced(state: DecethState) {
  const at = (pts: readonly (readonly number[])[]) =>
    pts.map((p) => p.map((v) => Math.round(v * 1e6) + 0).join(',')).sort().join(';');
  return model.pieces.filter((p, i) => p.kind !== 'hidden' && at(state.vertices(i)) !== at(p.poly.vertices));
}

/** Visible stickers that don't look as they did (a rotated centre or a turned corner shows up here). */
function recoloured(state: DecethState) {
  const faceAt = (s: DecethState) => {
    const map = new Map<string, string>();
    model.pieces.forEach((p, i) => {
      const m = s.matrix(i);
      for (const st of p.stickers) {
        const c = st.polygon
          .reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0])
          .map((v) => v / st.polygon.length);
        const w = [0, 1, 2].map((r) => Math.round((m[3 * r] * c[0] + m[3 * r + 1] * c[1] + m[3 * r + 2] * c[2]) * 1e5) + 0);
        map.set(w.join(','), st.face);
      }
    });
    return map;
  };
  const before = faceAt(DecethState.solved(model));
  return [...faceAt(state)].filter(([k, f]) => before.get(k) !== f).length;
}

describe('DeCETH pieces', () => {
  it('has 8 corners, 12 edges, 6 centres, 24 inner and 48 chiral triangles (98 pieces, 126 stickers)', () => {
    expect([of('corner').length, of('edge').length, of('centre').length, of('inner').length, of('chiral').length]).toEqual([
      8, 12, 6, 24, 48,
    ]);
    expect(model.pieces.filter((p) => p.kind !== 'hidden')).toHaveLength(98);
    expect(model.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(126);
    expect(of('hidden')).toHaveLength(24);
    for (const face of ['U', 'D', 'F', 'B', 'R', 'L']) {
      expect(model.pieces.flatMap((p) => p.stickers).filter((s) => s.face === face)).toHaveLength(21);
    }
  });

  it('cuts the cube into cells that fill it exactly', () => {
    const cells = cutCells();
    expect(cells.reduce((v, c) => v + c.poly.volume, 0)).toBeCloseTo(8, 9);
    expect(cells).toHaveLength(159);
  });

  it('draws every face line where the photos have it: x, y = ±(1 − CUT) and x ± y = ±CUT', () => {
    for (const p of model.pieces) {
      for (const s of p.stickers.filter((s) => s.face === 'F')) {
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % s.polygon.length];
          const on = (f: (v: readonly number[]) => number) => Math.abs(f(a)) < 1e-9 && Math.abs(f(b)) < 1e-9;
          const lines = [
            (v: readonly number[]) => Math.abs(v[0]) - 1,
            (v: readonly number[]) => Math.abs(v[1]) - 1,
            (v: readonly number[]) => Math.abs(v[0]) - (1 - CUT),
            (v: readonly number[]) => Math.abs(v[1]) - (1 - CUT),
            (v: readonly number[]) => Math.abs(v[0] + v[1]) - CUT,
            (v: readonly number[]) => Math.abs(v[0] - v[1]) - CUT,
          ];
          expect(lines.some(on)).toBe(true);
        });
      }
    }
  });
});

describe('DeCETH turns', () => {
  it('turns every cap and middle slice from solved, and twice is back to solved', () => {
    for (const edge of EDGES) {
      for (const layer of ['cap', 'slice'] as const) {
        const st = DecethState.solved(model);
        expect(st.apply(half(edge, layer)).length).toBeGreaterThan(0);
        expect(st.isCubeShape()).toBe(true);
        st.apply(half(edge, layer));
        expect(st.isHome()).toBe(true);
      }
    }
  });

  it('keeps every sticker on the surface through a long random 180° walk and its inverse', () => {
    let seed = 7;
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const st = DecethState.solved(model);
    const turns = Array.from({ length: 200 }, () => half(EDGES[next(12)], next(4) ? 'cap' : 'slice'));
    for (const t of turns) st.apply(t);
    expect(st.isCubeShape()).toBe(true);
    expect(st.isColourSolved()).toBe(false);
    for (const t of turns.reverse()) st.apply(t);
    expect(st.isHome()).toBe(true);
  });

  it('commutes exactly the opposite caps', () => {
    for (const a of EDGES) {
      for (const b of EDGES) {
        if (a === b) continue;
        const ab = DecethState.solved(model);
        const ba = DecethState.solved(model);
        ab.apply(half(a));
        ab.apply(half(b));
        ba.apply(half(b));
        ba.apply(half(a));
        expect(ab.equals(ba), `${a} ${b}`).toBe(OPPOSITE[a] === b);
      }
    }
  });

  it('turns the edge pieces: a 180° UF turn swaps two corners and flips the UF edge', () => {
    const st = DecethState.solved(model);
    const moved = st.apply(half('UF'));
    const kinds = moved.map((i) => model.pieces[i].kind);
    const count = (k: PieceKind) => kinds.filter((x) => x === k).length;
    expect([count('corner'), count('edge'), count('centre'), count('inner'), count('chiral')]).toEqual([2, 5, 2, 10, 16]);
  });
});

/*
 * Algorithms published by DeCETH solvers (TwistyPuzzles forum, "Solving DeCETH", Konrad and Brandon
 * Enright). Each is a pure 3-cycle: it must move three pieces of one kind and nothing else. They can
 * only work if the cut depth and the piece set are right.
 */
describe('DeCETH published 3-cycles', () => {
  const PURE: Array<[PieceKind, string]> = [
    ['corner', 'BD UB&2 UR BR&2 UR UB&2 BD BR&2 BD UB&2 UR BR&2 UR UB&2 BD BR&2'],
    ['edge', 'LB RD UR DF UR DF RD LB UR&2 LB RD DF UR DF UR RD LB UR&2'],
    ['centre', 'UR RF&2 UR BR UR RF&2 UR BR&2 UR RF&2 UR BR UR RF&2 UR BR&2'],
    ['inner', 'UR LB UR BR UR LB UR BR&2 UR LB UR BR UR LB UR BR&2'],
    ['chiral', 'BR&2 UR DF UR BR&2 UB&2 BR&2 UR DF UR BR&2 UB&2'],
    ['chiral', 'DB UL DB RB&2 DR&2 RB&2 DB UL DB RB&2 DR&2 RB&2'],
  ];

  it.each(PURE)('3-cycles %s pieces only: %s', (kind, alg) => {
    const { state } = play(alg);
    const moved = displaced(state);
    expect(moved.map((p) => p.kind)).toEqual([kind, kind, kind]);
    // Three pieces change places: after three repeats everything is back.
    const thrice = play(`${alg} ${alg}`, state).state;
    expect(displaced(thrice)).toHaveLength(0);
    expect(recoloured(thrice)).toBe(0);
  });
});

/*
 * Physical evidence from the same thread: after FD+ FL RD UL UB BR- from solved, pCubes (which knows
 * only the visible pieces) turns 8 grips, Matt Galla's simulator turns 2, a Helicopter Cube turns
 * UR UL DF FL BR, and the real DeCETH turns those same five.
 */
describe('DeCETH jumbling', () => {
  const SEQ = 'FD+ FL RD UL UB BR-';

  it('plays the forum jumble sequence, 70.53° out and back', () => {
    const { turns, state } = play(SEQ);
    expect(turns.map((t) => Math.round((t.angle * 18000) / Math.PI) / 100)).toEqual([-70.53, -180, -180, -180, -180, 70.53]);
    expect(formatTurns(turns)).toBe('DF+ FL DR UL UB BR-');
    expect(state.isCubeShape()).toBe(false);
    expect(state.protruding().length).toBeGreaterThan(0);
  });

  it('frees only grips that no piece, visible or hidden, crosses', () => {
    const { state } = play(SEQ);
    expect(state.freeEdges()).toEqual(['FL', 'BR']);
    // The hidden shell alone behaves like the Helicopter Cube (and the real puzzle).
    const clearOf = (kinds: readonly PieceKind[]) =>
      EDGES.filter((e) => state.turnCheck(e).blockers.every((i) => !kinds.includes(model.pieces[i].kind)));
    expect(clearOf(['hidden', 'corner']).sort()).toEqual(['BR', 'DF', 'FL', 'UL', 'UR']);
    // The visible pieces alone behave like pCubes: eight grips.
    expect(clearOf(['corner', 'edge', 'centre', 'inner', 'chiral'])).toHaveLength(8);
  });

  it('offers six stops per grip from solved, one of them the 180° turn', () => {
    const stops = DecethState.solved(model).stops('UF', 1, 6);
    expect(stops.map((s) => Math.round((-s.angle * 18000) / Math.PI) / 100)).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
  });

  it('undoes a jumbled sequence exactly', () => {
    const { turns, state } = play(SEQ);
    const back = state.clone();
    for (const t of [...turns].reverse()) back.apply({ ...t, angle: -t.angle, s: -t.s });
    expect(back.isHome()).toBe(true);
  });

  it('never lets a move through a piece', () => {
    const { state } = play('UF+');
    for (const edge of EDGES) {
      const chk = state.turnCheck(edge);
      if (chk.ok) continue;
      expect(() => state.clone().apply(half(edge))).toThrow(/blocked/);
      const e = EDGE_HANDLE[edge];
      for (const i of chk.blockers) {
        const h = state.vertices(i).map((p) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2]);
        expect(Math.min(...h)).toBeLessThan(CUT);
        expect(Math.max(...h)).toBeGreaterThan(CUT);
      }
    }
  });
});

describe('DeCETH notation', () => {
  it('reads forum notation, slices, stops and either letter order', () => {
    const p = parseTurns('uf, FU&2 (RD+ BL-) UR&2+');
    expect(p.ok).toBe(true);
    if (p.ok) expect(formatTurns(p.turns)).toBe('UF UF&2 DR+ BL- UR&2+');
  });

  it('rejects unknown moves', () => {
    expect(parseTurns('UD').ok).toBe(false);
    expect(parseTurns('UF Q').ok).toBe(false);
  });
});
