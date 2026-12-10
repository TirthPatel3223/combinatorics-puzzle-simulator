import { describe, expect, it } from 'vitest';
import { AXES, CUBE_ROTATIONS, CUT_COUNT, cutIndex, cutLayer } from '../../src/masterclover/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/masterclover/notation';
import { cutAt, hitPiece } from '../../src/masterclover/pick';
import { PIECES, SHAPES } from '../../src/masterclover/pieces';
import {
  JUMBLE_BLOCKS,
  MIN_FREE_CUTS,
  cutMap,
  jumbleBlocks,
  playSequence,
  scramble,
  seededRng,
} from '../../src/masterclover/scramble';
import { MasterCloverModel, MasterCloverState, conjugateTurn, invertTurn } from '../../src/masterclover/state';

const model = new MasterCloverModel();
const solved = () => MasterCloverState.solved(model);
const shapeName = (i: number) => SHAPES[PIECES[i].shape].name;

/** Pieces that are not where they started, counted by shape. */
function displaced(st: MasterCloverState): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < PIECES.length; i++) {
    const c = st.center(i);
    const h = PIECES[i].center;
    if (Math.hypot(c[0] - h[0], c[1] - h[1], c[2] - h[2]) < 1e-3) continue;
    out[shapeName(i)] = (out[shapeName(i)] ?? 0) + 1;
  }
  return out;
}

function play(st: MasterCloverState, text: string): MasterCloverState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    st.apply(turn!);
  }
  return st;
}

describe('pieces', () => {
  it('has the 96 moving pieces and 20 stickers per face of the real puzzle', () => {
    const count = (name: string) => PIECES.filter((_, i) => shapeName(i) === name).length;
    expect([count('tip'), count('inner-edge'), count('petal-r'), count('petal-l'), count('centre')]).toEqual([
      12, 12, 24, 24, 24,
    ]);
    const perFace = [0, 0, 0, 0, 0, 0];
    PIECES.forEach((p, i) => {
      // A centre carries two stickers (corner square and diamond) on its one face.
      for (const f of p.colors) perFace[f] += shapeName(i) === 'centre' ? 2 : 1;
    });
    expect(perFace).toEqual([20, 20, 20, 20, 20, 20]);
  });

  it('moves 5 pieces with an outer turn and 14 with a wide turn', () => {
    const st = solved();
    for (let axis = 0; axis < AXES.length; axis++) {
      expect(st.members(cutIndex(axis, 0))).toHaveLength(5);
      expect(st.members(cutIndex(axis, 1))).toHaveLength(14);
    }
  });
});

describe('turning', () => {
  it('starts solved with every layer free', () => {
    const st = solved();
    expect(st.isSolved()).toBe(true);
    expect(st.freeCuts()).toHaveLength(CUT_COUNT);
  });

  it('stops at 180° and at the jumble angles ±70.53° and ±109.47°', () => {
    const j = (Math.acos(1 / 3) * 180) / Math.PI;
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      const degrees = solved().stops(cut, 1).map((s) => (s.angle * 180) / Math.PI);
      const expected = [j, 180 - j, 180, 180 + j, 360 - j];
      expect(degrees).toHaveLength(5);
      degrees.forEach((d, i) => expect(d).toBeCloseTo(expected[i], 6));
    }
  });

  it('keeps the cube shape through 180° turns and undoes exactly', () => {
    const st = solved();
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      const half = st.stops(cut, 1).find((s) => s.isHalf)!;
      st.apply(half.turn);
      expect(st.isCubeShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
      st.apply(invertTurn(model, half.turn));
      expect(st.isSolved()).toBe(true);
    }
  });

  it('blocks other layers after a jumble turn, and refuses to turn them', () => {
    const st = play(solved(), 'UFw-');
    expect(st.isCubeShape()).toBe(false);
    const blocked = Array.from({ length: CUT_COUNT }, (_, k) => k).filter((k) => !st.canTurn(k));
    expect(blocked.length).toBeGreaterThan(0);
    expect(st.stops(blocked[0], 1)).toEqual([]);
  });

  it('turns the inner ring alone as a wide turn followed by an outer turn', () => {
    const st = play(solved(), 'UFw UF');
    expect(displaced(st)).toEqual({ 'petal-r': 2, 'petal-l': 2, centre: 4 });
  });
});

describe('jumble swaps', () => {
  it('every block starts and ends in cube shape without flipping a big edge out of place', () => {
    for (const text of JUMBLE_BLOCKS) {
      const st = play(solved(), text);
      expect(st.isCubeShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
      expect(displaced(st).tip, text).toBeUndefined();
    }
  });

  it('connect all four 180° orbits of each kind of petal and of the centres', () => {
    // Which piece's home position `c` is.
    const slot = (shape: number, c: readonly number[]) =>
      PIECES.findIndex(
        (p) => p.shape === shape && Math.hypot(c[0] - p.center[0], c[1] - p.center[1], c[2] - p.center[2]) < 1e-3,
      );
    const join = (parent: number[]) => {
      const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      return { find, union: (a: number, b: number) => void (parent[find(a)] = find(b)) };
    };

    // Orbits of home positions under 180° turns.
    const orbits = join(PIECES.map((_, i) => i));
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      const st = solved();
      st.apply(st.stops(cut, 1).find((s) => s.isHalf)!.turn);
      PIECES.forEach((p, i) => orbits.union(i, slot(p.shape, st.center(i))));
    }
    const orbit = PIECES.map((_, i) => orbits.find(i));
    const kinds = ['petal-r', 'petal-l', 'centre'];
    const distinct = (kind: string, id: (i: number) => number) =>
      new Set(PIECES.map((_, i) => i).filter((i) => shapeName(i) === kind).map(id)).size;
    for (const kind of kinds) expect(distinct(kind, (i) => orbit[i]), kind).toBe(4);

    // Join orbits using every jumble block in all 24 orientations, as the scramble plays them.
    const linked = join(PIECES.map((_, i) => i));
    for (const block of jumbleBlocks(model)) {
      CUBE_ROTATIONS.forEach((g) => {
        const st = solved();
        for (const t of block) expect(st.apply(conjugateTurn(model, t, g, cutMap(g)))).toBe(true);
        PIECES.forEach((p, i) => linked.union(orbit[i], orbit[slot(p.shape, st.center(i))]));
      });
    }
    for (const kind of kinds) expect(distinct(kind, (i) => linked.find(orbit[i])), kind).toBe(1);
  });

  it('swaps exactly four petals, as owners of the real puzzle describe', () => {
    expect(displaced(play(solved(), JUMBLE_BLOCKS[0]))).toEqual({ 'petal-r': 2, 'petal-l': 2 });
  });
});

describe('notation', () => {
  it('round-trips outer, wide and jumble moves', () => {
    const text = 'UF URw DF+ BL- ULw+ UBw- FR2+ BRw2-';
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
  });

  it('handles brackets, inverses and repeats', () => {
    expect(parseSequence("(UF+ URw) X 2").map(formatMove).join(' ')).toBe('UF+ URw UF+ URw');
    expect(parseSequence("[UF+ UR]'").map(formatMove).join(' ')).toBe('UR UF-');
  });

  it('rejects unknown edges', () => {
    expect(() => parseSequence('XY')).toThrow(/Unknown edge/);
  });
});

describe('picking', () => {
  const click = (x: number, y: number, wide = false) => {
    const st = solved();
    const hit = hitPiece(st, [x, y, 5], [0, 0, -1]);
    expect(hit).not.toBeNull();
    return { name: shapeName(hit!.piece), cut: cutAt(st, hit!, wide)! };
  };

  it('turns the outer layer from a triangle or petal and the wide layer from a centre', () => {
    const uf = 0;
    expect(click(0, 0.75)).toEqual({ name: 'tip', cut: cutIndex(uf, 0) });
    const petal = click(0.37, 0.57);
    expect(petal.name).toBe('petal-r');
    expect(petal.cut).toBe(cutIndex(uf, 0));
    const centre = click(0.2, 0.2);
    expect(centre.name).toBe('centre');
    expect(cutLayer(centre.cut)).toBe(1);
    expect(cutLayer(click(0, 0.75, true).cut)).toBe(1);
  });
});

describe('scramble', () => {
  const runs = [1, 2, 3, 4, 5, 6].map((seed) => scramble(model, seededRng(seed)));

  it('is a long list of legal turns whose text replays to the same position', () => {
    for (const s of runs) {
      expect(s.turns.length).toBeGreaterThan(130);
      const direct = solved();
      for (const t of s.turns) expect(direct.apply(t)).toBe(true);
      const replay = play(solved(), s.text);
      for (let i = 0; i < PIECES.length; i++) {
        replay.matrix(i).forEach((v, k) => expect(v).toBeCloseTo(direct.matrix(i)[k], 9));
      }
    }
  });

  it('mixes the petals and centres thoroughly across their orbits', () => {
    for (const s of runs) {
      const st = solved();
      for (const t of s.turns.slice(0, s.mixed)) st.apply(t);
      expect(st.isCubeShape()).toBe(true);
      const d = displaced(st);
      // A random arrangement leaves about 1 in 24 pieces at home.
      expect(d['petal-r'] + d['petal-l']).toBeGreaterThanOrEqual(38);
      expect(d.centre).toBeGreaterThanOrEqual(18);
    }
  });

  it('ends shape-shifted with at least half the layers still turnable', () => {
    for (const s of runs) {
      const st = solved();
      for (const t of s.turns) st.apply(t);
      expect(st.isCubeShape()).toBe(false);
      expect(st.freeCuts().length).toBeGreaterThanOrEqual(MIN_FREE_CUTS);
    }
  });

  it('names each turn so that the name resolves to that turn', () => {
    const st = solved();
    for (const t of runs[0].turns) {
      const resolved = resolveMove(st, parseSequence(t.name)[0])!;
      expect(formatMove(nameTurn(st, resolved))).toBeTypeOf('string');
      expect(resolved.rotId).toBe(t.rotId);
      st.apply(t);
    }
  });

  it('can be undone move by move back to solved', () => {
    const s = runs[1];
    const st = solved();
    for (const t of s.turns) st.apply(t);
    for (const t of [...s.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
    expect(st.isSolved()).toBe(true);
  });

  it('keeps every jumble block legal', () => {
    for (const text of JUMBLE_BLOCKS) expect(() => playSequence(model, text)).not.toThrow();
  });
});
