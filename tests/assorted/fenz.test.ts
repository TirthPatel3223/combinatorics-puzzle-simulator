import { describe, expect, it } from 'vitest';
import { FENZ, FLOWER, PYRAMID } from '../../src/assorted/families/fenz';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { homeShare, scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { dot } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const IDS = Object.keys(FENZ) as AssortedId[];
const free = (st: State) => st.free().map((g) => st.model.spec.grips[g].name).join('');
const after = (id: AssortedId, text: string) => {
  const st = State.solved(modelOf(id));
  for (const m of parseSequence(modelOf(id), text)) expect(st.apply(resolveMove(st, m)!), `${id} ${text}`).toBe(true);
  return st;
};

describe("Fenz's Bermudas", () => {
  it('stand on the axes of a tetrahedron, or on three between which two sevenths of a turn fit', () => {
    expect(IDS).toHaveLength(7);
    for (const a of PYRAMID.axes) for (const b of PYRAMID.axes) if (a !== b) expect(dot(a, b)).toBeCloseTo(-1 / 3, 9);
    for (const a of FLOWER.axes) for (const b of FLOWER.axes) if (a !== b) expect((Math.acos(dot(a, b)) * 180) / Math.PI).toBeCloseTo(100.487, 2);
  });

  it('let a face turn only while its neighbours have a line along its edge', () => {
    // The only faces that turn at first are those whose neighbours all lie the ordinary way.
    const first: Record<string, string> = { 'pyraminx-earth': 'FD', 'pyraminx-venus': 'D', 'pyraminx-mercury': 'D', 'flower-earth': 'FLR', 'flower-venus': 'FLR', 'flower-mercury': 'L' };
    for (const [id, names] of Object.entries(first)) expect(free(State.solved(modelOf(`fenz-bermuda-${id}` as AssortedId))), id).toBe(names);
    // Set straight, a Fisher face lets all go.
    expect(free(after('fenz-bermuda-pyraminx-mercury', 'D'))).toBe('FLRD');
  });

  it('frees every face sooner or later', () => {
    for (const id of IDS) {
      const model = modelOf(id);
      const rng = seededRng(7);
      const st = State.solved(model);
      const seen = new Set<number>();
      for (let k = 0; k < 400; k++) {
        const now = st.free();
        now.forEach((g) => seen.add(g));
        st.apply(st.step(now[Math.floor(rng() * now.length)], 1 + Math.floor(rng() * 2)));
      }
      expect(seen.size, id).toBe(model.spec.grips.length);
    }
  });

  it('take their turns in steps of 60° or 120°, the Flowers in sevenths, and leave their shape', () => {
    const degrees = (id: AssortedId) => modelOf(id).spec.grips.map((g) => Math.round(g.degrees));
    expect(degrees('fenz-bermuda-pyraminx-earth')).toEqual([60, 120, 120, 120]);
    expect(degrees('fenz-bermuda-pyraminx-venus')).toEqual([60, 120, 120, 60]);
    expect(degrees('fenz-bermuda-pyraminx-mercury')).toEqual([120, 120, 120, 60]);
    expect(degrees('fenz-bermuda-flower-mars')).toEqual([51, 51, 51]);
    for (const id of IDS) {
      const st = State.solved(modelOf(id));
      for (const t of scramble(modelOf(id), seededRng(3)).turns) expect(st.apply(t)).toBe(true);
      expect(st.inShape(), id).toBe(false);
    }
  });

  it('never turn a layer twice in a row in a scramble, though other layers are often held', () => {
    for (const id of IDS) {
      for (let seed = 1; seed <= 5; seed++) {
        const { turns } = scramble(modelOf(id), seededRng(seed));
        expect(turns.filter((t, i) => i > 0 && t.grip === turns[i - 1].grip), `${id} ${seed}`).toHaveLength(0);
      }
    }
  });

  it('keep the middle of the Flower still while everything round it is mixed', () => {
    const model = modelOf('fenz-bermuda-flower-earth');
    // Three stickers in the pit at the back, three beside the notches.
    const core = model.pieces.findIndex((p) => p.inner);
    expect(new Set(model.pieces[core].spots.map((s) => s.color)).size).toBe(3);
    expect(model.pieces[core].faces).toHaveLength(6);
    const homes: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const st = State.solved(model);
      for (const t of scramble(model, seededRng(seed)).turns) st.apply(t);
      expect(st.orientation(core)).toBe(0);
      homes.push(homeShare(st));
    }
    expect(homes.reduce((a, b) => a + b) / homes.length).toBeLessThan(0.25);
  });
});
