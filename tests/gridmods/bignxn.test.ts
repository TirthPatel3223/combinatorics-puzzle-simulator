import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';

/** Lee's large mods: layers an axis, moves a scramble draws, pieces, pieces that show a side (all of them). */
const MODS: readonly (readonly [GridModId, number, number, number])[] = [
  ['lee-axis-cube-5x5', 5, 80, 98],
  ['lee-axis-cube-6x6', 6, 100, 152],
  ['lee-dual-fisher-5x5', 5, 80, 98],
  ['lee-dual-fisher-6x6', 6, 100, 152],
  ['lee-6x6-fisher-cuboid', 6, 100, 152],
];

describe.each(MODS)('%s', (id, n, length, pieces) => {
  const model = new Model(specOf(id));

  it('turns every single layer, outer and inner', () => {
    expect(model.pieces.length).toBe(pieces);
    expect(model.spec.grips).toHaveLength(3 * n);
    expect(State.solved(model).free().size).toBe(3 * n);
  });

  it('gives every outside of a piece a sticker', () => {
    // Faces too narrow for one would be left black; the model counts those away.
    expect(model['slivers']).toBe(0);
  });

  it('is mixed by every scramble, and every piece and layer takes part', () => {
    const home = State.solved(model);
    const moved = new Set<number>();
    const used = new Set<number>();
    let least = 1;
    for (let seed = 1; seed <= 8; seed++) {
      const turns = scramble(model, mulberry32(seed));
      // Two turns of one layer in a row are written as one, so a few may be fewer.
      expect(turns.length).toBeGreaterThan(0.8 * length);
      const s = State.solved(model);
      for (const t of turns) {
        expect(s.apply(t)).toBe(true);
        used.add(t.grip);
      }
      let out = 0;
      model.pieces.forEach((_, i) => {
        if (s.turnOf(i) === home.turnOf(i)) return;
        moved.add(i);
        out++;
      });
      least = Math.min(least, out / pieces);
    }
    expect(moved.size).toBe(pieces);
    expect(used.size).toBe(3 * n);
    expect(least).toBeGreaterThan(0.85);
  });
});
