import { describe, expect, it } from 'vitest';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from '../../src/cloveroct/algorithms';
import { CORE_RADIUS, FACE_COLORS } from '../../src/cloveroct/config';
import {
  AXES,
  AXIS_COUNT,
  AXIS_NAMES,
  FACE_NAMES,
  NEIGHBOURS,
  OCTA_ROTATIONS,
  RING_NEIGHBOURS,
  SIDE_NEIGHBOURS,
  bodyValue,
  coneDistance,
} from '../../src/cloveroct/geometry';
import { formatMove, invertMove, nameTurn, parseSequence, resolveMove } from '../../src/cloveroct/notation';
import { axisAt } from '../../src/cloveroct/pick';
import { CUTS, PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, inShape } from '../../src/cloveroct/pieces';
import { SHAPE_SAMPLES } from '../../src/cloveroct/samples';
import {
  EXAMPLES,
  JUMBLE_HORNS,
  JUMBLE_INTACT,
  JUMBLE_MIN,
  JUMBLE_SIDE,
  MIN_FREE,
  MIX_LIMIT,
  MIX_PLACED,
  PAIRS,
  calmestSide,
  hydrateScramble,
  joinedShares,
  mixing,
  placedShare,
  scramble,
  scramblePortable,
  seededRng,
  turnedHorns,
} from '../../src/cloveroct/scramble';
import { CloverOctModel, CloverOctState, halfTurn, invertTurn } from '../../src/cloveroct/state';
import { ChunkMeter, intactness, largestChunk } from '../../src/puzzle/jumble';
import { type Vec3, axisAngleMat3, length, mat3Transpose, mat3Vec, sub } from '../../src/puzzle/vec';

const model = new CloverOctModel();
const solved = () => CloverOctState.solved(model);
const DEG = 180 / Math.PI;
const axis = (name: string) => AXIS_NAMES.indexOf(name);

function play(st: CloverOctState, text: string): CloverOctState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    expect(st.apply(turn!)).toBe(true);
  }
  return st;
}
const same = (a: CloverOctState, b: CloverOctState) =>
  PIECES.every((_, i) => a.matrix(i).every((v, k) => Math.abs(v - b.matrix(i)[k]) < 1e-9));

describe('geometry', () => {
  it('has two discs on each of the 12 edges, each overlapping four others', () => {
    expect(AXIS_COUNT).toBe(24);
    expect(new Set(AXIS_NAMES).size).toBe(24);
    AXES.forEach((a, i) => {
      expect(length(a)).toBeCloseTo(1, 12);
      expect(RING_NEIGHBOURS[i]).toHaveLength(2);
      expect(SIDE_NEIGHBOURS[i]).toHaveLength(2);
      const [near, far] = AXIS_NAMES[i];
      expect(NEIGHBOURS[i].map((k) => AXIS_NAMES[k])).toContain(far + near);
      expect(RING_NEIGHBOURS[i].map((k) => AXIS_NAMES[k][0]).sort()).toEqual([near, far].sort());
    });
  });

  it('overlaps only neighbouring discs: no sample of a piece is in two others', () => {
    PIECES.forEach(({ shape }, i) => {
      const { pts } = SHAPE_SAMPLES[shape];
      const m = solved().matrix(i);
      for (let q = 0; q < pts.length; q += 30) {
        const p = mat3Vec(m, [pts[q], pts[q + 1], pts[q + 2]]);
        const holding = AXES.flatMap((a, k) => (coneDistance(p, a) < -1e-6 ? [k] : []));
        for (const j of holding) for (const k of holding) if (j !== k) expect([...NEIGHBOURS[j], ...NEIGHBOURS[j].flatMap((n) => NEIGHBOURS[n])]).toContain(k);
      }
    });
  });

  it('gives the eight faces the colours of the photos', () => {
    expect(new Set(FACE_COLORS).size).toBe(8);
    expect(FACE_NAMES).toEqual(['URF', 'URB', 'DRB', 'DRF', 'DLF', 'ULF', 'ULB', 'DLB']);
  });

  it('takes every extra cut from a neighbour carried by a turn of 94.5°, 132.7° or 180°', () => {
    const { A, B, back, S, S2, X, K, L, P, P2 } = CUTS;
    const carried = (v: Vec3, round: Vec3, deg: number) => mat3Vec(axisAngleMat3(round, deg / DEG), v);
    const from = (to: Vec3, vs: readonly Vec3[], round: Vec3) =>
      [94.5315, -94.5315, 132.7344, -132.7344, 180].filter((d) => vs.some((v) => length(sub(carried(v, round, d), to)) < 1e-4));
    expect(from(X, [S, S2], A)).toEqual([132.7344, -132.7344].sort((a, b) => b - a));
    expect(from(K, [B, back], A)).toHaveLength(1);
    expect(from(P, [S, S2], A)).toEqual([180]);
    expect(from(P2, [S, S2], A)).toEqual([180]);
    expect(length(sub([K[0], K[2], K[1]], L))).toBeLessThan(1e-12);
  });
});

describe('pieces', () => {
  it('has 290 pieces and 52 stickers on every face', () => {
    const count: Record<string, number> = {};
    PIECES.forEach((p) => (count[SHAPES[p.shape].name] = (count[SHAPES[p.shape].name] ?? 0) + 1));
    expect(count).toEqual({
      tip: 6, 'edge tip': 24, petal: 24, sliver: 48, kite: 24, horn: 24, saddle: 24, 'leaf bar': 24, 'leaf tip': 48, 'lens bar': 12, 'lens tip': 24, centre: 8,
    });
    expect(PIECE_COUNT).toBe(290);
    expect(STICKER_COUNT).toBe(416);
    const perFace = new Array(8).fill(0);
    PIECES.forEach((p) => p.colors.forEach((f) => perFace[f]++));
    expect(perFace).toEqual(new Array(8).fill(52));
  });

  it('fills the solid outside the core ball: every point is in exactly one piece', () => {
    const rng = seededRng(4);
    for (let tested = 0; tested < 5000; ) {
      const p: Vec3 = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      if (bodyValue(p) > 1 || length(p) < CORE_RADIUS) continue;
      tested++;
      const owners = PIECES.filter(({ shape, orientation }) => inShape(SHAPES[shape], mat3Vec(mat3Transpose(orientation), p)));
      expect(owners, p.join()).toHaveLength(1);
    }
  });

  it('keeps every sample on its own side of its cuts', () => {
    SHAPES.forEach((s, k) => {
      const { pts, count } = SHAPE_SAMPLES[k];
      expect(count, s.name).toBeGreaterThan(100);
      for (let i = 0; i < pts.length; i += 3) {
        const p: Vec3 = [pts[i], pts[i + 1], pts[i + 2]];
        expect(bodyValue(p)).toBeLessThan(1 + 1e-6);
        for (const a of s.inside) expect(coneDistance(p, a)).toBeLessThan(1e-6);
        for (const a of s.outside) expect(coneDistance(p, a)).toBeGreaterThan(-1e-6);
      }
    });
  });
});

describe('turning', () => {
  it('carries 20 pieces with every disc, as published, and never a centre', () => {
    const s = solved();
    expect(s.freeAxes()).toHaveLength(24);
    AXES.forEach((_, k) => {
      const count: Record<string, number> = {};
      for (const i of s.members(k)) count[SHAPES[PIECES[i].shape].name] = (count[SHAPES[PIECES[i].shape].name] ?? 0) + 1;
      expect(count).toEqual({
        tip: 1, 'edge tip': 3, petal: 2, sliver: 4, kite: 2, horn: 1, saddle: 1, 'leaf bar': 1, 'leaf tip': 2, 'lens bar': 1, 'lens tip': 2,
      });
    });
  });

  it('stops at 94.5°, 132.7° and 180° from solved, both ways', () => {
    for (const dir of [1, -1] as const) expect(solved().stops(0, dir).map((x) => +(x.angle * DEG).toFixed(1))).toEqual([94.5, 132.7, 180, 227.3, 265.5]);
  });

  it('frees the two neighbours round the equator at 180°, one side neighbour at the others', () => {
    const k = axis('RU');
    for (const { turn, angle } of solved().stops(k)) {
      const s = solved();
      s.apply(turn);
      expect(s.isOctahedron()).toBe(false);
      const free = NEIGHBOURS[k].filter((n) => s.canTurn(n));
      if (Math.abs(angle - Math.PI) < 1e-6) expect([...free].sort()).toEqual([...RING_NEIGHBOURS[k]].sort());
      else {
        expect(free).toHaveLength(1);
        expect(SIDE_NEIGHBOURS[k]).toContain(free[0]);
      }
      AXES.forEach((_, n) => n !== k && !NEIGHBOURS[k].includes(n) && expect(s.canTurn(n)).toBe(true));
    }
  });

  it('refuses a blocked turn and changes nothing', () => {
    const s = play(solved(), 'RU');
    const k = axis('RF');
    const before = s.clone();
    expect(s.canTurn(k)).toBe(false);
    expect(s.apply(halfTurn(model, k, 1))).toBe(false);
    expect(same(s, before)).toBe(true);
    expect(resolveMove(s, { axis: k, index: 0, dir: 1 })).toBeNull();
  });

  it('never leaves a moving piece in the way, along a random walk', () => {
    const rng = seededRng(3);
    const s = solved();
    for (let n = 0; n < 40; n++) {
      const free = s.freeAxes();
      const k = free[Math.floor(rng() * free.length)];
      const moving = new Set(s.members(k));
      PIECES.forEach((p, i) => {
        const { pts } = SHAPE_SAMPLES[p.shape];
        let [lo, hi] = [Infinity, -Infinity];
        for (let q = 0; q < pts.length; q += 9) {
          const d = coneDistance(mat3Vec(s.matrix(i), [pts[q], pts[q + 1], pts[q + 2]]), AXES[k]);
          lo = Math.min(lo, d);
          hi = Math.max(hi, d);
        }
        if (moving.has(i)) expect(hi).toBeLessThan(0.0041);
        else expect(lo).toBeGreaterThan(-0.0041);
      });
      const stops = s.stops(k);
      s.apply(stops[Math.floor(rng() * stops.length)].turn);
    }
  });

  it('undoes a random walk exactly', () => {
    const rng = seededRng(9);
    const s = solved();
    const done = [];
    for (let i = 0; i < 80; i++) {
      const free = s.freeAxes();
      const stops = s.stops(free[Math.floor(rng() * free.length)], rng() < 0.5 ? 1 : -1);
      if (!stops.length) continue;
      const { turn } = stops[Math.floor(rng() * stops.length)];
      expect(s.apply(turn)).toBe(true);
      done.push(turn);
    }
    expect(s.isOctahedron()).toBe(false);
    for (const t of done.reverse()) expect(s.apply(invertTurn(model, t))).toBe(true);
    expect(s.isSolved()).toBe(true);
    expect(same(s, solved())).toBe(true);
  });
});

describe('notation', () => {
  it('reads discs, stops, brackets, inverses and repeats', () => {
    const text = (s: string) => parseSequence(s).map(formatMove).join(' ');
    expect(text("uf FU' RB+ dl2- BU3+")).toBe("UF FU' RB+ DL2- BU3+");
    expect(text("[UF+ UR]'")).toBe("UR' UF-");
    expect(text('(UF FU) X 2')).toBe('UF FU UF FU');
    expect(invertMove(parseSequence('UF2+')[0])).toEqual(parseSequence('UF2-')[0]);
    for (const bad of ['UD', 'UU', 'U', 'UF FU 7']) expect(() => parseSequence(bad), bad).toThrow();
  });

  it('turns clockwise seen from outside with a plus', () => {
    const t = resolveMove(solved(), parseSequence('UF+')[0])!;
    expect(t.angle * DEG).toBeCloseTo(-94.5315, 3);
  });

  it('names every turn so that the name means the same turn again', () => {
    const rng = seededRng(12);
    const s = solved();
    for (let i = 0; i < 80; i++) {
      const free = s.freeAxes();
      const dir = rng() < 0.5 ? 1 : -1;
      const stops = s.stops(free[Math.floor(rng() * free.length)], dir);
      if (!stops.length) continue;
      const { turn } = stops[Math.floor(rng() * stops.length)];
      const [move] = parseSequence(formatMove(nameTurn(s, turn, dir)));
      const again = resolveMove(s, move)!;
      expect(again.axis).toBe(turn.axis);
      expect(model.table.get(again.rotId).every((v, k) => Math.abs(v - model.table.get(turn.rotId)[k]) < 1e-9)).toBe(true);
      s.apply(turn);
    }
  });

  it('has working examples', () => {
    for (const [, text] of EXAMPLES) play(solved(), text);
  });
});

describe('picking', () => {
  it('turns the disc nearest to the click, preferring a free one, also on a centre', () => {
    const tip = PIECES.findIndex((p) => SHAPES[p.shape].name === 'tip' && p.center[0] > 0.9);
    for (const name of ['RU', 'RF', 'RD', 'RB']) expect(AXIS_NAMES[axisAt(solved(), tip, AXES[axis(name)])!]).toBe(name);
    const centre = PIECES.findIndex((p) => SHAPES[p.shape].name === 'centre' && p.colors[0] === 0);
    expect(axisAt(solved(), centre, AXES[axis('UF')])).toBe(axis('UF'));
    const s = play(solved(), 'RU');
    const own = s.members(axis('RU')).find((i) => SHAPES[PIECES[i].shape].name === 'tip')!;
    expect(s.canTurn(axisAt(s, own, AXES[axis('RF')])!)).toBe(true);
  });
});

describe('scramble', () => {
  it('is deterministic, legal from solved, and replays from its own text', () => {
    const a = scramblePortable(5);
    expect(scramblePortable(5).text).toBe(a.text);
    const s = hydrateScramble(model, a);
    const st = solved();
    for (const t of s.turns) expect(st.apply(t)).toBe(true);
    expect(same(play(solved(), a.text), st)).toBe(true);
    for (const t of [...s.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
    expect(st.isSolved()).toBe(true);
  }, 20_000);

  it('mixes the octahedron with algorithms, then breaks up the shape on every side and moves every kind of piece', () => {
    const meter = new ChunkMeter(OCTA_ROTATIONS);
    const moved = SHAPES.map(() => 0);
    const ends = new Set<string>();
    const SEEDS = 6;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s = scramble(model, seededRng(seed));
      const st = solved();
      let back = 0;
      s.turns.slice(0, s.mixed).forEach((t) => {
        expect(st.apply(t)).toBe(true);
        if (st.isOctahedron()) back++;
      });
      // One for the petals and one for the leaves of each vertex, and those that part neighbours; it never runs out of them.
      expect(back).toBeGreaterThan(12);
      expect(back).toBeLessThan(12 + MIX_LIMIT);
      expect(st.isOctahedron()).toBe(true);
      expect(mixing(st).placed).toBeLessThanOrEqual(MIX_PLACED);
      expect(mixing(st).home).toBeLessThan(0.24);
      // Kind by kind: an average once hid that no leaf and no lens ever came apart.
      const mixed = joinedShares(st);
      for (const p of PAIRS) expect(mixed[p.name], p.name).toBeLessThanOrEqual(p.most);
      const end = s.turns.slice(s.mixed);
      expect(end.length).toBeGreaterThanOrEqual(JUMBLE_MIN);
      end.forEach((t) => expect(st.apply(t)).toBe(true));
      expect(end.filter((t) => Math.abs(Math.cos(t.angle) + 1) > 1e-6).length).toBeGreaterThan(end.length / 2);
      expect(st.freeAxes().length).toBeGreaterThanOrEqual(MIN_FREE);
      const labels = PIECES.map((_, i) => meter.label(st.matrix(i)));
      expect(intactness(labels)).toBeLessThanOrEqual(JUMBLE_INTACT);
      expect(largestChunk(labels)).toBeLessThan(0.36);
      expect(calmestSide(st)).toBeGreaterThanOrEqual(JUMBLE_SIDE);
      expect(turnedHorns(st)).toBe(JUMBLE_HORNS);
      expect(placedShare(st)).toBeLessThan(0.05);
      const joined = joinedShares(st);
      for (const p of PAIRS) expect(joined[p.name], p.name).toBeLessThanOrEqual(p.most + 0.1);
      PIECES.forEach((p, i) => (moved[p.shape] += length(sub(st.center(i), p.center)) > 1e-3 ? 1 : 0));
      ends.add(labels.join());
    }
    expect(ends.size).toBe(SEEDS);
    SHAPES.forEach((s, k) => {
      const share = moved[k] / (SEEDS * PIECES.filter((p) => p.shape === k).length);
      if (s.name === 'centre') expect(share).toBe(0);
      else if (s.name === 'horn') expect(share).toBeCloseTo(0.5, 6);
      else expect(share, s.name).toBeGreaterThan(0.85);
    });
  }, 60_000);

  it('sees a whole face as no jumbling at all', () => {
    expect(calmestSide(solved())).toBe(0);
    expect(calmestSide(play(solved(), 'UF+'))).toBe(0);
  });
});

describe('algorithms', () => {
  // Pieces that end up in another place, by kind.
  const MOVES: Record<string, string> = {
    'Petal flip': 'petal 4, sliver 8, kite 4',
    'Petal flip with edge tips': 'edge tip 3, petal 4, sliver 8, kite 4',
    'Petal flip with tips': 'tip 2, edge tip 2, petal 4, sliver 6, kite 2',
    'Leaf and lens cycle': 'saddle 4, leaf bar 4, leaf tip 8, lens bar 4, lens tip 8',
    'Leaf, lens and tip cycle': 'tip 3, edge tip 6, saddle 4, leaf bar 4, leaf tip 8, lens bar 4, lens tip 8',
    'Leaf cycle with tips': 'tip 2, edge tip 4, saddle 4, leaf bar 4, leaf tip 8, lens bar 2, lens tip 4',
    'Leaf split': 'sliver 2, kite 2, leaf bar 2, leaf tip 2',
    'Lens split': 'tip 2, lens bar 2',
    'Lens split with edge tips': 'edge tip 4, lens bar 4, lens tip 4',
    'Kite split': 'edge tip 2, sliver 2, kite 4',
    'Far kite and tip swap': 'tip 2, edge tip 2, sliver 2, kite 2',
    'Far kite cycle': 'sliver 3, kite 3',
    'Far kite and leaf swap': 'edge tip 2, sliver 2, kite 2, leaf bar 2, leaf tip 4',
    'Far leaf and lens swap': 'leaf bar 2, leaf tip 4, lens bar 2, lens tip 4',
    'Far leaf and tip swap': 'tip 2, edge tip 4, leaf bar 2, leaf tip 4',
    'Kite and tip swap': 'tip 2, edge tip 2, sliver 2, kite 2',
    'Kite and lens swap': 'edge tip 2, sliver 2, kite 2, lens bar 2, lens tip 4',
    'Sliver and lens swap': 'sliver 4, kite 2, lens bar 2, lens tip 4',
    'Tip and lens swap': 'tip 2, edge tip 4, lens bar 2, lens tip 4',
    'Tip cycle with edges': 'tip 3, edge tip 6',
    'Lens cycle': 'lens bar 3, lens tip 6',
    'Tip cycle': 'tip 3',
    'Edge tip cycle': 'edge tip 3',
    'Leaf swap': 'tip 2, edge tip 4, leaf bar 2, leaf tip 4',
  };

  it('leave the octahedron at once and come back to it only at the end, with these pieces moved', () => {
    const got: Record<string, string> = {};
    for (const a of ALGORITHMS) {
      const s = solved();
      const turns = algorithmTurns(model, a, SYMMETRIES[0], false);
      turns.forEach((t, n) => {
        expect(s.apply(t), a.name).toBe(true);
        expect(s.isOctahedron(), `${a.name} ${n}`).toBe(n === turns.length - 1);
      });
      expect(s.freeAxes()).toHaveLength(24);
      expect(s.isSolved()).toBe(false);
      const count = new Map<string, number>();
      PIECES.forEach((p, i) => {
        const { name } = SHAPES[p.shape];
        if (length(sub(s.center(i), p.center)) > 1e-3) count.set(name, (count.get(name) ?? 0) + 1);
      });
      got[a.name] = [...count].map(([k, n]) => `${k} ${n}`).join(', ');
    }
    expect(got).toEqual(MOVES);
  });

  it('of the far kind take kites, slivers or leaves to another vertex', () => {
    const vertexOf = (v: Vec3) => {
      const k = v.map(Math.abs).indexOf(Math.max(...v.map(Math.abs)));
      return `${k}${v[k] > 0}`;
    };
    for (const a of ALGORITHMS.filter((x) => x.name.startsWith('Far'))) {
      const s = play(solved(), a.text);
      const far = PIECES.filter((p, i) => /kite|sliver|leaf/.test(SHAPES[p.shape].name) && vertexOf(p.center) !== vertexOf(s.center(i)));
      expect(far.length, a.name).toBeGreaterThanOrEqual(4);
    }
  });

  it('take tips off the bars of leaves and lenses, two or four at a time', () => {
    const parted = (name: string, pair: string) => {
      const { list } = PAIRS.find((p) => p.name === pair)!;
      return Math.round((1 - joinedShares(play(solved(), ALGORITHMS.find((a) => a.name === name)!.text))[pair]) * list.length);
    };
    expect(PAIRS.map((p) => p.list.length)).toEqual([48, 24, 48, 48, 24, 24, 24]);
    expect(parted('Leaf split', 'leaf bar and leaf tip')).toBe(2);
    expect(parted('Lens split', 'lens bar and lens tip')).toBe(4);
    expect(parted('Lens split with edge tips', 'lens bar and lens tip')).toBe(4);
    expect(parted('Kite split', 'kite and sliver')).toBe(6);
  });

  it('can between them move every piece except the centres and the horns', () => {
    const moved = new Set<number>();
    for (const a of ALGORITHMS) {
      for (const g of SYMMETRIES) {
        const s = solved();
        for (const t of algorithmTurns(model, a, g, false)) s.apply(t, false);
        PIECES.forEach((p, i) => length(sub(s.center(i), p.center)) > 1e-3 && moved.add(i));
      }
    }
    const still = PIECES.flatMap((p, i) => (moved.has(i) ? [] : [SHAPES[p.shape].name]));
    expect(new Set(still)).toEqual(new Set(['centre', 'horn']));
    expect(still).toHaveLength(32);
  }, 30_000);

  it('work from every side of the puzzle, mirrored too, and backwards', () => {
    expect(SYMMETRIES).toHaveLength(48);
    for (const a of ALGORITHMS) {
      for (const g of SYMMETRIES) {
        const s = solved();
        for (const inverse of [false, true]) for (const t of algorithmTurns(model, a, g, inverse)) expect(s.apply(t), a.name).toBe(true);
        expect(same(s, solved()), a.name).toBe(true);
      }
    }
  }, 30_000);
});
