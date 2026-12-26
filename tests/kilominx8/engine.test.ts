import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { type Vec3, dot, mat3Vec, normalize, scale } from '../../src/puzzle/vec';
import { CUT_ANGLE, LAYERS, NECK, PLANES } from '../../src/kilominx8/config';
import {
  FACES,
  FACE_COUNT,
  GROUP,
  GROUP_SIZE,
  type Move,
  MUL,
  adjacent,
  faceIndex,
  invertMove,
  opposite,
  layerOf,
} from '../../src/kilominx8/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/kilominx8/notation';
import { COUNT, KINDS, NONE, PIECES, PIECE_COUNT, PIECE_KINDS, STICKERED_PIECES, STICKER_COUNT, isStickered } from '../../src/kilominx8/pieces';
import { MOVES_PER_LINE, scrambleLines, scrambleMoves, seeded } from '../../src/kilominx8/scramble';
import { Kilominx8State } from '../../src/kilominx8/state';
import { EXAMPLES } from '../../src/kilominx8/ui/panel';

const run = (moves: readonly Move[]): Kilominx8State => {
  const s = Kilominx8State.solved();
  for (const m of moves) s.apply(m);
  return s;
};

/** Everything the state records, to compare two states exactly. */
const signature = (s: Kilominx8State): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');
const SOLVED = signature(Kilominx8State.solved());

/** Pieces of each kind that a state has moved off their home slot. */
const offSlot = (s: Kilominx8State) => {
  const out = Object.fromEntries(PIECE_KINDS.map((k) => [k, 0])) as Record<(typeof PIECE_KINDS)[number], number>;
  PIECES.forEach((p, i) => {
    if (dot(s.direction(i), p.dir) < 1 - 1e-9) out[p.kind]++;
  });
  return out;
};

describe('geometry', () => {
  it('has the 60 rotations of the dodecahedron, and its 12 faces', () => {
    expect(GROUP_SIZE).toBe(60);
    expect(FACE_COUNT).toBe(12);
    for (let f = 0; f < 12; f++) {
      expect([...FACES.keys()].filter((g) => adjacent(f, g))).toHaveLength(5);
      expect(opposite(opposite(f))).toBe(f);
    }
    for (let a = 0; a < 60; a++) expect(new Set(Array.from({ length: 60 }, (_, b) => MUL[a * 60 + b])).size).toBe(60);
  });

  it('has three flat cuts, all outside the cone, and a cone that stops just short of the edge middles', () => {
    expect(PLANES).toHaveLength(3);
    for (let i = 1; i < 3; i++) expect(PLANES[i - 1]).toBeGreaterThan(PLANES[i]);
    // the cone meets the surface no farther out than the middles of the edges, at height 1/φ
    expect(PLANES[2]).toBeGreaterThan((Math.sqrt(5) - 1) / 2);
    const middle = normalize([0, 1, 2].map((i) => FACES[0].n[i] + FACES[1].n[i]) as unknown as Vec3);
    const end = FACES.findIndex((f, i) => i > 1 && adjacent(i, 0) && adjacent(i, 1) && dot(f.n, middle) > 0);
    expect(Math.acos(dot(middle, FACES[end].n)) - CUT_ANGLE).toBeCloseTo(NECK, 9);
  });

  it('turns every layer with order 5, and turns about one axis commute', () => {
    for (let f = 0; f < 12; f++) {
      for (const layer of [0, 1, 2, 3]) {
        const m: Move = { face: f, k: 1, layer };
        expect(signature(run([m]))).not.toBe(SOLVED);
        expect(signature(run([m, m, m, m, m]))).toBe(SOLVED);
      }
      const a: Move = { face: f, k: 1, layer: 1 };
      const b: Move = { face: opposite(f), k: 2, layer: 0 };
      const c: Move = { face: f, k: -1, layer: 3 };
      expect(signature(run([a, b, c]))).toBe(signature(run([c, b, a])));
    }
  });
});

describe('pieces', () => {
  it('has 740 stickered pieces, 12 caps and the 210 of the black star: 81 stickers a face', () => {
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind), kind).toHaveLength(COUNT[kind]);
    expect(PIECE_COUNT).toBe(962);
    expect(STICKERED_PIECES).toBe(740 + 12);
    expect(STICKER_COUNT).toBe(972);
    for (let f = 0; f < 12; f++) {
      const on = PIECES.flatMap((p) => p.stickers.filter((g) => g === f).map(() => p.kind));
      expect(on, FACES[f].name).toHaveLength(81);
      for (const k of PIECE_KINDS) {
        const n = !isStickered(k) ? 0 : k === 'cap' ? 1 : k.startsWith('wing') ? 10 : 5;
        expect(on.filter((x) => x === k), `${FACES[f].name} ${k}`).toHaveLength(n);
      }
    }
    for (const p of PIECES) {
      expect(p.stickers).toHaveLength(!isStickered(p.kind) ? 0 : p.kind === 'corner' ? 3 : p.kind.startsWith('wing') ? 2 : 1);
    }
  });

  it('is eighteen orbits of the rotation group, and every piece is a different set of layers', () => {
    expect(KINDS.flatMap((k) => k.pieces).sort((a, b) => a - b)).toEqual(PIECES.map((_, i) => i));
    expect(new Set(PIECES.map((p) => p.layers.join())).size).toBe(PIECE_COUNT);
    for (const { pieces, home } of KINDS) {
      const first = PIECES[pieces[0]];
      pieces.forEach((i, n) => expect(dot(mat3Vec(GROUP[home[n]], first.dir), PIECES[i].dir)).toBeCloseTo(1, 9));
    }
  });

  it('covers the whole surface: every point of it lies in the layers of exactly one piece, and every piece is met', () => {
    const byLayers = new Map(PIECES.map((p, i) => [p.layers.join(), i]));
    const met = new Set<number>();
    const N = 150_000;
    for (let i = 0; i < N; i++) {
      // evenly spread directions, taken out to the surface
      const y = 1 - (2 * i + 1) / N;
      const t = i * Math.PI * (3 - Math.sqrt(5));
      const r = Math.sqrt(1 - y * y);
      const d: Vec3 = [r * Math.cos(t), y, r * Math.sin(t)];
      const p = scale(d, 1 / Math.max(...FACES.map((f) => dot(f.n, d))));
      const piece = byLayers.get(FACES.map((_, f) => layerOf(p, f)).join());
      expect(piece, `no piece at ${p}`).toBeDefined();
      met.add(piece!);
    }
    expect(met.size).toBe(PIECE_COUNT);
  });

  it('a face layer holds the 81 pieces of the face and its star, a slice what the flat and cone cuts leave it', () => {
    const count = (layer: number) => Kilominx8State.solved().members({ face: faceIndex('F'), layer }).length;
    // as on the Petaminx: 101 = 80 + cap + 5 tips + 15 arms, then 40 for each slice
    expect([0, 1, 2, 3].map(count)).toEqual([101, 40, 40, 40]);
  });

  it('the two oblique kinds are mirror images that no turn exchanges', () => {
    const s = Kilominx8State.solved();
    for (const m of scrambleMoves(seeded(2))) s.apply(m);
    const kindAt = new Map(PIECES.map((p) => [p.layers.join(), p.kind]));
    PIECES.forEach((p, i) => {
      const now = FACES.map((_, f) => s.layer(i, f));
      expect(kindAt.get(now.join()), `piece ${i}`).toBe(p.kind);
      expect(now.filter((l) => l !== NONE)).toHaveLength(p.layers.filter((l) => l !== NONE).length);
    });
  });
});

describe('moves', () => {
  it('a random walk and its inverse come back to solved, exactly', () => {
    const rng = seeded(7);
    const walk: Move[] = [];
    for (let i = 0; i < 600; i++) {
      walk.push({ face: Math.floor(rng() * 12), k: [-2, -1, 1, 2][Math.floor(rng() * 4)], layer: Math.floor(rng() * LAYERS) });
    }
    const s = run(walk);
    expect(s.isSolved()).toBe(false);
    for (const m of invertSequence(walk)) s.apply(m);
    expect(signature(s)).toBe(SOLVED);
    expect(s.isSolved()).toBe(true);
  });

  it('no turn moves a cap off its face; turning all eight layers of an axis turns the band between them', () => {
    const s = run(scrambleMoves(seeded(9)));
    PIECES.forEach((p, i) => {
      if (p.kind === 'cap') expect(s.spot(i, p.stickers[0]), `cap ${i}`).toBe(p.stickers[0]);
    });
    const back = opposite(faceIndex('R'));
    const all = run([0, 1, 2, 3].flatMap((layer) => [{ face: faceIndex('R'), k: 1, layer }, { face: back, k: -1, layer }]));
    // held by the band, only the sides of the eight layers are off: 490 stickers are the band's own, and the
    // 81 on each of the two faces of the axis turn on the spot
    const ends = [faceIndex('R'), back];
    const sides = PIECES.filter((p) => ends.some((f) => p.layers[f] !== NONE)).flatMap((p) => p.stickers.filter((f) => !ends.includes(f)));
    expect(sides).toHaveLength(320);
    expect(all.wrongStickers()).toBe(320);
  });
});

describe('notation', () => {
  it('reads faces and counts', () => {
    expect(parseSequence("U R2 BR' DBL3 L4").map(formatMove)).toEqual(['U', 'R2', "BR'", "DBL2'", "L'"]);
    expect(parseSequence('B R').map(formatMove)).toEqual(['B', 'R']);
    expect(parseSequence('BR').map(formatMove)).toEqual(['BR']);
    expect(parseSequence('R5 U')).toHaveLength(1);
    expect(parseSequence('(R U)3')).toHaveLength(6);
    expect(parseSequence("2R 2DBL' 3R 4BR 1F2 R2 2R").map(formatMove)).toEqual(['2R', "2DBL'", '3R', '4BR', 'F2', 'R2', '2R']);
    expect(parseSequence('(R U) 4F').map(formatMove)).toEqual(['R', 'U', '4F']);
    expect(parseSequence('[2R, U]').map(formatMove)).toEqual(['2R', 'U', "2R'", "U'"]);
    expect(parseSequence('[R, U]').map(formatMove)).toEqual(['R', 'U', "R'", "U'"]);
    expect(parseSequence("(R U)'").map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('refuses wide, whole-puzzle and Pochmann moves, and whatever else it cannot read', () => {
    for (const bad of ['5R', '6R', 'r', 'Rw', '3Rw', '2r', 'y', "y2'", 'R++', 'D--', 'r+', 'BR++', 'Q', '(R U', 'R U)', '[R, U, F]']) {
      expect(() => parseSequence(bad), bad).toThrow();
    }
    expect(() => parseSequence('R Rw')).toThrow(/no r, Rw, 5R, y or R\+\+/);
  });

  it('round-trips through its own text', () => {
    const moves = scrambleMoves(seeded(3));
    expect(parseSequence(moves.map(formatMove).join(' '))).toEqual(moves);
    for (let f = 0; f < 12; f++) {
      for (const k of [-2, -1, 1, 2]) {
        for (const layer of [0, 1, 2, 3]) {
          const m: Move = { face: f, k, layer };
          expect(parseSequence(formatMove(m)), formatMove(m)).toEqual([m]);
        }
      }
    }
  });

  it('undoes through the history exactly', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = Kilominx8State.solved();
    for (const m of parseSequence("R U 2F' DBL2 3BR2' D")) {
      h.push(m);
      s.apply(m);
    }
    expect(s.isSolved()).toBe(false);
    for (;;) {
      const m = h.undo();
      if (!m) break;
      s.apply(m);
    }
    expect(signature(s)).toBe(SOLVED);
  });
});

describe('panel examples', () => {
  const moved = (s: Kilominx8State) => Object.fromEntries(Object.entries(offSlot(s)).filter(([, n]) => n > 0));
  const example = (name: string) => parseSequence(EXAMPLES.find((e) => e.name === name)!.text);

  it('all parse; the sexy move has order 6, and the commutator moves only corners, wings and tips', () => {
    for (const e of EXAMPLES) expect(() => parseSequence(e.text), e.name).not.toThrow();
    const sexy = example('Sexy move');
    const s = Kilominx8State.solved();
    for (let n = 1; n <= 6; n++) {
      for (const m of sexy) s.apply(m);
      expect(s.isSolved(), `after ${n}`).toBe(n === 6);
    }
    expect(run(example('Sexy ×6')).isSolved()).toBe(true);
    expect(moved(run(example('Commutator')))).toEqual({ corner: 4, wing1: 6, wing2: 6, wing3: 6, tip: 3 });
  });

  it('each slice commutator moves only pieces of its own layer', () => {
    // the counts of the Petaminx, whose t-centres are the arms here
    expect(moved(run(example('Slice commutator')))).toEqual({ arm1: 3, x1: 5, o12a: 3, o12b: 3, o13a: 3, o13b: 3, wing1: 5 });
    expect(moved(run(example('Third-layer commutator')))).toEqual({ arm2: 3, x2: 5, o12a: 3, o12b: 3, o23a: 3, o23b: 3, wing2: 5 });
    expect(moved(run(example('Fourth-layer commutator')))).toEqual({ arm3: 3, x3: 5, o13a: 3, o13b: 3, o23a: 3, o23b: 3, wing3: 5 });
  });
});

describe('scramble', () => {
  it('is lines of random face and slice turns; a run about one axis never turns a layer twice', () => {
    const lines = scrambleLines(seeded(11));
    expect(lines.length).toBeGreaterThanOrEqual(10);
    const all = lines.flat();
    for (const line of lines) expect(line).toHaveLength(MOVES_PER_LINE);
    expect(new Set(all.map((m) => m.layer))).toEqual(new Set([0, 1, 2, 3]));
    const axis = (f: number) => Math.min(f, opposite(f));
    let run: string[] = [];
    all.forEach((m, i) => {
      expect([-2, -1, 1, 2]).toContain(m.k);
      expect([0, 1, 2, 3]).toContain(m.layer);
      if (i === 0 || axis(m.face) !== axis(all[i - 1].face)) run = [];
      expect(run).not.toContain(`${m.face}:${m.layer}`);
      run.push(`${m.face}:${m.layer}`);
    });
  });

  it('is deterministic for a seed, replays from its text, and undoes to solved', () => {
    const a = scrambleMoves(seeded(5));
    expect(scrambleMoves(seeded(5))).toEqual(a);
    expect(scrambleMoves(seeded(6))).not.toEqual(a);
    const text = a.map(formatMove).join(' ');
    const s = run(parseSequence(text));
    expect(signature(s)).toBe(signature(run(a)));
    for (const m of invertSequence(parseSequence(text))) s.apply(m);
    expect(s.isSolved()).toBe(true);
  });

  it('mixes: most stickers end off their face, and every kind of piece but the caps is moved', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = run(scrambleMoves(seeded(seed)));
      wrong += s.wrongStickers() / STICKER_COUNT / 6;
      const off = offSlot(s);
      for (const k of PIECE_KINDS) if (k !== 'cap') expect(off[k] / COUNT[k], k).toBeGreaterThan(0.7);
    }
    // tools/kilominx8/mixing.gen.ts: 90% on the plateau
    expect(wrong).toBeGreaterThan(0.85);
  });
});
