import { describe, expect, it } from 'vitest';
import { AJ, HEX } from '../../src/gridmods/aj';
import { recipeFor } from '../../src/gridmods/algorithms';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State, invertTurn } from '../../src/gridmods/state';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { checkBodies } from './bodies';

const IDS = Object.keys(AJ) as GridModId[];
const models = new Map<GridModId, Model>();
const modelOf = (id: GridModId) => {
  let hit = models.get(id);
  if (!hit) models.set(id, (hit = new Model(specOf(id))));
  return hit;
};

/** Pieces that show. */
const PIECES: Partial<Record<GridModId, number>> = {
  'aj-tower-triangle-prism': 12,
  'aj-triangle-domino': 18,
  'aj-triangular-prism': 26,
  'aj-master-triangular-prism': 56,
  'aj-master-hexagonal-prism': 56,
  'aj-master-hexagonal-prism-iii': 56,
  'aj-domino-pyramid': 18,
  // 23 cells of the 3×3 in halves; the buried halves of the left and right centres are part of the core.
  'aj-pyramid': 46,
};

const played = (model: Model, alg: string) => {
  const s = State.solved(model);
  for (const t of parseTurns(model, alg)) expect(s.apply(t), `${alg}: ${formatTurn(model, t)}`).toBe(true);
  return s;
};

// Whole meshes; the only faces without a sticker are the crumbs the model counts itself and leaves out of the panel.
checkBodies(IDS);

/** The boxes of the grid that the pieces fill, whichever piece fills them: with the same boxes every cell is halved alike. */
const boxes = (model: Model, s: State) =>
  model.pieces.map((p, i) => {
    const at = (v: readonly number[]) => mat3Vec(s.matrix(i), v.map((x) => Math.max(-9, Math.min(9, x))) as unknown as Vec3);
    const [a, b] = [at(p.block.lo), at(p.block.hi)];
    return [0, 1, 2].flatMap((k) => [Math.min(a[k], b[k]).toFixed(3), Math.max(a[k], b[k]).toFixed(3)]).join();
  }).sort().join(' ');

describe.each(IDS)('%s', (id) => {
  const model = modelOf(id);
  const { spec } = model;

  it('has every piece of its mechanism', () => {
    expect(model.pieces).toHaveLength(PIECES[id]!);
  });

  it('plays the example and lists every turn of a scramble, which undone gives the solved puzzle', () => {
    played(model, spec.example);
    for (let seed = 1; seed <= 3; seed++) {
      const turns = scramble(model, mulberry32(seed));
      const s = State.solved(model);
      const start = s.key();
      const text = turns.map((t) => formatTurn(model, t)).join(' ');
      for (const t of parseTurns(model, text)) expect(s.apply(t)).toBe(true);
      expect(s.isSolved()).toBe(false);
      expect(s.inShape()).toBe(false);
      for (const t of [...turns].reverse().map(invertTurn)) expect(s.apply(t)).toBe(true);
      expect(s.key()).toBe(start);
      expect(s.isSolved()).toBe(true);
    }
  });

  it('is scrambled so that every piece moves and every turn button is used', () => {
    const moved = new Set<number>();
    const used = new Set<number>();
    for (let seed = 1; seed <= 6; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        used.add(t.grip);
        expect(s.apply(t)).toBe(true);
        for (let i = 0; i < model.pieces.length; i++) if (s.turnOf(i) !== 0) moved.add(i);
      }
    }
    expect(moved.size).toBe(model.pieces.length);
    expect([...used].sort((a, b) => a - b)).toEqual(spec.grips.map((_, i) => i));
  });
});

describe('the shapes', () => {
  it('turn a layer by quarters where its section is a square, else by halves', () => {
    for (const id of ['aj-tower-triangle-prism', 'aj-triangle-domino', 'aj-domino-pyramid'] as const) {
      for (const g of specOf(id).grips) expect(g.degrees, `${id} ${g.name}`).toBe(g.k === (id === 'aj-domino-pyramid' ? 1 : 0) ? 90 : 180);
    }
  });

  it('keeps the shape of the Domino Pyramid under its level layers only', () => {
    const model = modelOf('aj-domino-pyramid');
    for (const alg of ['U', "D'", 'U2 D']) expect(played(model, alg).inShape()).toBe(true);
    for (const alg of ['R', 'F', 'M']) expect(played(model, alg).inShape()).toBe(false);
  });

  it('has slivers where a groove meets an edge just short of another groove, as the photos do', () => {
    const slivers = (id: GridModId) => modelOf(id).pieces.reduce((n, p) => n + p.faces.length, 0) - modelOf(id).stickerCount;
    expect(IDS.filter((id) => id !== 'aj-pyramid').map(slivers)).toEqual([4, 4, 6, 12, 0, 0, 0]);
  });

  it('has the six sides of the Master Hexagonal Prism in the order of the museum photos, white and yellow at the ends', () => {
    // green, purple, red, blue, pink, brown round the prism; then white, yellow
    expect(HEX.colors).toEqual(['#2f9e44', '#6d3aa8', '#c4202b', '#1f63c4', '#dd8fb4', '#c97152', '#ecebe6', '#efd21f']);
  });

  it('shows four pieces on each end of the long hexagonal prism and sixteen on each end of the short one', () => {
    const ends = (id: GridModId) => {
      const model = modelOf(id);
      return model.pieces.filter((p) => p.faces.includes(6)).length;
    };
    expect(ends('aj-master-hexagonal-prism')).toBe(16);
    expect(ends('aj-master-hexagonal-prism-iii')).toBe(4);
  });
});

describe('the AJ Pyramid', () => {
  const model = modelOf('aj-pyramid');
  const can = (s: State, name: string) => s.canTurn(model.gripNamed(name));

  it('always turns the faces of its 3×3, and no half layer when solved', () => {
    const s = State.solved(model);
    const rng = mulberry32(5);
    const faces = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'];
    for (let i = 0; i < 200; i++) {
      for (const f of faces) expect(can(s, f)).toBe(true);
      expect(s.apply({ grip: model.gripNamed(faces[Math.floor(rng() * 9)]), steps: 1 })).toBe(true);
    }
    for (const half of ['1R', '2R', '1L', '2L']) expect(can(State.solved(model), half)).toBe(false);
  });

  it('plays every algorithm of its scramble, which leaves the cells halved as before with halves changed about', () => {
    const { algorithms } = recipeFor('aj-pyramid')!;
    const solved = boxes(model, State.solved(model));
    for (const alg of algorithms) {
      const s = played(model, alg);
      expect(boxes(model, s), alg).toBe(solved);
      expect(s.isSolved()).toBe(false);
      expect(/[12][RL]/.test(alg)).toBe(true);
    }
  });

  it('parts the halves of every cell in one scramble or another', () => {
    const cell = (i: number) => model.pieces[i].block.lo.map((lo, k) => (model.pieces[i].block.hi[k] < 0 ? -1 : lo > 0 ? 1 : 0)).join();
    const pairs = model.pieces.flatMap((_, i) => model.pieces.flatMap((__, j): [number, number][] => (j > i && cell(i) === cell(j) ? [[i, j]] : [])));
    expect(pairs).toHaveLength(20);
    const together = new Set(pairs);
    for (let seed = 1; seed <= 8; seed++) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) expect(s.apply(t)).toBe(true);
      for (const pair of pairs) if (s.turnOf(pair[0]) !== s.turnOf(pair[1])) together.delete(pair);
    }
    expect([...together].map(([i]) => cell(i))).toEqual([]);
  });

  it('turns halves of both sides in its scrambles, by both depths', () => {
    const used = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) for (const t of scramble(model, mulberry32(seed))) used.add(model.spec.grips[t.grip].name);
    for (const half of ['1R', '2R', '1L', '2L']) expect(used).toContain(half);
  });
});
