import { describe, expect, it } from 'vitest';
import { BODY_BALLS, bodyValue } from '../../src/ajmorphix/body';
import { BODY_TOL } from '../../src/ajmorphix/config';
import { CUT_COUNT, FACE_NAMES, FACE_NORMAL, TETRA_ROTATIONS } from '../../src/ajmorphix/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/ajmorphix/notation';
import { cutAt, hitPiece } from '../../src/ajmorphix/pick';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import {
  EXAMPLE_SEQUENCES,
  MIN_FREE_CUTS,
  SCRAMBLE_TURNS,
  playSequence,
  scramble,
  seededRng,
} from '../../src/ajmorphix/scramble';
import { SHAPE_SAMPLES } from '../../src/ajmorphix/samples';
import { AjMorphixModel, AjMorphixState, invertTurn } from '../../src/ajmorphix/state';
import { mat3Vec } from '../../src/puzzle/vec';

const model = new AjMorphixModel();
const solved = () => AjMorphixState.solved(model);

function play(st: AjMorphixState, text: string): AjMorphixState {
  for (const move of parseSequence(text)) {
    const turn = resolveMove(st, move);
    expect(turn, `${formatMove(move)} in ${text}`).not.toBeNull();
    st.apply(turn!);
  }
  return st;
}

describe('pieces', () => {
  it('copies every cell orbit with the 12 tetrahedron rotations', () => {
    expect(PIECES.length).toBeGreaterThan(100);
    const sizes = new Set(SHAPES.map((_, i) => PIECES.filter((p) => p.shape === i).length));
    for (const n of sizes) expect([1, 4, 6, 12]).toContain(n);
    expect(TETRA_ROTATIONS).toHaveLength(12);
  });

  it('is the same on every face: equal sticker counts and one colour per face', () => {
    const perFace = [0, 0, 0, 0];
    for (const p of PIECES) for (const f of p.colors) perFace[f]++;
    expect(new Set(perFace).size).toBe(1);
    expect(FACE_NAMES).toHaveLength(4);
  });

  it('keeps every sample point inside the body', () => {
    for (const s of SHAPE_SAMPLES) {
      for (let i = 0; i < s.pts.length; i += 3) {
        expect(bodyValue([s.pts[i], s.pts[i + 1], s.pts[i + 2]], BODY_BALLS)).toBeLessThanOrEqual(1e-6);
      }
    }
  });

  it('puts each sticker on the face its piece reaches', () => {
    PIECES.forEach((p, i) => {
      const shape = SHAPES[p.shape];
      shape.faces.forEach((f, k) => {
        const world = mat3Vec(p.orientation, FACE_NORMAL[f]);
        const best = FACE_NORMAL.map((n) => n[0] * world[0] + n[1] * world[1] + n[2] * world[2]);
        expect(best[p.colors[k]], `piece ${i}`).toBeCloseTo(1, 6);
      });
    });
  });
});

describe('turning', () => {
  it('starts solved, in shape, with every layer free', () => {
    const st = solved();
    expect(st.isSolved()).toBe(true);
    expect(st.isTetraShape()).toBe(true);
    expect(st.freeCuts()).toHaveLength(CUT_COUNT);
  });

  it('stops at 180° and at the jumble angles ±70.53° and ±109.47°', () => {
    const j = (Math.acos(1 / 3) * 180) / Math.PI;
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      const degrees = solved().stops(cut, 1).map((s) => (s.angle * 180) / Math.PI);
      expect(degrees.some((d) => Math.abs(d - 180) < 1e-6), `cut ${cut} 180`).toBe(true);
      for (const d of degrees) {
        const ok = [j, 180 - j, 180, 180 + j, 360 - j].some((e) => Math.abs(d - e) < 1e-6);
        expect(ok, `cut ${cut} stop ${d}`).toBe(true);
      }
    }
  });

  it('moves the same number of pieces for every edge of one layer', () => {
    const st = solved();
    for (let layer = 0; layer < 2; layer++) {
      const counts = new Set(Array.from({ length: 12 }, (_, a) => st.members(layer * 12 + a).length));
      expect(counts.size).toBe(1);
    }
    expect(st.members(12).length).toBeGreaterThan(st.members(0).length);
  });

  it('shifts the shape with a 180° turn and undoes exactly', () => {
    const st = solved();
    let shifted = 0;
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      const half = st.stops(cut, 1).find((s) => s.isHalf)!;
      st.apply(half.turn);
      expect(st.isSolved()).toBe(false);
      if (!st.isTetraShape()) shifted++;
      st.apply(invertTurn(model, half.turn));
      expect(st.isSolved()).toBe(true);
    }
    expect(shifted).toBeGreaterThan(0);
  });

  it('blocks layers that a turned piece crosses, and refuses to turn them', () => {
    const st = play(solved(), 'UFw-');
    const blocked = Array.from({ length: CUT_COUNT }, (_, k) => k).filter((k) => !st.canTurn(k));
    expect(blocked.length).toBeGreaterThan(0);
    expect(st.stops(blocked[0], 1)).toEqual([]);
  });

  it('keeps the example sequences legal', () => {
    for (const text of EXAMPLE_SEQUENCES) expect(() => playSequence(model, text)).not.toThrow();
  });

  it('has body-tolerance below the gap that separates dome from stickers', () => {
    expect(BODY_TOL).toBeLessThan(0.05);
  });
});

describe('notation', () => {
  it('round-trips outer, wide and jumble moves', () => {
    const text = 'UF URw DF+ BL- ULw+ UBw- FR2+ BRw2-';
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
  });

  it('handles brackets, inverses and repeats', () => {
    expect(parseSequence('(UF+ URw) X 2').map(formatMove).join(' ')).toBe('UF+ URw UF+ URw');
    expect(parseSequence("[UF+ UR]'").map(formatMove).join(' ')).toBe('UR UF-');
  });

  it('rejects unknown edges', () => {
    expect(() => parseSequence('XY')).toThrow(/Unknown edge/);
  });
});

describe('picking', () => {
  it('finds a piece and a free cut when clicking each face straight on', () => {
    const st = solved();
    for (const n of FACE_NORMAL) {
      const hit = hitPiece(st, [n[0] * 6, n[1] * 6, n[2] * 6], [-n[0], -n[1], -n[2]]);
      expect(hit).not.toBeNull();
      const cut = cutAt(st, hit!, false);
      expect(cut).not.toBeNull();
      expect(st.canTurn(cut!)).toBe(true);
    }
  });
});

describe('scramble', () => {
  const runs = [1, 2, 3, 4, 5, 6].map((seed) => scramble(model, seededRng(seed)));

  it('is deterministic for a seed', () => {
    const again = scramble(model, seededRng(3));
    expect(again.text).toBe(runs[2].text);
  });

  it('is a long list of legal turns whose text replays to the same position', () => {
    for (const s of runs) {
      expect(s.mixed).toBe(SCRAMBLE_TURNS);
      expect(s.turns.length).toBeGreaterThan(SCRAMBLE_TURNS);
      const direct = solved();
      for (const t of s.turns) expect(direct.apply(t)).toBe(true);
      const replay = play(solved(), s.text);
      for (let i = 0; i < PIECES.length; i++) {
        replay.matrix(i).forEach((v, k) => expect(v).toBeCloseTo(direct.matrix(i)[k], 9));
      }
    }
  });

  it('moves most pieces off their home slot and never locks up', () => {
    for (const s of runs) {
      const st = solved();
      for (const t of s.turns) st.apply(t);
      let off = 0;
      for (let i = 0; i < PIECES.length; i++) {
        const c = st.center(i);
        const h = PIECES[i].center;
        if (Math.hypot(c[0] - h[0], c[1] - h[1], c[2] - h[2]) > 1e-3) off++;
      }
      expect(off / PIECES.length).toBeGreaterThan(0.5);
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
});
