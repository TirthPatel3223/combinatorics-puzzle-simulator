import { describe, expect, it } from 'vitest';
import { PRISMS, type PrismId } from '../../src/prisms/ids';
import { type Model, modelOf as storedModelOf } from '../../src/prisms/model';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/prisms/notation';
import { buildPieces } from '../../src/prisms/render/csg';
import { specOf } from '../../src/prisms/specs';
import { State, type TurnDir, invertTurn } from '../../src/prisms/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { readyPieces } from '../ready';

const models = new Map<PrismId, Model>();
const modelOf = (id: PrismId) => {
  if (!models.has(id)) models.set(id, storedModelOf(specOf(id)));
  return models.get(id)!;
};
const ids = PRISMS.map((p) => p.id);

/** Pieces by how many faces they show, 1 to 4; the pentahedra, towers and prisms counted on their photos. */
const PIECES: Record<PrismId, readonly number[]> = {
  'shengshou-2-layer-pentahedron': [0, 6, 6],
  'shengshou-3-layer-pentahedron': [3, 9, 6],
  'shengshou-4-layer-pentahedron': [30, 24, 6],
  'mf8-pentahedron': [5, 9, 6],
  'mf8-5-layer-pentahedron': [9, 15, 6],
  'j2-triangular-prism': [2, 6, 6],
  'jumble-prism-1': [8, 3],
  'jumble-prism-2': [8, 3],
  'shengshou-4-layer-pyramid-tower': [12, 12, 4],
  'shengshou-5-layer-pyramid-tower': [28, 18, 4],
  'shengshou-6-layer-pyramid-tower': [48, 24, 4],
  'shengshou-7-layer-pyramid-tower': [76, 30, 4],
  'rhomdo-plus': [36, 48, 8, 6],
  'yj-star-barrel': [17, 10],
};

describe.each(ids.map((id) => [id] as const))('%s', (id) => {
  it('has the pieces of the real puzzle, alike under the rotations of its shape', () => {
    const model = modelOf(id);
    const shown = model.pieces.filter((p) => !p.star);
    expect(PIECES[id].map((_, i) => shown.filter((p) => p.faces.length === i + 1).length)).toEqual(PIECES[id]);
    expect(model.count).toBe(PIECES[id].reduce((a, b) => a + b));
    for (const g of model.spec.group) {
      for (const p of model.pieces) {
        const q = mat3Vec(g, p.center);
        expect(model.pieces.some((o) => Math.hypot(o.center[0] - q[0], o.center[1] - q[1], o.center[2] - q[2]) < 1e-6)).toBe(true);
      }
    }
  });

  it('turns every layer when solved, and back', () => {
    const model = modelOf(id);
    const solved = State.solved(model);
    expect(solved.free()).toHaveLength(model.spec.grips.length);
    model.spec.grips.forEach(({ degrees }, g) => {
      const turns = degrees ? [solved.step(g, 1)] : solved.stops(g, 1).map((s) => s.turn);
      expect(turns.length).toBeGreaterThan(0);
      for (const t of turns) {
        const st = solved.clone();
        expect(st.apply(t)).toBe(true);
        expect(st.isSolved()).toBe(false);
        st.apply(invertTurn(model, t));
        expect(st.isSolved()).toBe(true);
      }
      if (!degrees) return;
      const st = solved.clone();
      for (let k = 0; k < 360 / degrees; k++) st.apply(st.step(g, 1), false);
      expect(st.isSolved()).toBe(true);
    });
  });

  it('writes and reads its moves', () => {
    const model = modelOf(id);
    for (const g of model.spec.grips.keys()) {
      const st = State.solved(model);
      for (const turn of model.spec.grips[g].degrees ? [st.step(g, 1), st.step(g, -1)] : st.stops(g, 1).map((s) => s.turn)) {
        const [move] = parseSequence(model, formatMove(model, nameTurn(st, turn)));
        const again = resolveMove(st, move)!;
        const [a, b] = [st.clone(), st.clone()];
        a.apply(turn);
        b.apply(again);
        expect(model.pieces.map((_, i) => b.orientation(i))).toEqual(model.pieces.map((_, i) => a.orientation(i)));
      }
    }
    expect(parseSequence(model, model.spec.example).length).toBeGreaterThan(1);
    const st = State.solved(model);
    for (const m of parseSequence(model, model.spec.example)) expect(st.apply(resolveMove(st, m)!)).toBe(true);
    expect(() => parseSequence(model, 'Q')).toThrow();
  });

  it('fills the whole body with its pieces', async () => {
    const model = modelOf(id);
    const built = await readyPieces(model, (wasm) => buildPieces(wasm, model, model.pieces));
    expect(built.filter((b) => b.faults || !b.indices.length)).toEqual([]);
    if (!model.spec.look.skin) for (const b of built) expect(b.stickersFrom).toBeLessThan(b.indices.length);
    // Each point of a piece's mesh lies on that piece's side of every cut.
    model.pieces.forEach((p, i) => {
      if (p.star) return;
      for (let k = 0; k < built[i].positions.length; k += 3 * 37) {
        const q = [built[i].positions[k], built[i].positions[k + 1], built[i].positions[k + 2]] as const;
        model.spec.cuts.forEach((c, j) => {
          if (c.s.kind === 'plane' && p.sides[j]) expect((dot(c.s.n, q) - c.s.d) * p.sides[j]).toBeGreaterThan(-1e-3);
        });
      }
    });
  });

  it('never stops being the same shape, unless it jumbles or its sides stop halfway', () => {
    const model = modelOf(id);
    if (model.spec.jumbles || model.spec.shifts) return;
    const st = State.solved(model);
    let seed = 5;
    for (let k = 0; k < 60; k++) {
      seed = (seed * 48271) % 2147483647;
      st.apply(st.step(seed % model.spec.grips.length, 1));
      expect(st.free()).toHaveLength(model.spec.grips.length);
    }
  });
});

describe('Jumble Prism', () => {
  const model = modelOf('jumble-prism-1');

  it("stops where the axes' cosines, 1/7 and -5/7, say", () => {
    const angles = State.solved(model).stops(0).map((s) => (s.angle * 180) / Math.PI);
    expect(angles.map((a) => +a.toFixed(2))).toEqual([82.82, 138.59, 221.41, 277.18]);
  });

  it("reaches Matt Galla's 967 shapes that turn more than one corner", () => {
    const group = model.spec.group.map((m) => model.table.intern(m));
    const ids = new Map<string, number>();
    const prints = new Map<number, number>();
    const print = (i: number, o: number) => {
      const k = i * 4096 + o;
      if (!prints.has(k)) {
        const text = model.pieces[i].hull
          .map((p) => mat3Vec(model.table.get(o), p).map((x) => Math.round(x * 1e3 + 0.1371) || 0).join())
          .sort()
          .join(';');
        if (!ids.has(text)) ids.set(text, ids.size);
        prints.set(k, ids.get(text)!);
      }
      return prints.get(k)!;
    };
    const key = (st: State) => group.map((g) => model.pieces.map((_, i) => print(i, model.mul(g, st.orientation(i)))).sort((a, b) => a - b).join()).sort()[0];
    const solved = State.solved(model);
    const seen = new Map([[key(solved), solved]]);
    let many = 0;
    for (const st of seen.values()) {
      const free = st.free();
      if (free.length > 1) many++;
      for (const g of free) {
        for (const dir of [1, -1] as TurnDir[]) {
          for (const { turn } of st.stops(g, dir)) {
            const next = st.clone();
            next.apply(turn);
            const k = key(next);
            if (!seen.has(k)) seen.set(k, next);
          }
        }
      }
    }
    expect(many).toBe(967);
  });
});

describe('Rhomdo Plus', () => {
  it('keeps its shape on half turns of the rhombi only', () => {
    const model = modelOf('rhomdo-plus');
    model.spec.grips.forEach((g, i) => {
      const st = State.solved(model);
      st.apply(st.step(i, 1));
      expect(st.inShape(), g.name).toBe(g.group !== 'Trapezoids');
    });
    const angles = State.solved(model).stops(model.gripNamed('UF')).map((s) => +((s.angle * 180) / Math.PI).toFixed(2));
    expect(angles).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
  });
});

describe('Star Barrel', () => {
  const model = modelOf('yj-star-barrel');
  const names = (st: State) => st.free().map((g) => model.spec.grips[g].name);
  const play = (text: string) => {
    const st = State.solved(model);
    for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
    return st;
  };

  it('has five pieces inside that turn with the sides', () => {
    expect(model.pieces.filter((p) => !p.faces.length)).toHaveLength(5);
    const st = State.solved(model);
    expect(st.members(model.gripNamed('F'))).toHaveLength(9);
    expect(st.members(model.gripNamed('E'))).toHaveLength(10);
  });

  it('leaves its shape on quarter turns of a side only, which block the levels and the sides next to it', () => {
    expect(play('U E2 D F2 BR2 U').inShape()).toBe(true);
    const one = play('U2 F');
    expect(one.inShape()).toBe(false);
    expect(names(one).sort()).toEqual(['BL', 'BR', 'F']);
    // As on the shop's photo: two sides turned, nothing else can.
    const two = play("F' BR");
    expect(two.inShape()).toBe(false);
    expect(names(two).sort()).toEqual(['BR', 'F']);
  });

  it('keeps its shape while levels turn by any step and sides by half turns', () => {
    const st = State.solved(model);
    let seed = 5;
    for (let k = 0; k < 80; k++) {
      seed = (seed * 48271) % 2147483647;
      const g = seed % model.spec.grips.length;
      st.apply(st.step(g, g < 3 ? 1 + (seed % 4) : 2));
      expect(st.inShape()).toBe(true);
      expect(st.free()).toHaveLength(8);
    }
  });
});
