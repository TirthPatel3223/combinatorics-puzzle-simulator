import { describe, expect, it } from 'vitest';
import { largestChunk } from '../../src/puzzle/jumble';
import { mulberry32 } from '../../src/puzzle/moves';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { distance, dot, length } from '../../src/puzzle/vec';
import { CUT, HEX_COLORS, HEX_DISTANCE, PENT_COLORS } from '../../src/tuttstarminx/config';
import { HEXAGONS, SOLID, TURNS, TURN_COUNT, overlaps } from '../../src/tuttstarminx/geometry';
import { type AppliedTurn, type Notated, formatNotated, invertTurn, parseTurns, resolveAlgorithm, resolveTurn, thirdTurn } from '../../src/tuttstarminx/notation';
import { COLOURED, PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, coreCell } from '../../src/tuttstarminx/pieces';
import { ALGORITHMS, MIN_FREE, chunkLabels, generateScramble, orientAlgorithm } from '../../src/tuttstarminx/scramble';
import { ScrambleSource } from '../../src/tuttstarminx/scrambler';
import { StarminxState } from '../../src/tuttstarminx/state';

const DEG = 180 / Math.PI;
const run = (text: string, from = StarminxState.solved()) => {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  const r = resolveAlgorithm(from, p.turns);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('solid and cuts', () => {
  const solid = polyhedronFromPlanes(SOLID)!;

  it('is a truncated icosahedron of edge 1', () => {
    expect(solid.vertices).toHaveLength(60);
    expect(solid.faces.map((f) => f.verts.length).sort()).toEqual([...Array(12).fill(5), ...Array(20).fill(6)]);
    for (const f of solid.faces)
      f.verts.forEach((v, i) => expect(distance(solid.vertices[v], solid.vertices[f.verts[(i + 1) % f.verts.length]])).toBeCloseTo(1, 9));
  });

  it('cuts through the middles of three hexagons, so one family of planes makes stars and triangles', () => {
    for (let a = 0; a < TURN_COUNT; a++) {
      const through = HEXAGONS.filter((n) => Math.abs(dot(n, HEXAGONS[a]) * HEX_DISTANCE - CUT) < 1e-9);
      expect(through).toHaveLength(3);
      // It is the plane of the second ring of vertices.
      expect(solid.vertices.filter((v) => Math.abs(dot(v, HEXAGONS[a]) - CUT) < 1e-9)).toHaveLength(6);
    }
  });
});

describe('pieces', () => {
  it('counts 12 + 60 + 60 + 30 coloured pieces, 20 hidden ones and 252 stickers', () => {
    const count = (k: string) => PIECES.filter((p) => p.kind === k).length;
    expect(['pentagon', 'star', 'side', 'edge', 'hub'].map(count)).toEqual([12, 60, 60, 30, 20]);
    expect([PIECE_COUNT, COLOURED.length, STICKER_COUNT]).toEqual([182, 162, 252]);
    const perFace = new Map<number, number>();
    for (const p of PIECES) for (const f of p.faces) perFace.set(f, (perFace.get(f) ?? 0) + 1);
    for (let f = 0; f < 32; f++) expect(perFace.get(f)).toBe(f < 12 ? 11 : 6);
  });

  it('fills the solid exactly', () => {
    const sum = PIECES.reduce((v, p) => v + SHAPES[p.shape].poly.volume, coreCell().volume);
    expect(sum).toBeCloseTo(polyhedronFromPlanes(SOLID)!.volume, 9);
  });

  it('has 32 different colours', () => {
    const rgb = [...PENT_COLORS, ...HEX_COLORS].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    expect(rgb).toHaveLength(32);
    let nearest = Infinity;
    rgb.forEach((a, i) => rgb.slice(0, i).forEach((b) => (nearest = Math.min(nearest, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])))));
    expect(nearest).toBeGreaterThan(20);
  });
});

describe('turns', () => {
  it('moves 28 pieces and has order three', () => {
    for (let h = 0; h < TURN_COUNT; h++) {
      const s = StarminxState.solved();
      const t = thirdTurn(h, 1);
      expect(s.apply(t)).toHaveLength(28);
      expect(s.isSolved()).toBe(false);
      expect(s.isInShape()).toBe(true);
      s.apply(t);
      s.apply(t);
      expect(s.isHome()).toBe(true);
    }
  });

  it('lets parts on far sides commute and overlapping ones not', () => {
    for (let b = 1; b < TURN_COUNT; b++) {
      const [x, y] = [StarminxState.solved(), StarminxState.solved()];
      x.apply(thirdTurn(0, 1)), x.apply(thirdTurn(b, 1));
      y.apply(thirdTurn(b, 1)), y.apply(thirdTurn(0, 1));
      expect(x.equals(y)).toBe(!overlaps(0, b));
    }
  });

  it('stops at 44.5°, 75.5° and the thirds, and lines up three neighbours there', () => {
    const s = StarminxState.solved();
    const stops = s.stops(0, 1).filter((x) => x.angle > -Math.PI);
    expect(stops.map((x) => +(-x.angle * DEG).toFixed(3))).toEqual([44.478, 75.522, 120, 164.478]);
    s.apply(stops[0]);
    expect(s.isInShape()).toBe(false);
    // Itself, the ten it does not overlap, and the three that line up again.
    expect(s.freeParts()).toHaveLength(14);
    expect(stops[0].aligns).toHaveLength(3);
    expect(stops[0].aligns.every((h) => s.canTurn(h) && overlaps(0, h))).toBe(true);
    const blocked = TURNS.map((_, h) => h).filter((h) => !s.canTurn(h));
    expect(blocked.every((h) => overlaps(0, h))).toBe(true);
    const before = s.clone();
    expect(() => s.apply(thirdTurn(blocked[0], 1))).toThrow('blocked');
    expect(s.equals(before)).toBe(true);
    expect(s.turnCheck(blocked[0]).blockers.length).toBeGreaterThan(0);
  });

  it('comes home from long random walks with jumbling, by their inverse, and never lets pieces cross a cut', () => {
    for (const seed of [1, 2, 3]) {
      const rng = mulberry32(seed);
      const s = StarminxState.solved();
      const done: AppliedTurn[] = [];
      for (let k = 0; k < 60; k++) {
        const free = s.freeParts();
        expect(free.length).toBeGreaterThan(0);
        const part = free[Math.floor(rng() * free.length)];
        const r = resolveTurn(s, { part, dir: rng() < 0.5 ? 1 : -1, to: rng() < 0.5 ? 'full' : 'stop' });
        if (!r.ok) throw new Error(r.reason);
        const { moving } = s.turnCheck(part);
        // Everything that moves is beyond the plane, everything else below it, so nothing can meet on the way.
        for (let i = 0; i < PIECE_COUNT; i++) {
          const m = s.matrix(i);
          const h = SHAPES[PIECES[i].shape].poly.vertices.map((v) => HEXAGONS[part].reduce((d, a, k2) => d + a * (m[3 * k2] * v[0] + m[3 * k2 + 1] * v[1] + m[3 * k2 + 2] * v[2]), 0));
          if (moving.includes(i)) expect(Math.min(...h)).toBeGreaterThan(CUT - 1e-6);
          else expect(Math.max(...h)).toBeLessThan(CUT + 1e-6);
        }
        s.apply(r.turn);
        done.push(r.turn);
      }
      for (const t of done.reverse()) s.apply(invertTurn(t));
      expect(s.isHome()).toBe(true);
    }
  });

  it('tells solved from unsolved', () => {
    const s = run('A1 A2').state;
    expect(s.isSolved()).toBe(false);
    expect(s.wrongStickers()).toBeGreaterThan(0);
    expect(run("A2' A1'", s).state.isSolved()).toBe(true);
  });
});

describe('notation', () => {
  it('reads back what it writes', () => {
    const list: Notated[] = TURNS.flatMap((_, part) =>
      ([1, -1] as const).flatMap((dir) => (['full', 'stop', 44.5, 164.5] as const).map((to) => ({ part, dir, to }))),
    );
    expect(parseTurns(list.map(formatNotated).join(' '))).toEqual({ ok: true, turns: list });
    expect(parseTurns("a1’, b5−75.5;")).toEqual({ ok: true, turns: [{ part: 0, dir: -1, to: 'full' }, { part: 9, dir: -1, to: 75.5 }] });
    expect(parseTurns('A6')).toMatchObject({ ok: false });
  });

  it('refuses an algorithm that would block, and angles where nothing lines up', () => {
    const p = parseTurns('A1+44.5 A2');
    expect(p.ok && resolveAlgorithm(StarminxState.solved(), p.turns)).toMatchObject({ ok: false, error: expect.stringMatching(/Move 2 .*blocked/) });
    const q = parseTurns('A1+30');
    expect(q.ok && resolveAlgorithm(StarminxState.solved(), q.turns)).toMatchObject({ ok: false });
  });

  it('plays the examples from the panel', () => {
    expect(run("A1+44.5 A4 A1'").state.isInShape()).toBe(false);
    expect(run('A1+44.5 A4+44.5 B2').state.isInShape()).toBe(false);
  });
});

describe('algorithms and scramble', () => {
  it.each(ALGORITHMS)('$name leaves the shape and comes back, in all 120 orientations', ({ moves }) => {
    const p = parseTurns(moves);
    if (!p.ok) throw new Error(p.error);
    const changed = new Set<number>();
    for (let o = 0; o < 120; o++) {
      const r = resolveAlgorithm(StarminxState.solved(), orientAlgorithm(p.turns, o));
      if (!r.ok) throw new Error(r.error);
      expect(r.state.isInShape()).toBe(true);
      expect(r.state.isSolved()).toBe(false);
      changed.add(r.state.wrongStickers());
    }
    expect(changed.size).toBe(1);
    const mid = StarminxState.solved();
    mid.apply(run(moves).turns[0]);
    expect(mid.isInShape()).toBe(false);
  });

  it.each([11, 12, 13])('scramble %i is legal, listed in full, mixed and jumbled', (seed) => {
    const s = generateScramble(seed);
    expect(generateScramble(seed).turns).toEqual(s.turns);
    // The text alone gives the same position.
    const r = run(s.turns.map((t) => t.label).join(' '));
    const st = r.state;
    const part = StarminxState.solved();
    s.turns.slice(0, s.mixed).forEach((t) => part.apply(t));
    expect(part.isInShape()).toBe(true);
    const home = StarminxState.solved();
    for (const kind of ['pentagon', 'star', 'side', 'edge']) {
      const ids = COLOURED.filter((i) => PIECES[i].kind === kind);
      expect(ids.filter((i) => st.place[i] !== home.place[i]).length / ids.length).toBeGreaterThan(0.85);
    }
    expect(st.displaced().length / COLOURED.length).toBeGreaterThan(0.5);
    expect(largestChunk(chunkLabels(st))).toBeLessThan(0.5);
    expect(st.freeParts().length).toBeGreaterThanOrEqual(MIN_FREE);
    for (const t of [...s.turns].reverse()) st.apply(invertTurn(t));
    expect(st.isHome()).toBe(true);
  });

  it('hands out scrambles with and without a worker', () => {
    const got: number[] = [];
    new ScrambleSource(() => null).request((s) => got.push(s.turns.length));
    expect(got[0]).toBeGreaterThan(100);
    const sent: number[] = [];
    const w = { onmessage: null as ((e: MessageEvent) => void) | null, onerror: null, postMessage: (m: { seed: number }) => void sent.push(m.seed), terminate() {} };
    const source = new ScrambleSource(() => w);
    let answers = 0;
    source.request(() => answers++);
    source.cancel();
    w.onmessage!({ data: { turns: [], mixed: 0 } } as MessageEvent);
    expect(answers).toBe(0);
    source.request(() => answers++);
    expect(answers).toBe(1);
    expect(sent).toHaveLength(2);
  });
});

it('hexagon axes are unit vectors, 41.8° and 70.5° from the ones they overlap', () => {
  const angles = new Set<string>();
  HEXAGONS.forEach((n, i) => {
    expect(length(n)).toBeCloseTo(1, 12);
    HEXAGONS.forEach((m, j) => overlaps(i, j) && angles.add((Math.acos(dot(n, m)) * DEG).toFixed(2)));
  });
  expect([...angles].sort()).toEqual(['41.81', '70.53']);
});
