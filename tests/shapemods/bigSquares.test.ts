import { describe, expect, it } from 'vitest';
import type { ShapeModId } from '../../src/shapemods/ids';
import { type Model, modelOf as storedModelOf } from '../../src/shapemods/model';
import { formatTurn, parseTurns } from '../../src/shapemods/notation';
import { colorAt } from '../../src/shapemods/parts';
import { mulberry32, openSteps, scramble, slicesOf } from '../../src/shapemods/scramble';
import { specOf } from '../../src/shapemods/specs';
import { State } from '../../src/shapemods/state';

const made = new Map<string, Model>();
const modelOf = (id: ShapeModId): Model => {
  if (!made.has(id)) made.set(id, storedModelOf(specOf(id)));
  return made.get(id)!;
};
const after = (model: Model, alg: string): State => {
  const state = State.solved(model);
  for (const t of parseTurns(model, alg)) expect(state.apply(t), `${formatTurn(model, t)} of ${alg}`).toBe(true);
  return state;
};
const free = (state: State) => state.model.spec.grips.filter((_, i) => state.canTurn(i)).map((g) => g.name).join(' ');
const count = (model: Model, name: string, state = State.solved(model)) => state.members(model.gripNamed(name))!.length;

describe('Square-8', () => {
  const model = modelOf('ge-square-8-3-layers');
  it('has two slices that cross, each with half of every layer', () => {
    expect(count(model, 'U')).toBe(36);
    for (const s of ['/', '\\']) expect(count(model, s)).toBe(18 + 18 + 2);
    // After either slice the other still finds its cuts, and both twice in turn are not the same as nothing.
    expect(free(after(model, '/'))).toBe('U D / \\');
    expect(after(model, '/ \\ / \\').isSolved()).toBe(false);
    expect(after(model, '/ /').isSolved()).toBe(true);
  });
  it('goes on to the next cut: a strip lies in the way after one step', () => {
    expect(openSteps(State.solved(model), model.gripNamed('U'), [model.gripNamed('/')])).toHaveLength(36);
    expect(after(model, '(15,30)').isSolved()).toBe(false);
    expect(after(model, '(15,30)').inShape()).toBe(true);
  });
});

describe('Square-5 with five layers', () => {
  const model = modelOf('ge-square-5-5-layers');
  it('turns four layers by themselves, and slices through all of them', () => {
    for (const g of ['U', 'u', 'd', 'D']) expect(count(model, g), g).toBe(24);
    expect(count(model, '/')).toBe(4 * 12 + 1);
    for (const turn of ['(1,0)', '(0,-1)', 'u', "d'"]) expect(free(after(model, turn)), turn).toBe('U D u d');
  });
  it('keeps every piece at its depth', () => {
    const state = State.solved(model);
    const outer = new Set([...state.members(model.gripNamed('U'))!, ...state.members(model.gripNamed('D'))!]);
    for (const t of scramble(model, mulberry32(5))) state.apply(t);
    for (const g of ['U', 'D']) expect(state.members(model.gripNamed(g))!.every((i) => outer.has(i))).toBe(true);
  });
});

describe('Square-5 Plus', () => {
  const model = modelOf('ge-square-5-plus');
  it('opens one slice and shuts another with every step', () => {
    expect(free(State.solved(model))).toBe('U D / \\');
    expect(free(after(model, '(1,-1)'))).toBe('U D | \\');
    expect(free(after(model, '(-1,1)'))).toBe('U D / |');
    for (const s of slicesOf(model)) expect(openSteps(State.solved(model), 0, [s])).toHaveLength(16);
  });
  it('is what the ghost becomes once its halves are in line', () => {
    const ghost = modelOf('ge-ghost-square-5-plus');
    expect(ghost.pieces).toHaveLength(model.pieces.length);
    const state = after(ghost, "s'");
    expect([count(ghost, 'U', state), count(ghost, 'D', state), count(ghost, '/', state)]).toEqual([16, 16, 19]);
    // The other way round nothing meets.
    expect(after(ghost, 's').canTurn(ghost.gripNamed('U'))).toBe(false);
  });
});

describe('Time Machine', () => {
  const model = modelOf('ji-sq1-time-machine');
  it('turns ring and disc together, and the disc by itself', () => {
    expect(count(model, 'U')).toBe(16);
    expect(count(model, 'u')).toBe(8);
    expect(free(after(model, "u'"))).toBe('U D u d');
    expect(free(after(model, 'u3'))).toBe('U D / u d');
  });
  it('is not solved until the band faces its own sides', () => {
    expect(after(model, 'u3').inShape()).toBe(true);
    expect(after(model, 'u3').isSolved()).toBe(false);
    expect(after(model, '(3,0)').isSolved()).toBe(false);
  });
});

describe('Dino Square-1', () => {
  const model = modelOf('aj-dino-square-1');
  it('stays a cube whatever is turned', () => {
    const state = State.solved(model);
    for (const t of scramble(model, mulberry32(2))) {
      expect(state.apply(t)).toBe(true);
      expect(state.inShape()).toBe(true);
      expect(state.free().size).toBe(3);
    }
  });
  it('has two colours on every side, half and half', () => {
    for (const f of model.spec.body) {
      const n = (f.s as { n: readonly number[] }).n;
      const seen = new Map<number, number>();
      for (let a = -0.95; a < 1; a += 0.1) for (let b = -0.93; b < 1; b += 0.1) {
        const at = [a, b];
        const c = colorAt(f, n.map((x) => (Math.abs(x) > 0.5 ? x : at.shift()!)) as [number, number, number]);
        seen.set(c, (seen.get(c) ?? 0) + 1);
      }
      expect(seen.size).toBe(2);
      for (const k of seen.values()) expect(k).toBeGreaterThan(170);
    }
  });
});

describe('Golden Egg', () => {
  const model = modelOf('ji-ghost-square-golden-egg');
  it('is a Square-1 once its halves are in line', () => {
    const state = after(model, "s'");
    expect([count(model, 'U', state), count(model, 'D', state), count(model, '/', state)]).toEqual([8, 8, 9]);
    expect(openSteps(state, model.gripNamed('U'))).toHaveLength(8);
    expect(state.inShape()).toBe(false);
  });
});

it.each(['ge-square-8-3-layers', 'ge-square-5-5-layers', 'ge-square-5-plus', 'ge-ghost-square-5-plus', 'ji-sq1-time-machine'] as const)('%s: scrambles use every part, and never slice twice in vain', (id) => {
  const model = modelOf(id);
  const used = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    const names = scramble(model, mulberry32(seed)).map((t) => model.spec.grips[t.grip].name);
    names.forEach((n, i) => {
      used.add(n);
      if (i && slicesOf(model).some((s) => model.spec.grips[s].name === n)) expect(names[i - 1]).not.toBe(n);
    });
  }
  expect(used.size).toBe(model.spec.grips.length);
});
