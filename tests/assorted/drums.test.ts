import { describe, expect, it } from 'vitest';
import { SLOPPY_ALGORITHMS } from '../../src/assorted/algorithms';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { kindsOf, scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { angleBetween } from './angles';
import { modelOf } from './checks';

const after = (id: AssortedId, text: string) => {
  const st = State.solved(modelOf(id));
  for (const m of parseSequence(modelOf(id), text)) expect(st.apply(resolveMove(st, m)!), `${id} ${text}`).toBe(true);
  return st;
};
const DRUMS = ['sengso-war-drum-2', 'sengso-war-drum-4', 'sengso-war-drum-5'] as const;

describe('War Drums', () => {
  it('have the pieces of the real ones: by colours shown', () => {
    const shown = (id: AssortedId) => [1, 2, 3].map((n) => modelOf(id).pieces.filter((p) => !p.hidden && p.faces.length === n).length);
    // Without edges: the middles of the eight faces and the petals round the hexagons show one colour, the corners three.
    expect(shown('sengso-war-drum-2')[2]).toBe(12);
    // Four pieces along an edge between hexagons on the 4-layer drum, five on the 5-layer one: six edges with one more each.
    const edges = DRUMS.map((id) => shown(id)[1]);
    expect(edges[2] - edges[1]).toBe(6);
    expect(DRUMS.map((id) => shown(id)[2])).toEqual([12, 12, 12]);
  });

  it.each(DRUMS)('%s: a triangle has the colour of the hexagon opposite, and neither turn changes the other', (id) => {
    const { spec } = modelOf(id);
    expect(spec.body.slice(4).map((f) => f.color)).toEqual(spec.body.slice(0, 4).map((f) => f.color));
    for (const [a, b] of [['F', 'B'], ['R', 'DL'], ['L', 'DR'], ['D', 'U']]) expect(after(id, `${a} ${b} ${a}' ${b}'`).isSolved()).toBe(true);
    expect(after(id, "F R F' R'").isSolved()).toBe(false);
    expect(after(id, "F U F' U'").isSolved()).toBe(false);
  });

  it('keep their shape with every turn, slices too', () => {
    for (const id of DRUMS) {
      const s = scramble(modelOf(id), seededRng(3));
      const st = State.solved(modelOf(id));
      for (const t of s.turns) {
        expect(st.apply(t)).toBe(true);
        expect(st.free()).toHaveLength(modelOf(id).spec.grips.length);
      }
      if (id !== 'sengso-war-drum-2') expect(s.turns.some((t) => t.name.startsWith('2'))).toBe(true);
    }
  });
});

describe('Sloppy Cube', () => {
  const id = 'oskar-sloppy-3x3x3';

  it('has six half-axes 87° apart, but for three pairs, and none in line', () => {
    const axes = modelOf(id).spec.grips.map((g) => g.axis);
    const angles = axes.flatMap((a, i) => axes.slice(i + 1).map((b) => angleBetween(a, b).toFixed(1))).sort();
    expect(angles.filter((x) => x === '87.0')).toHaveLength(9);
    expect(angles.filter((x) => x === '99.8')).toHaveLength(3);
    expect(angles.filter((x) => x === '170.7')).toHaveLength(3);
    expect(modelOf(id).spec.group).toHaveLength(6);
  });

  it('stops where one neighbour comes free, never at a right angle', () => {
    const st = State.solved(modelOf(id));
    for (const g of modelOf(id).spec.grips.keys()) {
      const stops = st.stops(g, 1);
      expect(stops.map((s) => Math.round((s.angle * 18000) / Math.PI) / 100)).toEqual([87.15, 99.99, 172.86, 187.14, 260.01, 272.85]);
      for (const { turn } of stops) {
        const next = st.clone();
        next.apply(turn);
        expect(next.inShape()).toBe(false);
        // The layer itself, the one opposite and that neighbour.
        expect(next.free()).toHaveLength(3);
      }
    }
  });

  it('comes back to a cube after each algorithm, with corners and edges in other places', () => {
    const kinds = kindsOf(modelOf(id));
    for (const text of SLOPPY_ALGORITHMS) {
      const st = after(id, text);
      expect(st.inShape(), text).toBe(true);
      expect(st.isSolved(), text).toBe(false);
      const middle = modelOf(id).pieces.findIndex((p) => p.faces.length === 1);
      const moved = new Set(modelOf(id).pieces.flatMap((_, i) => (st.orientation(i) !== st.orientation(middle) ? [kinds[i]] : [])));
      expect(moved.size, text).toBeGreaterThan(1);
    }
  });
});
