import { describe, expect, it } from 'vitest';
import { CUBEMODS, type CubeModId } from '../../src/cubemods/ids';
import { type Model, modelOf as storedModelOf } from '../../src/cubemods/model';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/cubemods/notation';
import { buildPieces } from '../../src/cubemods/render/csg';
import { specOf } from '../../src/cubemods/specs';
import { State, invertTurn } from '../../src/cubemods/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { readyPieces } from '../ready';

const models = new Map<CubeModId, Model>();
const modelOf = (id: CubeModId) => {
  if (!models.has(id)) models.set(id, storedModelOf(specOf(id)));
  return models.get(id)!;
};
const ids = CUBEMODS.map((p) => p.id);

/** Visible pieces by how many faces they show, from one up, counted on the photos. */
const PIECES: Record<CubeModId, readonly number[]> = {
  'qiyi-clover-cube': [24, 12],
  'qiyi-clover-cube-plus': [24, 24],
  'four-leaf-clover-plus-6-color': [24, 24],
  'lee-super-clover-plus': [48, 24],
  'meilong-clover-3x3': [6, 12, 8],
  'diansheng-corner-turning-3x3': [6, 36, 8],
  'limcube-fission-skewb': [30, 24],
  // The last one is the frame.
  'limcube-rexo-cube': [30, 0, 12, 0, 0, 1],
  'limcube-mixup-skewb-prism': [32, 12, 12],
  'mf8-skewby-2x2-octahedron': [32],
  'shattered-eye-cube': [12, 0, 4],
  'limcube-2x2-maple-leaf-cube': [24, 12, 4],
  'limcube-cakez': [14, 18],
  'limcube-superz': [24, 0, 8],
  'limcube-wonderz': [24, 0, 8],
  'limcube-ghostz-cube': [8, 15, 9],
  'limcube-hyperv': [24, 12, 8],
  'limcube-crucis-cube-v1': [54, 0, 8],
  'limcube-crucis-cube-v2': [54, 0, 8],
  'limcube-crucis-cube-v3': [54, 0, 8],
  'limcube-crucis-cube-v4': [54, 0, 8],
  'limcube-crucis-mixup-cube': [6, 12, 8],
  'z-hawkeye-cube': [6, 0, 4],
  'qiyi-six-spot-cube': [6, 0, 4],
  'shengshou-eye-cube': [6, 0, 4],
};

/** Layers whose turn can leave the colours as they were: a petal tip or half centre among its own colour, an edge with one colour on both sides. */
const UNSEEN: Partial<Record<CubeModId, readonly string[]>> = { 'lee-super-clover-plus': ['Petal tips'], 'four-leaf-clover-plus-6-color': ['Edges'], 'shattered-eye-cube': ['Centres'] };

describe.each(ids.map((id) => [id] as const))('%s', (id) => {
  it('has the pieces of the real puzzle, alike under the rotations of its shape', () => {
    const model = modelOf(id);
    const shown = model.pieces.filter((p) => !p.hidden);
    expect(PIECES[id].map((_, i) => shown.filter((p) => p.faces.length === i + 1).length)).toEqual(PIECES[id]);
    expect(model.count).toBe(PIECES[id].reduce((a, b) => a + b));
    for (const g of model.spec.group) {
      for (const p of shown) {
        const q = mat3Vec(g, p.center);
        expect(shown.some((o) => Math.hypot(o.center[0] - q[0], o.center[1] - q[1], o.center[2] - q[2]) < 1e-6)).toBe(true);
      }
    }
  });

  it('turns every layer that is free when solved, and back', () => {
    const model = modelOf(id);
    const solved = State.solved(model);
    const unseen = UNSEEN[id] ?? [];
    if (!model.spec.bandaged) expect(solved.free()).toHaveLength(model.spec.grips.length);
    model.spec.grips.forEach(({ degrees }, g) => {
      if (!solved.canTurn(g)) return;
      const turns = degrees ? [solved.step(g, 1)] : solved.stops(g, 1).map((s) => s.turn);
      expect(turns.length).toBeGreaterThan(0);
      for (const t of turns) {
        const st = solved.clone();
        expect(st.apply(t)).toBe(true);
        // Some turns only carry pieces of one colour round: they show no change.
        if (!unseen.includes(model.spec.grips[g].group)) expect(st.isSolved()).toBe(false);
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
    for (const g of State.solved(model).free()) {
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
    if (!model.spec.look.skin) model.pieces.forEach((p, i) => p.hidden || expect(built[i].stickersFrom).toBeLessThan(built[i].indices.length));
    // Each point of a piece's mesh lies on that piece's side of every cut.
    model.pieces.forEach((p, i) => {
      if (p.hidden) return;
      for (let k = 0; k < built[i].positions.length; k += 3 * 37) {
        const q = [built[i].positions[k], built[i].positions[k + 1], built[i].positions[k + 2]] as const;
        model.spec.cuts.forEach((c, j) => {
          if (c.s.kind === 'plane' && p.sides[j]) expect((dot(c.s.n, q) - c.s.d) * p.sides[j]).toBeGreaterThan(-1e-3);
        });
      }
    });
  });

  it('never blocks a layer, unless it jumbles or is bandaged', () => {
    const model = modelOf(id);
    if (model.spec.jumbles || model.spec.bandaged) return;
    const st = State.solved(model);
    let seed = 5;
    for (let k = 0; k < 60; k++) {
      seed = (seed * 48271) % 2147483647;
      st.apply(st.step(seed % model.spec.grips.length, 1));
      expect(st.free()).toHaveLength(model.spec.grips.length);
    }
  });
});

/** The names of the layers that can turn after `text`. */
const freeAfter = (id: CubeModId, text: string) => {
  const model = modelOf(id);
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) expect(st.apply(resolveMove(st, m)!), text).toBe(true);
  return st.free().map((g) => model.spec.grips[g].name);
};

describe('what makes each family its own', () => {
  it('stops the edges of the clovers where their axes meet others, at arccos 1/3 and its supplement', () => {
    for (const id of ['qiyi-clover-cube', 'qiyi-clover-cube-plus', 'four-leaf-clover-plus-6-color', 'lee-super-clover-plus'] as const) {
      const model = modelOf(id);
      const edge = model.spec.grips.findIndex((g) => g.degrees === 180);
      const angles = State.solved(model).stops(edge, 1).map((s) => +((s.angle * 180) / Math.PI).toFixed(2));
      expect(angles).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
    }
  });

  it('keeps the bound corners of the Crucis Cubes with the middle layers', () => {
    const faces = (id: CubeModId) => freeAfter(id, '').filter((n) => n.length === 1).length;
    expect((['limcube-crucis-cube-v2', 'limcube-crucis-cube-v3', 'limcube-crucis-cube-v4'] as const).map(faces)).toEqual([3, 0, 1]);
    // A bound corner frees one layer and holds another when a Skewb half carries it off.
    expect(new Set(freeAfter('limcube-crucis-cube-v2', 'UBL'))).not.toEqual(new Set(freeAfter('limcube-crucis-cube-v2', '')));
  });

  it('lets the WonderZ turn like a Skewb only once its slotted corners gather', () => {
    expect(freeAfter('limcube-wonderz', '')).toEqual(['U', 'D', 'F', 'B', 'R', 'L']);
    expect(freeAfter('limcube-wonderz', "R' F U'").length).toBeGreaterThan(6);
  });

  it('moves the second layers of the Mixup Skewb Prism by 60 degrees, halves still free', () => {
    const model = modelOf('limcube-mixup-skewb-prism');
    const st = State.solved(model);
    const [move] = parseSequence(model, '2U');
    const turn = resolveMove(st, move)!;
    expect(st.members(turn.grip).length).toBeGreaterThan(0);
    st.apply(turn);
    expect(st.isSolved()).toBe(false);
    expect(st.free().filter((g) => model.spec.grips[g].group === 'Halves')).toHaveLength(8);
  });

  it('lets no layer of the GhostZ but two turn before its way in', () => {
    expect(freeAfter('limcube-ghostz-cube', '').length).toBeLessThan(5);
    expect(freeAfter('limcube-ghostz-cube', 'T').length).toBeGreaterThan(10);
  });
});
