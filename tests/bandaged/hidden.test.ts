import { describe, expect, it } from 'vitest';
import { HIDDEN } from '../../src/bandaged/hiddenIds';
import type { BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { mulberry32, scramble } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State, move } from '../../src/bandaged/state';

type HiddenId = (typeof HIDDEN)[number]['id'];
const IDS = HIDDEN.map((p) => p.id);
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
const free = (s: State) => new Set([...s.free()].map((g) => s.model.spec.grips[g].name));

/** Layers seen along x, y and z, and the parts that only turn once other turns have cleared their cut. */
const SHAPE: Readonly<Record<HiddenId, { readonly layers: readonly [number, number, number]; readonly shut: string }>> = {
  'witeden-camouflage-2x2x3-1': { layers: [2, 3, 2], shut: 'R L U F B 2R 2L 2U 2F 2B' },
  'witeden-camouflage-2x2x3-2': { layers: [2, 3, 2], shut: 'R L U F B 2R 2L 2U 2F 2B' },
  'witeden-camouflage-3x3x4': { layers: [3, 4, 3], shut: 'R 2R B 2B' },
  'xu-mirror-camouflage-2x3x4': { layers: [2, 4, 3], shut: 'R L 2R 2L B 2B' },
  'xu-stealth-4x4x4': { layers: [4, 4, 4], shut: 'R 2R D 2D F 2F' },
  'xu-stealth-3x4x5': { layers: [5, 3, 4], shut: 'U D 2U 2D F 2F' },
  'lee-camouflage-mirror-4x4x4': { layers: [4, 4, 4], shut: 'B 2B Rc Lc Uc Dc Bc Ri Li Ui Di Bi' },
};

/**
 * Parts that open only when the whole puzzle has been turned over, so that they are the bottom or the cap held another way: a search
 * through all shapes of the 2x2x3s finds no other way, and the cap of the Lee cube is only whole where all its pieces sit.
 */
const HELD: Partial<Record<HiddenId, string>> = {
  'witeden-camouflage-2x2x3-1': SHAPE['witeden-camouflage-2x2x3-1'].shut,
  'witeden-camouflage-2x2x3-2': SHAPE['witeden-camouflage-2x2x3-2'].shut,
  'lee-camouflage-mirror-4x4x4': 'Rc Lc Uc Dc Bc Ri Li Ui Di Bi',
};

describe('boxes with hidden layers', () => {
  it.each(IDS)('%s shows the layers of its name, a sticker on every facelet', (id) => {
    const model = modelOf(id);
    const [x, y, z] = SHAPE[id].layers;
    const small = id === 'witeden-camouflage-2x2x3-2';
    // The middle layer of the second 2x2x3 is cut into a ring of twelve.
    expect(model.visible).toBe(small ? 8 + 12 : x * y * z - Math.max(0, x - 2) * Math.max(0, y - 2) * Math.max(0, z - 2));
    expect(model.stickerCount).toBe(small ? 8 + 4 * (4 + 4) : 2 * (x * y + y * z + z * x));
  });

  it.each(IDS)('%s: the hidden cuts are shut at the start, everything else turns', (id) => {
    const model = modelOf(id);
    const shut = SHAPE[id].shut.split(' ').sort();
    const open = free(State.solved(model));
    expect(model.spec.grips.map((g) => g.name).filter((n) => !open.has(n)).sort()).toEqual(shut);
  });

  it.each(IDS)('%s: scrambles are the same for a seed, legal, bring every hidden cut into play, and undo', (id) => {
    const model = modelOf(id);
    const held = new Set((HELD[id] ?? '').split(' '));
    const shut = SHAPE[id].shut.split(' ').filter((n) => !held.has(n));
    const turned = new Set<string>();
    const moved = new Set<number>();
    for (let seed = 1; seed <= 16; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(scramble(model, mulberry32(seed))).toEqual(turns);
      const s = State.solved(model);
      for (const t of turns) {
        expect(s.apply(t), formatTurn(model, t)).toBe(true);
        turned.add(model.spec.grips[t.grip].name);
      }
      s.at.forEach((m, i) => { if (m !== s.at[0]) moved.add(i); });
      expect(s.isSolved()).toBe(false);
      for (const t of [...turns].reverse()) expect(s.apply(s.inverse(t))).toBe(true);
      expect(s.isSolved()).toBe(true);
    }
    expect(shut.filter((n) => !turned.has(n))).toEqual([]);
    expect(moved.size).toBeGreaterThanOrEqual(model.visible - 1);
  });

  it.each(IDS)('%s: the example in the algorithm box can be played', (id) => {
    expect(after(id, modelOf(id).spec.example).isSolved()).toBe(false);
  });

  it('opens a hidden cut only when no piece lies across it, and shuts another', () => {
    // Turned a quarter, the right half of the 2x2x3 lies on its side: its short edge is now across the top.
    const s = after('witeden-camouflage-2x2x3-1', 'Rw');
    expect(free(s)).not.toEqual(free(State.solved(s.model)));
    expect(() => after('witeden-camouflage-2x2x3-1', 'R')).toThrow();
    expect(() => after('xu-stealth-3x4x5', 'U')).toThrow();
  });

  it('stops the ring of the second 2x2x3 where its lines meet the cuts, and only there', () => {
    const id = 'witeden-camouflage-2x2x3-2';
    const model = modelOf(id);
    const stops = (s: State) => s.stops(model.gripNamed('2D')).sort((a, b) => a - b);
    expect(stops(State.solved(model))).toHaveLength(11);
    // The stops are places: 27° on, the same twelve are open, each as far away as it is from there.
    const s = after(id, '2D');
    expect(stops(s)).toHaveLength(11);
    for (const name of ['Rw', 'Uw', 'Fw', 'D']) expect(free(s)).toContain(name);
    // A side turned there takes one corner with two pieces of one side, so the small pieces change partners.
    const t = after(id, "2D Rw2 Fw2 Rw2 2D'");
    expect(free(t)).toEqual(free(State.solved(model)));
    const ring = model.hulls.flatMap((h, i) => (Math.max(...h.map((p) => p[1])) - Math.min(...h.map((p) => p[1])) < 1.01 ? [i] : []));
    expect(ring).toHaveLength(12);
    /** The small pieces that share a quarter of the ring. */
    const trios = (state: State) => {
      const at = new Map<string, number[]>();
      for (const i of ring) {
        const pts = model.hulls[i].map((p) => move(state.motion(i), p));
        const key = [0, 2].map((k) => (pts.reduce((sum, p) => sum + p[k], 0) > 0 ? '+' : '-')).join('');
        at.set(key, [...(at.get(key) ?? []), i]);
      }
      return new Set([...at.values()].map((l) => l.sort((x, y) => x - y).join()));
    };
    const before = trios(State.solved(model));
    expect([...before].every((x) => x.split(',').length === 3)).toBe(true);
    expect([...trios(t)].filter((x) => before.has(x))).toEqual([]);
  });

  it('turns the cap of the Lee cube, or the layers under it, only when the cap is whole', () => {
    const id = 'lee-camouflage-mirror-4x4x4';
    expect(free(State.solved(modelOf(id)))).toContain('Fc');
    const s = after(id, 'D');
    expect(free(s)).not.toContain('Fc');
    expect(free(s)).not.toContain('Fi');
    expect(free(after(id, "D D'"))).toContain('Fc');
    // All four slices turned alike is the whole cube turned: the cap is on the right.
    expect(free(after(id, "Dw Uw'"))).toContain('Rc');
  });
});
