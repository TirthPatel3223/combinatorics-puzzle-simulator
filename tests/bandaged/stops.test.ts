/** The 3×3×3s with stops of HKNowStore chunk 14 (src/bandaged/specs/stops.ts), and TomZ's Ultimate, corrected along with them. */

import { describe, expect, it } from 'vitest';
import type { BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { mulberry32, neighbours, scramble, togetherness } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State, type Turn } from '../../src/bandaged/state';

const IDS: readonly BandagedId[] = [
  'tomz-constrained-cube-mix-1', 'tomz-constrained-cube-mix-2', 'tomz-constrained-cube-mix-3', 'tomz-constrained-180-hybrid',
  'evgeniy-edge-road-cube', 'evgeniy-corner-road-cube', 'evgeniy-belt-road-cube', 'okamoto-latch-cube-3', 'tomz-constrained-cube-ultimate',
];
const models = new Map<BandagedId, Model>();
const modelOf = (id: BandagedId) => {
  if (!models.has(id)) models.set(id, new Model(specOf(id)));
  return models.get(id)!;
};
const after = (id: BandagedId, moves: string) => {
  const model = modelOf(id);
  const s = State.solved(model);
  for (const t of parseTurns(model, moves)) if (!s.apply(t)) throw new Error(`blocked at ${formatTurn(model, t)}`);
  return s;
};
const freeNames = (s: State) => [...s.free()].map((g) => s.model.spec.grips[g].name).join(' ');

/** How many quarters each face goes clockwise from home; 4 stands for round and round. In the order U R F D L B. */
const LIMITS: Partial<Record<BandagedId, readonly number[]>> = {
  'tomz-constrained-cube-mix-1': [1, 2, 1, 2, 1, 2],
  'tomz-constrained-cube-mix-2': [3, 1, 3, 1, 3, 1],
  'tomz-constrained-cube-mix-3': [2, 3, 2, 3, 2, 3],
  'tomz-constrained-180-hybrid': [2, 4, 4, 2, 4, 4],
  'tomz-constrained-cube-ultimate': [1, 2, 0, 1, 2, 4],
};

/*
 * A sign locks the very face it lies on, so no turn of that face ever carries its piece. A signed edge stays beside its centre
 * for good, and a signed corner beside one of its edges: a pair each.
 */
const TIED: Partial<Record<BandagedId, number>> = { 'evgeniy-edge-road-cube': 4, 'evgeniy-corner-road-cube': 4, 'evgeniy-belt-road-cube': 8 };

describe('stops of chunk 14', () => {
  it.each(Object.entries(LIMITS) as [BandagedId, number[]][])('%s: each face stops where its groove ends', (id, limits) => {
    [...'URFDLB'].forEach((f, k) => {
      const n = limits[k];
      if (n === 4) {
        expect(after(id, `${f} ${f} ${f} ${f}`).isSolved()).toBe(true);
        expect(after(id, `${f}' ${f}`).isSolved()).toBe(true);
        return;
      }
      if (n) {
        after(id, `${f}${n === 1 ? '' : n}`);
        expect(() => after(id, `${f}${n === 1 ? '' : n} ${f}`)).toThrow();
      } else expect(() => after(id, f)).toThrow();
      expect(() => after(id, `${f}'`)).toThrow();
    });
  });

  it('draws a groove only in a face with a stop', () => {
    const teeth = (id: BandagedId) => modelOf(id).pieces.filter((p) => p.kind === 'tooth').length;
    // The Ultimate's yellow face is free: plain, with no disc under it.
    expect([teeth('tomz-constrained-cube-mix-1'), teeth('tomz-constrained-180-hybrid'), teeth('tomz-constrained-cube-ultimate')]).toEqual([6, 2, 5]);
  });

  it.each(['evgeniy-edge-road-cube', 'evgeniy-corner-road-cube', 'evgeniy-belt-road-cube'] as const)('%s: only the blue face is locked at first, and a sign locks the face it is led to', (id) => {
    const m = modelOf(id);
    expect(freeNames(State.solved(m))).toBe('R L U D B');
    // U takes the signs of the top row to the left.
    expect(freeNames(after(id, 'U'))).not.toContain('L');
    expect(State.solved(m).obstacle(m.gripNamed('F'), 1)).toContain('no-entry');
  });

  it('puts 4, 4 and 8 signs on the road cubes', () => {
    const signs = (id: BandagedId) => modelOf(id).pieces.reduce((a, p) => a + (p.arts?.length ?? 0), 0);
    expect([signs('evgeniy-edge-road-cube'), signs('evgeniy-corner-road-cube'), signs('evgeniy-belt-road-cube')]).toEqual([4, 4, 8]);
  });

  it('latches four faces of the Latch Cube III and leaves green and blue plain', () => {
    const m = modelOf('okamoto-latch-cube-3');
    const s = State.solved(m);
    const ways = (f: string) => [1, -1].map((k) => s.canStep(m.gripNamed(f), k));
    expect(ways('R')).toEqual([true, true]);
    expect(ways('L')).toEqual([true, true]);
    expect(ways('F')).toEqual([true, false]);
    expect(ways('D')).toEqual([true, false]);
    expect(ways('U')).toEqual([false, true]);
    expect(ways('B')).toEqual([false, true]);
  });

  it.each(IDS)('%s: its example can be played from solved', (id) => {
    after(id, modelOf(id).spec.example);
  });

  it.each(IDS)('%s: scrambles are listed, legal and undone, and everything that can come apart does', (id) => {
    const model = modelOf(id);
    const pairs = neighbours(model);
    const parted = new Set<number>();
    const turned = new Set<string>();
    const moved = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const turns = scramble(model, mulberry32(seed));
      const s = State.solved(model);
      const done: Turn[] = [];
      for (const t of turns) {
        expect(s.apply(t), formatTurn(model, t)).toBe(true);
        turned.add(model.spec.grips[t.grip].name);
        done.push(t);
      }
      expect(togetherness(s)).toBeLessThan(0.5);
      pairs.forEach(([a, b], k) => { if (s.at[a] !== s.at[b]) parted.add(k); });
      model.pieces.forEach((_, i) => { if (s.at[i]) moved.add(i); });
      for (const t of done.reverse()) expect(s.apply(s.inverse(t))).toBe(true);
      expect(s.isSolved()).toBe(true);
    }
    // The Ultimate's white face is locked for good.
    expect([...turned].sort().join('')).toBe(id === 'tomz-constrained-cube-ultimate' ? 'BDLRU' : 'BDFLRU');
    expect(parted.size).toBe(pairs.length - (TIED[id] ?? 0));
    // All but the centres leave home; a centre only spins.
    expect(model.pieces.filter((p, i) => (p.kind === 'corner' || p.kind === 'edge') && !moved.has(i))).toEqual([]);
  });
});
