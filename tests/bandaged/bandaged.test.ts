import { describe, expect, it } from 'vitest';
import { BANDAGED, type BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { buildPieces } from '../../src/bandaged/render/build';
import { mulberry32, scramble, togetherness } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { KIT } from '../../src/bandaged/specs/tiled';
import { State, type Turn, move } from '../../src/bandaged/state';

const IDS = BANDAGED.map((p) => p.id);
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
const freeNames = (s: State) => [...s.free()].map((g) => s.model.spec.grips[g]).filter((g) => !g.quiet).map((g) => g.name).join(' ');

/** Parts that can turn in the solved puzzle, from the photos and shop texts. */
const FREE: Partial<Record<BandagedId, string>> = {
  'tomz-constrained-cube-ultimate': 'R L U D',
  'evgeniy-cross-road-cube': 'R U B',
  'tim-button-cube': 'R L',
  'cubestyle-constrained-3x3x2': 'R L F B M S',
  'calvins-padlock-cube': 'R L U D M E',
  'calvins-bandaged-2x2-asymmetric': 'F B',
  'calvins-bandaged-2x2-latch': 'U D F B',
  'calvins-bandaged-2x2-symmetric': 'U D F B',
  'calvins-maze-300-cube': 'R D',
  'evgeniy-spiral-3x3': 'U',
  'z-bandaged-cube-a': 'R D B',
  'z-bandaged-cube-b': 'R U B',
  'z-bandaged-cube-c': 'R U F',
  'calvins-4x4-challenger': 'D 2D Rw Lw Uw Dw Fw Bw',
  'evgeniy-bricks-4x4': 'Uw Dw',
  'evgeniy-fence-4x4': 'F B',
  'evgeniy-spiral-4x4': 'F',
  'evgeniy-spiral-5x5': 'F',
  'witeden-ai-bandaged-cube': 'Rw Lw Uw Dw Fw Bw',
  'cubetwist-bandaged-pyraminx': 'U L B u l r b',
  'calvins-evil-twin-4x4': 'U D',
  'devil-twin-5x5': 'U Uw D',
  'witeden-camouflage-3x3x3': 'Rw Lw Uw Dw Fw Bw L D B',
  'witeden-roadblock-1': 'R L U D F B',
  'witeden-roadblock-2': 'R L F B 3u 4u 1d 2d 3d 4d',
};

describe('bandaged puzzles', () => {
  it('has 43 of them, each with its own id', () => {
    expect(new Set(IDS).size).toBe(43);
  });

  it.each(Object.entries(FREE) as [BandagedId, string][])('%s starts with the right parts free', (id, names) => {
    expect(freeNames(State.solved(modelOf(id)))).toBe(names);
  });

  it.each(IDS)('%s: every part turns round to where it began, and one step back undoes one step', (id) => {
    const model = modelOf(id);
    const s = State.solved(model);
    expect(s.isSolved()).toBe(true);
    for (const grip of s.free()) for (const steps of s.stops(grip)) {
      const t = s.clone();
      expect(t.apply({ grip, steps })).toBe(true);
      const back = t.inverse({ grip, steps });
      expect(t.apply(back)).toBe(true);
      expect(t.key()).toBe(s.key());
    }
  });

  it.each(IDS)('%s: scrambles are legal, listed in full, mix the puzzle and undo to solved', (id) => {
    const model = modelOf(id);
    for (const seed of [1, 2, 3]) {
      const turns = scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThan(20);
      const s = State.solved(model);
      const done: Turn[] = [];
      for (const t of turns) {
        expect(s.apply(t), formatTurn(model, t)).toBe(true);
        done.push(t);
      }
      expect(s.isSolved()).toBe(false);
      expect(togetherness(s)).toBeLessThan(id === 'cubestyle-constrained-3x3x2' ? 0.7 : 0.5);
      // The list in the panel says the same moves.
      const read = parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' '));
      const again = State.solved(model);
      for (const t of read) again.apply(t);
      expect(again.key()).toBe(s.key());
      for (const t of done.reverse()) expect(s.apply(s.inverse(t))).toBe(true);
      expect(s.key()).toBe(State.solved(model).key());
    }
  });

  it.each(IDS.filter((id) => specOf(id).scramble.algorithms))('%s: its algorithms can follow each other in any order', (id) => {
    const model = modelOf(id);
    const algs = specOf(id).scramble.algorithms!;
    const names = freeNames(State.solved(model));
    const s = State.solved(model);
    for (const k of [...algs.keys(), ...[...algs.keys()].reverse()]) {
      for (const t of parseTurns(model, algs[k])) expect(s.apply(t)).toBe(true);
      expect(freeNames(s)).toBe(names);
    }
  });

  it.each(IDS)('%s draws whole meshes with colours of its own', (id) => {
    const model = modelOf(id);
    const built = buildPieces(model);
    expect(built).toHaveLength(model.pieces.length);
    for (const b of built) {
      expect(b.positions.every(Number.isFinite)).toBe(true);
      expect(b.normals.every(Number.isFinite)).toBe(true);
      expect(Math.max(-1, ...b.paint)).toBeLessThan(model.spec.colors.length);
    }
  });
});

describe('the rules of the constrained cubes', () => {
  it('stops the TomZ faces at their limits, both ways', () => {
    expect(() => after('tomz-constrained-cube-90', 'R2')).toThrow();
    expect(() => after('tomz-constrained-cube-90', "R'")).toThrow();
    expect(after('tomz-constrained-cube-90', "R R'").isSolved()).toBe(true);
    expect(() => after('tomz-constrained-cube-180', 'R3')).toThrow();
    expect(() => after('tomz-constrained-cube-270', "R'")).toThrow();
    expect(() => after('tomz-constrained-cube-270', 'R3 R')).toThrow();
    expect(() => after('tomz-constrained-cube-ultimate', 'F')).toThrow();
    expect(() => after('tomz-constrained-cube-ultimate', 'U2')).toThrow();
    after('tomz-constrained-cube-ultimate', 'R2 U');
  });

  it('lets latched faces turn one way only, and undoes a turn by going on round', () => {
    const m = modelOf('okamoto-latch-cube');
    const s = State.solved(m);
    const F = m.gripNamed('F');
    expect(s.canStep(F, 1)).toBe(true);
    expect(s.canStep(F, -1)).toBe(false);
    s.apply({ grip: F, steps: 1 });
    expect(s.inverse({ grip: F, steps: 1 })).toEqual({ grip: F, steps: 3 });
    expect(State.solved(m).canStep(m.gripNamed('U'), 1)).toBe(false);
    const two = modelOf('okamoto-latch-cube-2');
    expect(State.solved(two).canStep(two.gripNamed('L'), -1)).toBe(true);
    // U brings the upper arrow of the front face round to the left.
    const up = after('okamoto-latch-cube-2', 'U');
    expect([up.canStep(two.gripNamed('L'), 1), up.canStep(two.gripNamed('L'), -1)]).toEqual([true, false]);
  });

  it('locks a face that shows a no-entry sign, wherever the sign goes', () => {
    const m = modelOf('evgeniy-cross-road-cube');
    expect(freeNames(after('evgeniy-cross-road-cube', 'U'))).not.toContain('L');
    expect(State.solved(m).obstacle(m.gripNamed('F'), 1)).toContain('no-entry');
  });

  it('twists a whole button and lets half a one block', () => {
    const m = modelOf('tim-button-cube');
    const s = after('tim-button-cube', 'fur');
    expect(freeNames(s)).not.toBe(freeNames(State.solved(m)));
    expect(() => after('tim-button-cube', 'R fur')).toThrow();
  });
});

describe('fused cubes and odd stops', () => {
  it('turns the Evil Twin as in its photos: a step after U, then the left cube turns', () => {
    const s = after('calvins-evil-twin-4x4', "U'");
    const far = Math.max(...s.model.hulls.flatMap((h, i) => h.map((p) => Math.abs(move(s.motion(i), p)[0] - 2))));
    expect(far).toBeCloseTo(3, 5);
    expect([...s.free()].length).toBeGreaterThan(0);
  });

  it('carries a whole small cube of the Muscle Man along, and turns its layers about its own frame', () => {
    const s = after('muscle-man', "U aU U' aU'");
    expect(s.isSolved()).toBe(true);
    expect(after('muscle-man', 'aU').isSolved()).toBe(false);
  });

  it('jumbles the TriCube: a stop of an edge part-way frees other parts', () => {
    const m = modelOf('eitans-tricube');
    const s = after('eitans-tricube', 'UF');
    const others = [...s.free()].filter((g) => g !== m.gripNamed('UF') && g !== m.gripNamed('DB'));
    expect(others.length).toBeGreaterThan(0);
    expect(m.radius).toBeLessThan(2);
  });

  it('keeps every ready pattern of the kit playable', () => {
    for (const key of Object.keys(KIT)) {
      const model = new Model(specOf('cubetwist-bandaged-kit', key));
      expect(State.solved(model).free().size, key).toBeGreaterThan(0);
      const turns = scramble(model, mulberry32(4));
      const s = State.solved(model);
      for (const t of turns) expect(s.apply(t)).toBe(true);
    }
  });
});
