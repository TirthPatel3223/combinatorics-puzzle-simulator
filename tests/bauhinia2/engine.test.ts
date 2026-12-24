import { describe, expect, it } from 'vitest';
import { FACE_COLORS } from '../../src/bauhinia2/config';
import {
  AXES,
  AXIS_COUNT,
  AXIS_FACES,
  AXIS_NAMES,
  CUT_CENTERS,
  DODECA_ROTATIONS,
  EDGE_NEIGHBOURS,
  FACE_NAMES,
  FACE_NEIGHBOURS,
  FACE_NORMAL,
  NEIGHBOURS,
  bodyValue,
} from '../../src/bauhinia2/geometry';
import { formatMove, invertMove, nameTurn, parseSequence, resolveMove } from '../../src/bauhinia2/notation';
import { axisAt } from '../../src/bauhinia2/pick';
import { PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, inCap, ringOf } from '../../src/bauhinia2/pieces';
import { SHAPE_SAMPLES } from '../../src/bauhinia2/samples';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from '../../src/bauhinia2/algorithms';
import {
  ALGORITHM_COUNT,
  EXAMPLES,
  JUMBLE_INTACT,
  JUMBLE_MIN,
  JUMBLE_SIDE,
  MIN_FREE,
  calmestSide,
  hydrateScramble,
  mixing,
  scramble,
  scramblePortable,
  seededRng,
} from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState, invertTurn, thirdTurn } from '../../src/bauhinia2/state';
import { CORE_RADIUS, CUT_RADIUS } from '../../src/bauhinia2/config';
import { ChunkMeter, intactness, largestChunk } from '../../src/puzzle/jumble';
import { type Vec3, cross, dot, length, mat3Transpose, mat3Vec, scale, sub } from '../../src/puzzle/vec';

const model = new BauhiniaModel();
const solved = () => BauhiniaState.solved(model);
const DEG = 180 / Math.PI;

function play(st: BauhiniaState, text: string): BauhiniaState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    expect(st.apply(turn!)).toBe(true);
  }
  return st;
}
const same = (a: BauhiniaState, b: BauhiniaState) =>
  PIECES.every((_, i) => a.matrix(i).every((v, k) => Math.abs(v - b.matrix(i)[k]) < 1e-9));

describe('geometry', () => {
  it('has 20 corners, each with 3 neighbours along edges and 6 across faces', () => {
    expect(AXIS_COUNT).toBe(20);
    expect(AXIS_NAMES.join('')).toBe('ABCDEFGHIJKLMNOPQRST');
    AXES.forEach((a, i) => {
      expect(length(a)).toBeCloseTo(1, 12);
      expect(EDGE_NEIGHBOURS[i]).toHaveLength(3);
      expect(FACE_NEIGHBOURS[i]).toHaveLength(6);
    });
  });

  it('overlaps exactly those nine caps with each cap', () => {
    AXES.forEach((_, i) =>
      AXES.forEach((__, j) => {
        if (i === j) return;
        expect(length(sub(CUT_CENTERS[i], CUT_CENTERS[j])) < 2 * CUT_RADIUS, `${i} ${j}`).toBe(NEIGHBOURS[i].includes(j));
      }),
    );
  });

  it('reaches just past the next corners and past the face centres, which sets the corners and centres free', () => {
    const corner = (i: number): Vec3 => scale(AXES[i], 1 / dot(AXES[i], FACE_NORMAL[AXIS_FACES[i][0]]));
    for (const j of EDGE_NEIGHBOURS[0]) expect(inCap(corner(j), AXES[0])).toBe(true);
    for (const j of FACE_NEIGHBOURS[0]) expect(inCap(corner(j), AXES[0])).toBe(false);
    for (const f of AXIS_FACES[0]) expect(inCap(FACE_NORMAL[f], AXES[0])).toBe(true);
  });

  it('puts blue, red, green, purple, yellow clockwise round white, as on the shop photo', () => {
    const f = (n: string) => FACE_NAMES.indexOf(n);
    const ring = ['BR', 'R', 'F', 'L', 'BL'].map(f);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 5];
      expect(dot(FACE_NORMAL[a], FACE_NORMAL[b])).toBeGreaterThan(0.4);
      expect(dot(cross(FACE_NORMAL[a], FACE_NORMAL[b]), FACE_NORMAL[f('U')])).toBeLessThan(0);
    });
    expect(new Set(FACE_COLORS).size).toBe(12);
  });
});

describe('pieces', () => {
  it('has the published counts: 12 centres, 20 corners, 30 edges, 60 petals, 60 triangles', () => {
    const count = Object.fromEntries(SHAPES.map((s, k) => [s.name, PIECES.filter((p) => p.shape === k).length]));
    expect(count).toEqual({ corner: 20, edge: 30, petal: 60, triangle: 60, centre: 12 });
    expect(PIECE_COUNT).toBe(182);
    expect(STICKER_COUNT).toBe(252);
    const perFace = new Array(12).fill(0);
    PIECES.forEach((p) => p.colors.forEach((f) => perFace[f]++));
    expect(perFace).toEqual(new Array(12).fill(21));
  });

  it('fills the solid outside the core ball: every point is in exactly one piece', () => {
    const rng = seededRng(4);
    let tested = 0;
    while (tested < 5000) {
      const p: Vec3 = [rng() * 2.52 - 1.26, rng() * 2.52 - 1.26, rng() * 2.52 - 1.26];
      if (bodyValue(p) > 1 || length(p) < CORE_RADIUS) continue;
      tested++;
      const owners = PIECES.filter(({ shape, orientation }) => {
        const q = mat3Vec(mat3Transpose(orientation), p);
        const s = SHAPES[shape];
        return s.inside.every((k) => inCap(q, AXES[k])) && s.outside.every((k) => !inCap(q, AXES[k]));
      });
      expect(owners).toHaveLength(1);
    }
  });

  it('keeps every sample on its own side of all 20 cuts', () => {
    SHAPES.forEach((s, k) => {
      const { pts, count } = SHAPE_SAMPLES[k];
      expect(count).toBeGreaterThan(200);
      for (let i = 0; i < pts.length; i += 3) {
        CUT_CENTERS.forEach((c, a) => {
          const d = Math.hypot(pts[i] - c[0], pts[i + 1] - c[1], pts[i + 2] - c[2]) - CUT_RADIUS;
          if (s.inside.includes(a)) expect(d).toBeLessThan(1e-6);
          else expect(d).toBeGreaterThan(-1e-6);
        });
      }
    });
  });
});

describe('turning', () => {
  it('carries 31 pieces: 4 corners, 6 edges... with every corner', () => {
    const s = solved();
    expect(s.freeAxes()).toHaveLength(20);
    AXES.forEach((_, k) => {
      const kinds = s.members(k).map((i) => SHAPES[PIECES[i].shape].name);
      expect(kinds.filter((n) => n === 'corner')).toHaveLength(4);
      expect(kinds.filter((n) => n === 'edge')).toHaveLength(3);
      expect(kinds.filter((n) => n === 'petal')).toHaveLength(9);
      expect(kinds.filter((n) => n === 'triangle')).toHaveLength(12);
      expect(kinds.filter((n) => n === 'centre')).toHaveLength(3);
    });
  });

  it('keeps the shape under 120° turns, of order 3', () => {
    AXES.forEach((_, k) => {
      const s = solved();
      const t = thirdTurn(model, k, 1);
      for (let n = 1; n <= 3; n++) {
        expect(s.apply(t)).toBe(true);
        expect(s.isDodecahedron()).toBe(true);
        expect(s.isSolved()).toBe(n === 3);
      }
      expect(same(s, solved())).toBe(true);
    });
  });

  it('stops at 44.48°, 75.52° and 120°, each jumbling stop freeing three of the nine neighbours', () => {
    const s = solved();
    const half = s.stops(0, -1).filter((x) => x.angle < Math.PI);
    expect(half.map((x) => +(x.angle * DEG).toFixed(2))).toEqual([44.48, 75.52, 120, 164.48]);
    for (const { turn, angle } of half) {
      const t = s.clone();
      t.apply(turn);
      const jumbled = Math.abs(angle * DEG - 120) > 1;
      expect(t.isDodecahedron()).toBe(!jumbled);
      const free = NEIGHBOURS[0].filter((k) => t.canTurn(k));
      expect(free).toHaveLength(jumbled ? 3 : 9);
      // Only caps across a face can line up; the ones along an edge stay blocked.
      if (jumbled) for (const k of free) expect(FACE_NEIGHBOURS[0]).toContain(k);
      // Caps that do not overlap this one never notice.
      AXES.forEach((_, k) => {
        if (k !== 0 && !NEIGHBOURS[0].includes(k)) expect(t.canTurn(k)).toBe(true);
      });
    }
  });

  it('refuses a blocked turn and changes nothing', () => {
    const s = play(solved(), 'A+');
    const k = EDGE_NEIGHBOURS[0][0];
    const before = s.clone();
    expect(s.canTurn(k)).toBe(false);
    expect(s.apply(thirdTurn(model, k, 1))).toBe(false);
    expect(same(s, before)).toBe(true);
    expect(resolveMove(s, { axis: k, index: 0, dir: 1 })).toBeNull();
  });

  it('never leaves a moving piece in the way: turned pieces stay on their side of the cut', () => {
    // Everything that turns is inside a ball that turns into itself, and everything else is outside it.
    const s = play(solved(), 'A+');
    const k = FACE_NEIGHBOURS[0].find((j) => s.canTurn(j))!;
    const moving = new Set(s.members(k));
    PIECES.forEach((p, i) => {
      const { pts } = SHAPE_SAMPLES[p.shape];
      for (let q = 0; q < pts.length; q += 3) {
        const d = length(sub(mat3Vec(s.matrix(i), [pts[q], pts[q + 1], pts[q + 2]]), CUT_CENTERS[k])) - CUT_RADIUS;
        if (moving.has(i)) expect(d).toBeLessThan(0.009);
        else expect(d).toBeGreaterThan(-0.009);
      }
    });
  });

  it('counts a turned-over solved puzzle as solved', () => {
    // Two opposite caps turned together with everything between is a whole rotation; equal-coloured petals may swap.
    const s = play(solved(), "A B A' B'");
    expect(s.isDodecahedron()).toBe(true);
    expect(s.isSolved()).toBe(false);
    expect(play(s, "B A B' A'").isSolved()).toBe(true);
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
    expect(s.isDodecahedron()).toBe(false);
    for (const t of done.reverse()) expect(s.apply(invertTurn(model, t))).toBe(true);
    expect(s.isSolved()).toBe(true);
    expect(same(s, solved())).toBe(true);
  });
});

describe('notation', () => {
  it('reads turns, stops, brackets, inverses and repeats', () => {
    const text = (s: string) => parseSequence(s).map(formatMove).join(' ');
    expect(text("a B' C+ D2- t3+")).toBe("A B' C+ D2- T3+");
    expect(text("[A B']'")).toBe("B A'");
    expect(text('(A G-) X 2')).toBe('A G- A G-');
    expect(invertMove(parseSequence('A2+')[0])).toEqual(parseSequence('A2-')[0]);
    expect(() => parseSequence('Z')).toThrow();
    expect(() => parseSequence('A B 7')).toThrow();
  });

  it('turns clockwise seen from outside without a mark', () => {
    const t = resolveMove(solved(), parseSequence('A')[0])!;
    expect(t.angle * DEG).toBeCloseTo(-120, 9);
    // A piece next to corner A goes the way a clock hand does for a viewer outside.
    const a = AXES[0];
    const b = AXES[EDGE_NEIGHBOURS[0][0]];
    const moved = mat3Vec(model.table.get(t.rotId), b);
    expect(dot(cross(b, moved), a)).toBeLessThan(0);
  });

  it('names every turn so that the name means the same turn again', () => {
    const rng = seededRng(12);
    const s = solved();
    for (let i = 0; i < 60; i++) {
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
  it('turns the corner nearest to the click, preferring a free one', () => {
    const face = 1;
    const centre = PIECES.findIndex((p) => SHAPES[p.shape].name === 'centre' && p.colors[0] === face);
    for (const k of ringOf(face)) {
      const p: Vec3 = [0, 1, 2].map((i) => FACE_NORMAL[face][i] + 0.1 * AXES[k][i]) as unknown as Vec3;
      expect(axisAt(solved(), centre, p)).toBe(k);
    }
    const s = play(solved(), 'A+');
    const blocked = EDGE_NEIGHBOURS[0][0];
    const own = s.members(0).find((i) => SHAPES[PIECES[i].shape].name === 'corner')!;
    expect(s.canTurn(axisAt(s, own, AXES[blocked])!)).toBe(true);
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
  });

  it('mixes every kind of piece, then breaks up the shape on every side', () => {
    const meter = new ChunkMeter(DODECA_ROTATIONS);
    const moved = SHAPES.map(() => 0);
    const ends = new Set<string>();
    const SEEDS = 8;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s = scramble(model, seededRng(seed));
      const st = solved();
      let back = 0;
      s.turns.slice(0, s.mixed).forEach((t) => {
        const was = st.isDodecahedron();
        expect(st.apply(t)).toBe(true);
        if (!was && st.isDodecahedron()) back++;
      });
      // Every algorithm left the shape and came back to it.
      expect(back).toBe(ALGORITHM_COUNT);
      const m = mixing(st);
      expect(m.placed).toBeLessThan(0.12);
      expect(m.home).toBeLessThan(0.2);
      expect(m.joined).toBeLessThan(0.1);
      PIECES.forEach((p, i) => (moved[p.shape] += length(sub(st.center(i), p.center)) > 1e-3 ? 1 : 0));
      const end = s.turns.slice(s.mixed);
      expect(end.length).toBeGreaterThanOrEqual(JUMBLE_MIN);
      end.forEach((t) => expect(st.apply(t)).toBe(true));
      // A good part of the walk really jumbles.
      expect(end.filter((t) => Math.abs(Math.cos(t.angle) + 0.5) > 1e-6).length).toBeGreaterThan(end.length / 3);
      expect(st.freeAxes().length).toBeGreaterThanOrEqual(MIN_FREE);
      const labels = PIECES.map((_, i) => meter.label(st.matrix(i)));
      expect(intactness(labels)).toBeLessThanOrEqual(JUMBLE_INTACT);
      expect(largestChunk(labels)).toBeLessThan(0.4);
      expect(calmestSide(st)).toBeGreaterThanOrEqual(JUMBLE_SIDE);
      ends.add(`${labels.join()}`);
    }
    expect(ends.size).toBe(SEEDS);
    SHAPES.forEach((s, k) => expect(moved[k] / (SEEDS * PIECES.filter((p) => p.shape === k).length), s.name).toBeGreaterThan(0.75));
  }, 60_000);

  it('sees a whole face as no jumbling at all', () => {
    expect(calmestSide(solved())).toBe(0);
    // One jumbled corner leaves the faces that do not touch it whole.
    expect(calmestSide(play(solved(), 'A+'))).toBe(0);
  });
});

describe('algorithms', () => {
  // What each one moves: corners/edges/petals/triangles/centres that end up in another place.
  const MOVES: Record<string, string> = {
    'Small cycle': '3/0/3/9/3',
    'Small split': '4/3/10/15/4',
    'Three corners': '9/9/27/36/9',
    'Three corners, near': '8/9/26/33/8',
    'Two corners': '9/8/23/30/6',
    'Four corners': '9/9/26/31/6',
    'Four corners, near': '9/8/24/30/7',
    'Scattered cap': '3/3/9/12/3',
    'Scattered cap, two setups': '3/3/9/12/3',
    'Far cycle': '0/3/10/14/4',
  };

  it('leave the dodecahedron at once and come back to it only at the end, with these pieces moved', () => {
    const got: Record<string, string> = {};
    for (const a of ALGORITHMS) {
      const s = solved();
      const turns = algorithmTurns(model, a, SYMMETRIES[0], false);
      turns.forEach((t, n) => {
        expect(s.apply(t), a.name).toBe(true);
        expect(s.isDodecahedron(), `${a.name} ${n}`).toBe(n === turns.length - 1);
      });
      expect(s.freeAxes()).toHaveLength(20);
      got[a.name] = SHAPES.map((_, k) => PIECES.filter((p, i) => p.shape === k && length(sub(s.center(i), p.center)) > 1e-3).length).join('/');
    }
    expect(got).toEqual(MOVES);
  });

  it('work from every side of the puzzle, mirrored too, and backwards', () => {
    expect(SYMMETRIES).toHaveLength(120);
    for (const a of ALGORITHMS) {
      for (const [k, g] of SYMMETRIES.entries()) {
        if (k % 7) continue;
        const s = solved();
        for (const inverse of [false, true]) for (const t of algorithmTurns(model, a, g, inverse)) expect(s.apply(t), a.name).toBe(true);
        expect(same(s, solved()), a.name).toBe(true);
      }
    }
  });
});
