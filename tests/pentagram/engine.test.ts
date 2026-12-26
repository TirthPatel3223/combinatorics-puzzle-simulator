import { describe, expect, it } from 'vitest';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from '../../src/pentagram/algorithms';
import { CIRCUMRADIUS, CUT_DEPTH, EDGE_MM, FACE_COLORS, MM } from '../../src/pentagram/config';
import { AXES, AXIS_COUNT, AXIS_NAMES, DODECA_ROTATIONS, EDGE_NEIGHBOURS, FACE_NAMES, FACE_NEIGHBOURS, FACE_NORMAL, NEIGHBOURS } from '../../src/pentagram/geometry';
import { formatMove, invertMove, nameTurn, parseSequence, resolveMove } from '../../src/pentagram/notation';
import { axisAt } from '../../src/pentagram/pick';
import { ALL_PIECES, PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, ringOf } from '../../src/pentagram/pieces';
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
} from '../../src/pentagram/scramble';
import { PentagramModel, PentagramState, invertTurn, thirdTurn } from '../../src/pentagram/state';
import { ChunkMeter, intactness, largestChunk } from '../../src/puzzle/jumble';
import { halfSpace } from '../../src/puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { type Vec3, cross, dot, length, mat3Vec, scale, sub } from '../../src/puzzle/vec';

const EDGE = EDGE_MM * MM;
const model = new PentagramModel();
const solved = () => PentagramState.solved(model);
const DEG = 180 / Math.PI;

function play(st: PentagramState, text: string): PentagramState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    expect(st.apply(turn!)).toBe(true);
  }
  return st;
}
const same = (a: PentagramState, b: PentagramState) =>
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

  it('cuts through the middles of edges', () => {
    const corner = (i: number): Vec3 => scale(AXES[i], CIRCUMRADIUS);
    let hits = 0;
    AXES.forEach((_, i) =>
      EDGE_NEIGHBOURS[i].forEach((j) => {
        const mid = scale([0, 1, 2].map((c) => corner(i)[c] + corner(j)[c]) as unknown as Vec3, 0.5);
        const on = AXES.filter((a) => Math.abs(dot(a, mid) - CUT_DEPTH) < 1e-12).length;
        expect(on).toBe(4);
        hits += on;
      }),
    );
    expect(hits).toBe(20 * 3 * 4);
    expect(CUT_DEPTH / CIRCUMRADIUS).toBeCloseTo((1 + Math.sqrt(5)) / 6, 12);
  });

  it('has the colours the way round that the photos show', () => {
    const f = (n: string) => FACE_NAMES.indexOf(n);
    const clockwise = (names: string[]) => {
      const [a, b, c] = names.map((n) => FACE_NORMAL[f(n)]);
      expect(dot(cross(a, b), c)).toBeLessThan(0);
      expect(Math.min(dot(a, b), dot(b, c), dot(a, c))).toBeGreaterThan(0.4);
    };
    // white on top, red on the left, blue on the right (pm-00); yellow top, blue left, light green right (pm-06)
    clockwise(['U', 'BR', 'R']);
    clockwise(['BL', 'B', 'BR']);
    expect(new Set(FACE_COLORS).size).toBe(12);
  });
});

describe('pieces', () => {
  it('has the counts of the museum signature F12 C20 X60 T60, and O E30 C20 hidden', () => {
    const count = Object.fromEntries(SHAPES.map((s, k) => [s.name, ALL_PIECES.filter((p) => p.shape === k).length]));
    expect(count).toEqual({ corner: 20, triangle: 60, tip: 60, centre: 12, edge: 30, axle: 20 });
    expect(PIECE_COUNT).toBe(152);
    expect(STICKER_COUNT).toBe(192);
    const perFace = new Array(12).fill(0);
    PIECES.forEach((p) => p.colors.forEach((f) => perFace[f]++));
    expect(perFace).toEqual(new Array(12).fill(16));
    expect(SHAPES.map((s) => s.stickers.length)).toEqual([3, 1, 1, 1, 0, 0]);
  });

  it('fills the solid: the volumes of the pieces and the core add up', () => {
    const volume = (poly: ConvexPolyhedron) => {
      let v = 0;
      for (const f of poly.faces) for (let i = 1; i + 1 < f.verts.length; i++) v += dot(poly.vertices[f.verts[0]], cross(poly.vertices[f.verts[i]], poly.vertices[f.verts[i + 1]])) / 6;
      return v;
    };
    const core = polyhedronFromPlanes(AXES.map((a) => halfSpace(a, CUT_DEPTH)))!;
    const total = ALL_PIECES.reduce((n, p) => n + volume(SHAPES[p.shape].poly), volume(core));
    expect(total).toBeCloseTo(volume(polyhedronFromPlanes(FACE_NORMAL.map((n) => halfSpace(n, 1)))!), 9);
  });

  it('has the faces of the sticker sheet: 5 kites, 5 flat triangles, 5 tips and a pentagon', () => {
    const area = (p: readonly Vec3[]) => length(p.slice(1, -1).reduce<Vec3>((a, q, i) => { const c = cross(sub(q, p[0]), sub(p[i + 2], p[0])); return [a[0] + c[0], a[1] + c[1], a[2] + c[2]]; }, [0, 0, 0])) / 2;
    const [kite, flat, tip, middle] = SHAPES.slice(0, 4).map((s) => s.stickers[0].polygon);
    expect([kite, flat, tip, middle].map((p) => p.length)).toEqual([3, 3, 3, 5]);
    const face = 5 * (area(kite) + area(flat) + area(tip)) + area(middle);
    expect(face).toBeCloseTo((5 / 4) * EDGE ** 2 * Math.sqrt(1 + 2 / Math.sqrt(5)), 9);
  });
});

describe('turning', () => {
  it('carries 28 visible pieces and 4 hidden ones with every corner', () => {
    const s = solved();
    expect(s.freeAxes()).toHaveLength(20);
    AXES.forEach((_, k) => {
      const kinds = s.members(k).map((i) => SHAPES[ALL_PIECES[i].shape].name);
      expect(kinds.filter((n) => n === 'corner')).toHaveLength(4);
      expect(kinds.filter((n) => n === 'edge')).toHaveLength(3);
      expect(kinds.filter((n) => n === 'axle')).toHaveLength(1);
      expect(kinds.filter((n) => n === 'triangle')).toHaveLength(9);
      expect(kinds.filter((n) => n === 'tip')).toHaveLength(12);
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
    // Everything that turns is beyond a plane that turns into itself, and everything else is on its other side.
    const s = play(solved(), 'A+');
    const k = FACE_NEIGHBOURS[0].find((j) => s.canTurn(j))!;
    const moving = new Set(s.members(k));
    ALL_PIECES.forEach((p, i) => {
      for (const v of SHAPES[p.shape].poly.vertices) {
        const d = dot(mat3Vec(s.matrix(i), v), AXES[k]) - CUT_DEPTH;
        if (moving.has(i)) expect(d).toBeGreaterThan(-1e-9);
        else expect(d).toBeLessThan(1e-9);
      }
    });
  });

  it('is never blocked by a hidden piece alone', () => {
    const rng = seededRng(31);
    for (let run = 0; run < 6; run++) {
      const s = solved();
      for (let n = 0; n < 40; n++) {
        const free = s.freeAxes();
        if (!free.length) break;
        const stops = s.stops(free[Math.floor(rng() * free.length)], 1);
        if (!stops.length) continue;
        s.apply(stops[Math.floor(rng() * stops.length)].turn);
        for (let i = PIECE_COUNT; i < ALL_PIECES.length; i++) {
          for (const k of s.freeAxes()) {
            const d = SHAPES[ALL_PIECES[i].shape].poly.vertices.map((v) => dot(mat3Vec(s.matrix(i), v), AXES[k]) - CUT_DEPTH);
            expect(Math.min(Math.max(...d), -Math.min(...d))).toBeLessThan(1e-6);
          }
        }
      }
    }
  });

  it('reaches the jumbled positions of the photos', () => {
    // tools/pentagram/turn_fit.py measures 44.3° on the museum's; match.gen.ts reads L4+ J2- off TheCubicle's.
    expect(solved().stops(2, -1)[0].angle * DEG).toBeCloseTo(44.4775, 3);
    const s = play(solved(), 'L4+ J2-');
    expect(s.outOfShapeCount()).toBeGreaterThan(40);
    expect(s.isDodecahedron()).toBe(false);
  });

  it('counts a turned-over solved puzzle as solved', () => {
    // Two opposite caps turned together with everything between is a whole rotation; equal-coloured triangles may swap.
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
    const moved = SHAPES.slice(0, 4).map(() => 0);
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
      for (const [kinds, share] of Object.entries(m.joined)) expect(share, kinds).toBeLessThan(kinds.includes('centre') ? 0.25 : 0.1);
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
    SHAPES.slice(0, 4).forEach((s, k) => expect(moved[k] / (SEEDS * PIECES.filter((p) => p.shape === k).length), s.name).toBeGreaterThan(0.75));
  }, 60_000);

  it('sees a whole face as no jumbling at all', () => {
    expect(calmestSide(solved())).toBe(0);
    // One jumbled corner leaves the faces that do not touch it whole.
    expect(calmestSide(play(solved(), 'A+'))).toBe(0);
  });
});

describe('algorithms', () => {
  // What each one moves: corners/triangles/tips/centres that end up in another place.
  const MOVES: Record<string, string> = {
    'Small cycle': '3/3/9/3',
    'Small split': '4/10/15/4',
    'Three corners': '9/27/36/9',
    'Three corners, near': '8/26/33/8',
    'Two corners': '9/23/30/6',
    'Four corners': '9/26/31/6',
    'Four corners, near': '9/24/30/7',
    'Scattered cap': '3/9/12/3',
    'Scattered cap, two setups': '3/9/12/3',
    'Far cycle': '0/10/14/4',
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
      got[a.name] = SHAPES.slice(0, 4).map((_, k) => PIECES.filter((p, i) => p.shape === k && length(sub(s.center(i), p.center)) > 1e-3).length).join('/');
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
