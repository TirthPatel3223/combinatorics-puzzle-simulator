import { describe, expect, it } from 'vitest';
import { CORE_RADIUS, FACE_COLORS } from '../../src/cloveroctahedron/config';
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
} from '../../src/cloveroctahedron/geometry';
import { formatMove, invertMove, nameTurn, parseSequence, resolveMove } from '../../src/cloveroctahedron/notation';
import { axisAt } from '../../src/cloveroctahedron/pick';
import { PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, inShape } from '../../src/cloveroctahedron/pieces';
import { SHAPE_SAMPLES } from '../../src/cloveroctahedron/samples';
import {
  EXAMPLES,
  JUMBLE_MIN,
  JUMBLE_MOVES,
  JUMBLE_SIDE,
  MIN_FREE,
  MIX_PLACED,
  MOVABLE,
  PAIRS,
  SWAP,
  SWAPS,
  VERTEX_CYCLE,
  calmestSide,
  joinedShares,
  placedShare,
  readScramble,
  scramble,
  seededRng,
} from '../../src/cloveroctahedron/scramble';
import { CloverOctScrambler } from '../../src/cloveroctahedron/scrambler';
import { CloverOctModel, CloverOctState, halfTurn, invertTurn } from '../../src/cloveroctahedron/state';
import { ChunkMeter, largestChunk } from '../../src/puzzle/jumble';
import { type Vec3, axisAngleMat3, length, mat3Mul, mat3Transpose, mat3Vec, sub } from '../../src/puzzle/vec';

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
    expect(FACE_COLORS.map((c) => c.toString(16))).toEqual(['d4302f', 'f9a6c', 'f1e43c', '2f62d2', 'ff7d1e', 'ff80cf', 'b3b7c8', '7e3f9c']);
    expect(FACE_NAMES).toEqual(['URF', 'URB', 'DRB', 'DRF', 'DLF', 'ULF', 'ULB', 'DLB']);
  });

});

describe('pieces', () => {
  it('has 98 pieces and 22 stickers on every face', () => {
    const count: Record<string, number> = {};
    PIECES.forEach((p) => (count[SHAPES[p.shape].name] = (count[SHAPES[p.shape].name] ?? 0) + 1));
    expect(count).toEqual({ tip: 6, 'edge tip': 24, petal: 24, blade: 24, lens: 12, centre: 8 });
    expect(PIECE_COUNT).toBe(98);
    expect(STICKER_COUNT).toBe(176);
    const perFace = new Array(8).fill(0);
    PIECES.forEach((p) => p.colors.forEach((f) => perFace[f]++));
    expect(perFace).toEqual(new Array(8).fill(22));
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
  it('carries 8 pieces with every disc, as published, and never a centre', () => {
    const s = solved();
    expect(s.freeAxes()).toHaveLength(24);
    AXES.forEach((_, k) => {
      const count: Record<string, number> = {};
      for (const i of s.members(k)) count[SHAPES[PIECES[i].shape].name] = (count[SHAPES[PIECES[i].shape].name] ?? 0) + 1;
      expect(count).toEqual({ tip: 1, 'edge tip': 3, petal: 2, blade: 1, lens: 1 });
    });
  });

  it('stops at 94.5° and 180° from solved, both ways', () => {
    for (const dir of [1, -1] as const) expect(solved().stops(0, dir).map((x) => +(x.angle * DEG).toFixed(1))).toEqual([94.5, 180, 265.5]);
  });

  it('frees both neighbours round the equator at 180°, and one beside it at 94.5°, as on video', () => {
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

  it('leaves out no angle that would free a neighbour, and blocks for a real reason', () => {
    // Every degree, on a solved and on a jumbled puzzle: away from the stops the turned disc holds all four neighbours fast.
    const step = Math.PI / 180;
    for (const text of ['', 'UF+ UR+ RF']) {
      const s = play(solved(), text);
      for (const k of s.freeAxes().slice(0, 5)) {
        const members = s.members(k);
        const stops = s.stops(k).map((x) => x.angle);
        for (let a = step; a < 2 * Math.PI; a += step) {
          if (stops.some((x) => Math.abs(x - a) < 0.03) || a < 0.03 || a > 2 * Math.PI - 0.03) continue;
          const turn = axisAngleMat3(AXES[k], a);
          for (const n of NEIGHBOURS[k]) {
            const crossed = members.some((i) => {
              const { pts } = SHAPE_SAMPLES[PIECES[i].shape];
              const m = mat3Mul(turn, s.matrix(i));
              let [inside, outside] = [false, false];
              for (let q = 0; q < pts.length && !(inside && outside); q += 3) {
                const d = coneDistance(mat3Vec(m, [pts[q], pts[q + 1], pts[q + 2]]), AXES[n]);
                if (d < -0.004) inside = true;
                else if (d > 0.004) outside = true;
              }
              return inside && outside;
            });
            expect(crossed, `${text} ${AXIS_NAMES[k]} ${(a * DEG).toFixed(1)} ${AXIS_NAMES[n]}`).toBe(true);
          }
        }
      }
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

/** Pieces of each kind that are not in their own place. */
const moved = (st: CloverOctState) => {
  const count: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    const { name } = SHAPES[p.shape];
    if (length(sub(st.center(i), p.center)) > 1e-3) count[name] = (count[name] ?? 0) + 1;
  });
  return count;
};

describe('trading pieces', () => {
  it('leaves the octahedron and comes back with these pieces moved', () => {
    for (const [text, pieces] of [[SWAP, { tip: 2, 'edge tip': 4, lens: 2 }], [VERTEX_CYCLE, { tip: 3 }]] as const) {
      const s = solved();
      const list = parseSequence(text);
      list.forEach((m, n) => {
        expect(s.apply(resolveMove(s, m)!)).toBe(true);
        if (n === 0 || n === list.length - 1) expect(s.isOctahedron(), `${text} ${n}`).toBe(n > 0);
      });
      expect(moved(s)).toEqual(pieces);
      expect(s.isSolved()).toBe(false);
    }
  });

  it('keeps lenses on their equator, as owners report, but lets vertices go anywhere', () => {
    const equator = (p: Vec3) => p.findIndex((x) => Math.abs(x) < 1e-6);
    const places = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const { turns, mixed } = scramble(model, seededRng(seed));
      const s = solved();
      turns.slice(0, mixed).forEach((t) => s.apply(t));
      PIECES.forEach((p, i) => {
        const { name } = SHAPES[p.shape];
        if (name === 'lens') expect(equator(s.center(i))).toBe(equator(p.center));
        if (name === 'tip') places.add(`${i} ${s.center(i).map((x) => Math.round(x))}`);
        if (/petal|blade|centre/.test(name)) expect(length(sub(s.center(i), p.center))).toBeLessThan(1e-9);
      });
    }
    expect(places.size).toBeGreaterThan(24);
  });
});

describe('scramble', () => {
  it('is deterministic, legal from solved, and replays from its own text', () => {
    const a = scramble(model, seededRng(5));
    expect(scramble(new CloverOctModel(), seededRng(5)).text).toBe(a.text);
    const st = solved();
    for (const t of a.turns) expect(st.apply(t)).toBe(true);
    const again = solved();
    for (const t of readScramble(model, a.text)) expect(again.apply(t)).toBe(true);
    expect(same(again, st)).toBe(true);
    for (const t of [...a.turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
    expect(same(st, solved())).toBe(true);
  });

  it('mixes the octahedron, then breaks it up on every side and moves every kind of piece', () => {
    const meter = new ChunkMeter(OCTA_ROTATIONS);
    const SEEDS = 8;
    const home: Record<string, number> = {};
    const joined: Record<string, number> = {};
    const ends = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { turns, mixed } = scramble(model, seededRng(seed));
      const st = solved();
      turns.slice(0, mixed).forEach((t) => expect(st.apply(t)).toBe(true));
      expect(mixed).toBeGreaterThanOrEqual(6 * SWAPS);
      expect(st.isOctahedron()).toBe(true);
      expect(placedShare(st, MOVABLE)).toBeLessThanOrEqual(MIX_PLACED);
      const walk = turns.slice(mixed);
      expect(walk.length).toBeGreaterThanOrEqual(JUMBLE_MIN);
      expect(walk.length).toBeLessThanOrEqual(JUMBLE_MOVES);
      walk.forEach((t) => expect(st.apply(t)).toBe(true));
      expect(st.freeAxes().length).toBeGreaterThanOrEqual(MIN_FREE);
      expect(calmestSide(st)).toBeGreaterThan(JUMBLE_SIDE - 0.1);
      const labels = PIECES.map((_, i) => meter.label(st.matrix(i)));
      expect(largestChunk(labels)).toBeLessThan(0.35);
      ends.add(labels.join());
      for (const { name } of SHAPES) home[name] = (home[name] ?? 0) + placedShare(st, [name]) / SEEDS;
      for (const [name, share] of Object.entries(joinedShares(st))) joined[name] = (joined[name] ?? 0) + share / SEEDS;
    }
    expect(ends.size).toBe(SEEDS);
    // Kind by kind, because an average hides a kind that never moves.
    for (const name of ['tip', 'edge tip', 'lens', 'petal']) expect(home[name], name).toBeLessThan(0.25);
    expect(home.blade).toBeLessThan(0.55);
    expect(home.centre).toBe(1);
    expect(Object.keys(joined)).toEqual(PAIRS.map((p) => p.name));
    for (const name of ['tip and edge tip', 'edge tip and petal', 'blade and lens', 'petal and centre']) expect(joined[name], name).toBeLessThan(0.25);
    for (const name of ['petal and blade', 'blade and centre']) expect(joined[name], name).toBeLessThan(0.55);
  });

  it('comes from the worker, or from the page if the worker fails', () => {
    const { text } = scramble(model, seededRng(3));
    const worker = { postMessage: () => {}, terminate: () => {}, onmessage: null, onerror: null } as unknown as Worker;
    const s = new CloverOctScrambler(model, () => worker);
    const got: string[] = [];
    const take = (turns: readonly { name: string }[]) => got.push(turns.map((t) => t.name).join(' '));
    s.request(take);
    expect(got).toEqual([]);
    worker.onmessage!({ data: text } as MessageEvent);
    expect(got).toEqual([text]);
    s.request(take);
    worker.onerror!({} as ErrorEvent);
    expect(got).toHaveLength(2);
    expect(play(solved(), got[1]).isSolved()).toBe(false);
  });

  it('sees a whole face as no jumbling at all', () => {
    expect(calmestSide(solved())).toBe(0);
    expect(calmestSide(play(solved(), 'UF+'))).toBe(0);
  });
});
