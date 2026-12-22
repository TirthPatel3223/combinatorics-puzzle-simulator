import { describe, expect, it } from 'vitest';
import { BODY_BALLS, bodyValue } from '../../src/ajmorphix/body';
import { TETRA_ROTATIONS, AXES, AXIS_COUNT, AXIS_NAMES, CUT_SPHERES, FACE_NAMES, FACE_NORMAL, NEIGHBOURS, TET_VERTICES, lensEnds } from '../../src/ajmorphix/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/ajmorphix/notation';
import { axisAt, hitPiece } from '../../src/ajmorphix/pick';
import { FRAME, PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, type PieceKind } from '../../src/ajmorphix/pieces';
import { playSequence } from '../../src/ajmorphix/algorithms';
import { EXAMPLES, MIN_FREE, MIXED_HOME, MIXED_JOINED, mixing, scramble, seededRng } from '../../src/ajmorphix/scramble';
import { SHAPE_SAMPLES } from '../../src/ajmorphix/samples';
import { ChunkMeter, largestChunk } from '../../src/puzzle/jumble';
import { AjMorphixModel, AjMorphixState, invertTurn } from '../../src/ajmorphix/state';
import { type Vec3, cross, dot, length, sub } from '../../src/puzzle/vec';

const model = new AjMorphixModel();
const solved = () => AjMorphixState.solved(model);
const DEG = 180 / Math.PI;
const kind = (i: number): PieceKind => SHAPES[PIECES[i].shape].name;
const axis = (name: string) => AXIS_NAMES.indexOf(name);

function play(st: AjMorphixState, text: string): AjMorphixState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    expect(st.apply(turn!)).toBe(true);
  }
  return st;
}

describe('geometry', () => {
  it('puts the axes on the face normals of a triakis tetrahedron, each with three equal neighbours', () => {
    expect(new Set(AXIS_NAMES).size).toBe(12);
    AXES.forEach((a, i) => {
      expect([...a].map(Math.abs).sort()).toEqual([1, 1, 3].map((v) => expect.closeTo(v / Math.sqrt(11), 9)));
      expect(NEIGHBOURS[i]).toHaveLength(3);
      for (const j of NEIGHBOURS[i]) expect(dot(a, AXES[j])).toBeCloseTo(7 / 11, 9);
      // The disc belongs to the face it is named after and leans towards the other.
      const by = FACE_NORMAL.map((n, f) => [dot(a, n), FACE_NAMES[f]] as const).sort((p, q) => q[0] - p[0]);
      expect(by[0][1] + by[1][1]).toBe(AXIS_NAMES[i]);
    });
  });

  it('adds 24 lens cuts, as far from both axes of a lens as those are from each other', () => {
    expect(CUT_SPHERES).toHaveLength(36);
    for (const j of NEIGHBOURS[0]) {
      for (const e of lensEnds(0, j)) {
        expect(length(e)).toBeCloseTo(1, 9);
        expect(dot(e, AXES[0])).toBeCloseTo(7 / 11, 9);
        expect(dot(e, AXES[j])).toBeCloseTo(7 / 11, 9);
      }
    }
  });

  it('has green, red, yellow clockwise round their corner, as on the photos', () => {
    const [g, , y, r] = FACE_NORMAL;
    expect(dot(cross(g, r), y)).toBeLessThan(0);
  });
});

describe('pieces', () => {
  it('has the counts read off the photos: 22 stickers on every face', () => {
    const count = (k: PieceKind) => PIECES.filter((_, i) => kind(i) === k).length;
    expect({ frame: count('frame'), arm: count('arm'), centre: count('centre'), strip: count('strip'), petal: count('petal'), half: count('half'), middle: count('middle') })
      .toEqual({ frame: 1, arm: 12, centre: 4, strip: 12, petal: 12, half: 12, middle: 6 });
    expect(PIECE_COUNT).toBe(59);
    expect(STICKER_COUNT).toBe(88);
    const perFace = [0, 0, 0, 0];
    PIECES.forEach((p, i) => p.colors.forEach((f) => (perFace[f] += i === FRAME ? 3 : 1)));
    expect(perFace).toEqual([22, 22, 22, 22]);
  });

  it('fills the body: every point of it is in exactly one piece', () => {
    const inside = (p: Vec3, k: number) => length(sub(p, CUT_SPHERES[k].center)) < CUT_SPHERES[k].radius;
    const rng = seededRng(4);
    let tested = 0;
    while (tested < 4000) {
      const p: Vec3 = [rng() * 2.1 - 1.05, rng() * 2.1 - 1.05, rng() * 2.1 - 1.05];
      if (bodyValue(p) > 0) continue;
      tested++;
      const owners = PIECES.filter(({ shape, orientation: m }) => {
        const q: Vec3 = [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
        return SHAPES[shape].inside.every((k) => inside(q, k)) && SHAPES[shape].outside.every((k) => !inside(q, k));
      });
      expect(owners).toHaveLength(1);
    }
  });

  it('keeps every sample point inside the body', () => {
    for (const s of SHAPE_SAMPLES) {
      expect(s.count).toBeGreaterThan(50);
      for (let i = 0; i < s.pts.length; i += 3) expect(bodyValue([s.pts[i], s.pts[i + 1], s.pts[i + 2]], BODY_BALLS)).toBeLessThanOrEqual(1e-6);
    }
  });
});

describe('turning', () => {
  it('starts solved, in shape, with every disc free', () => {
    expect(solved().isSolved()).toBe(true);
    expect(solved().isTetraShape()).toBe(true);
    expect(solved().freeAxes()).toHaveLength(AXIS_COUNT);
  });

  it('carries an arm and its three lenses, and never the frame', () => {
    for (let a = 0; a < AXIS_COUNT; a++) {
      const kinds = solved().members(a).map(kind).sort();
      expect(kinds).toEqual(['arm', 'centre', 'half', 'half', 'middle', 'petal', 'petal', 'strip', 'strip']);
    }
  });

  it('stops where cuts line up again: arccos(7/18), arccos(-5/6) and their mirror images', () => {
    const j = Math.acos(7 / 18) * DEG;
    const k = Math.acos(-5 / 6) * DEG;
    for (let a = 0; a < AXIS_COUNT; a++) {
      for (const dir of [1, -1] as const) {
        expect(solved().stops(a, dir).map((s) => s.angle * DEG)).toEqual([j, k, 360 - k, 360 - j].map((v) => expect.closeTo(v, 6)));
      }
    }
  });

  it('changes the shape with every turn, blocks some neighbours, and undoes exactly', () => {
    for (let a = 0; a < AXIS_COUNT; a++) {
      for (const stop of solved().stops(a, 1)) {
        const st = solved();
        st.apply(stop.turn);
        expect(st.isTetraShape()).toBe(false);
        expect(st.isSolved()).toBe(false);
        const blocked = AXES.flatMap((_, k) => (st.canTurn(k) ? [] : [k]));
        expect(blocked.length).toBeGreaterThan(0);
        for (const b of blocked) {
          expect(NEIGHBOURS[a]).toContain(b);
          expect(st.stops(b, 1)).toEqual([]);
        }
        expect(st.apply(invertTurn(model, stop.turn))).toBe(true);
        expect(st.isSolved()).toBe(true);
      }
    }
  });

  it('reaches the position of the half-turned shop photo 6573', () => {
    const st = play(solved(), 'GB4- GY3-');
    const ids = (a: string) => solved().members(axis(a)).filter((i) => kind(i) === 'middle' || kind(i) === 'half');
    for (const a of ['GB', 'GY']) for (const i of ids(a)) expect(length(sub(st.center(i), PIECES[i].center))).toBeGreaterThan(0.1);
    expect(st.center(FRAME)).toEqual([0, 0, 0]);
    expect(st.deltaMatrix(FRAME)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('keeps the example sequences legal', () => {
    for (const [, text] of EXAMPLES) expect(() => playSequence(model, text)).not.toThrow();
  });
});

describe('notation', () => {
  it('round-trips moves', () => {
    const text = 'GR+ RG- BY2+ YB4- RY3+';
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
  });
  it('reads a bare disc as clockwise, in any case', () => {
    expect(parseSequence('GR by').map(formatMove)).toEqual(['GR+', 'BY+']);
  });
  it('handles brackets, inverses and repeats', () => {
    expect(parseSequence('(GR+ BY2-) X 2').map(formatMove).join(' ')).toBe('GR+ BY2- GR+ BY2-');
    expect(parseSequence("[GR+ BY2-]'").map(formatMove).join(' ')).toBe('BY2+ GR-');
  });
  it('rejects unknown discs', () => {
    expect(() => parseSequence('GG')).toThrow(/Unknown disc/);
  });
});

describe('picking', () => {
  const click = (st: AjMorphixState, p: Vec3) => {
    const l = length(p);
    return hitPiece(st, [(p[0] * 6) / l, (p[1] * 6) / l, (p[2] * 6) / l], [-p[0] / l, -p[1] / l, -p[2] / l]);
  };
  it('turns the disc whose middle is clicked', () => {
    AXES.forEach((a, k) => {
      const hit = click(solved(), a);
      expect(kind(hit!.piece)).toBe('arm');
      expect(axisAt(solved(), hit!)).toBe(k);
    });
  });
  it('finds the centres, and nothing to turn on the corners', () => {
    for (const n of FACE_NORMAL) expect(kind(click(solved(), n)!.piece)).toBe('centre');
    for (const v of TET_VERTICES) {
      const hit = click(solved(), v)!;
      expect(hit.piece).toBe(FRAME);
      expect(axisAt(solved(), hit)).toBeNull();
    }
  });
});

describe('scramble', () => {
  const runs = [1, 2, 3, 4, 5, 6].map((seed) => scramble(model, seededRng(seed)));
  const after = (s: (typeof runs)[number]) => {
    const st = solved();
    for (const t of s.turns) expect(st.apply(t)).toBe(true);
    return st;
  };

  it('is deterministic for a seed', () => {
    expect(scramble(model, seededRng(3)).text).toBe(runs[2].text);
  });

  it('is a list of legal turns whose text replays to the same position', () => {
    for (const s of runs) {
      const direct = after(s);
      const replay = play(solved(), s.text);
      for (let i = 0; i < PIECE_COUNT; i++) replay.matrix(i).forEach((v, k) => expect(v).toBeCloseTo(direct.matrix(i)[k], 9));
    }
  });

  it('mixes the tetrahedron with algorithms first, then breaks its shape up', () => {
    const meter = new ChunkMeter(TETRA_ROTATIONS);
    for (const s of runs) {
      const st = solved();
      for (const t of s.turns.slice(0, s.mixed)) st.apply(t);
      expect(st.isTetraShape()).toBe(true);
      expect(st.isSolved()).toBe(false);
      const m = mixing(st);
      expect(m.home).toBeLessThanOrEqual(MIXED_HOME);
      for (const j of m.joined) expect(j).toBeLessThanOrEqual(MIXED_JOINED);
      expect(s.turns.length - s.mixed).toBeGreaterThanOrEqual(20);
      const end = after(s);
      expect(largestChunk(PIECES.flatMap((_, i) => (i === FRAME ? [] : [meter.label(end.matrix(i))])))).toBeLessThan(0.25);
    }
  });

  it('never turns one disc twice in a row', () => {
    for (const s of runs) s.turns.forEach((t, i) => i > 0 && expect(t.axis).not.toBe(s.turns[i - 1].axis));
  });

  it('moves most pieces off their home and never locks up; arms only spin where they are', () => {
    const touched = new Set<PieceKind>();
    const travellers = PIECES.flatMap((_, i) => (kind(i) === 'frame' || kind(i) === 'arm' ? [] : [i]));
    expect(travellers).toHaveLength(46);
    for (const s of runs) {
      const st = after(s);
      const moved = PIECES.flatMap((p, i) => (length(sub(st.center(i), p.center)) > 1e-3 ? [i] : []));
      moved.forEach((i) => touched.add(kind(i)));
      expect(moved.length / travellers.length).toBeGreaterThan(0.85);
      expect(st.freeAxes().length).toBeGreaterThanOrEqual(MIN_FREE);
      expect(st.isSolved()).toBe(false);
    }
    expect([...touched].sort()).toEqual(['centre', 'half', 'middle', 'petal', 'strip']);
  });

  it('names each turn so that the name resolves to that turn', () => {
    const st = solved();
    for (const t of runs[0].turns) {
      const resolved = resolveMove(st, parseSequence(t.name)[0])!;
      expect(resolved.rotId).toBe(t.rotId);
      expect(formatMove(nameTurn(st, resolved))).toBe(t.name);
      st.apply(t);
    }
  });

  it('can be undone move by move back to solved', () => {
    const st = after(runs[1]);
    for (const t of [...runs[1].turns].reverse()) expect(st.apply(invertTurn(model, t))).toBe(true);
    expect(st.isSolved()).toBe(true);
  });
});
