import { describe, expect, it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { GHOST_SPECS } from '../../src/remold/ghosts';
import { GHOSTS, type GhostId } from '../../src/remold/ghostIds';
import { Model } from '../../src/remold/model';
import { parseTurns } from '../../src/remold/notation';
import { cook } from '../../src/remold/recipes';
import { mulberry32, scramble, twinOf } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State } from '../../src/remold/state';
import { groupsOf, placesOf } from './ghostMixing';

const COPTERS: readonly GhostId[] = ['manish-curvy-copter-mirror', 'manish-curvy-copter-ghost'];

describe('ghosts and mirrors', () => {
  it('has a description for each', () => expect(Object.keys(GHOST_SPECS)).toEqual(GHOSTS.map((g) => g.id)));

  it.each(GHOSTS.map((g) => [g.id] as const))('%s: its first turns free every layer, and scrambles begin with them', (id) => {
    const model = new Model(specOf(id));
    const { grips, lead } = model.spec;
    const state = State.solved(model);
    const main = grips.flatMap((g, i) => (g.odd ? [] : [i]));
    expect(main.every((i) => state.canTurn(i))).toBe(lead.length === 0);
    const turns = lead.flatMap((n) => parseTurns(model, n));
    for (const t of turns) expect(state.apply(t)).toBe(true);
    expect(main.every((i) => state.canTurn(i))).toBe(true);
    expect(scramble(model, mulberry32(3)).slice(0, turns.length)).toEqual(turns);
  });

  it('puts the Rhomdo Ghost in a trapezo-rhombic dodecahedron: one half mirrors the other, and one line of the Skewb is a threefold line of it', () => {
    const { body, grips } = specOf('manish-rhomdo-ghost-skewb');
    const n = body.map((f) => (f.s.kind === 'plane' ? f.s.n : expect.fail('not a plane')));
    expect(n.length).toBe(12);
    for (const v of n) expect(n.some((w) => Math.hypot(w[0] - v[0], w[1] + v[1], w[2] - v[2]) < 1e-9)).toBe(true);
    const axis = grips.find((g) => g.name === 'UFR')!.axis;
    const near = n.map((v) => dot(v, axis)).sort((a, b) => b - a);
    expect(near[0] - near[2]).toBeLessThan(1e-3);
  });
});

describe.each(COPTERS.map((id) => [id] as const))('%s scrambles', (id) => {
  const model = new Model(specOf(id));
  const twin = twinOf(model);

  it('take petals out of the groups that half turns leave them in', () => {
    const group = groupsOf(twin);
    const petals = twin.pieces.flatMap((_, i) => (group.filter((x) => x === group[i]).length === 6 ? [i] : []));
    expect(petals.length).toBe(24);
    const travelled = new Set<number>();
    for (let seed = 1; seed <= 6; seed++) {
      const s = State.solved(twin);
      for (const t of cook(twin, { ...twin.spec.recipe!, walk: undefined }, mulberry32(seed))) s.apply(t);
      const at = placesOf(twin, s);
      const away = petals.filter((i) => group[at[i]] !== group[i]);
      expect(away.length).toBeGreaterThanOrEqual(8);
      away.forEach((i) => travelled.add(i));
      // The edges only flip; of the rest hardly anything stays.
      expect(at.filter((p, i) => p === i).length).toBeLessThanOrEqual(12 + 10);
    }
    expect(travelled.size).toBeGreaterThanOrEqual(22);
  });

  it('end jumbled, with every kind of piece moved', () => {
    const moved = new Set<number>();
    for (let seed = 1; seed <= 5; seed++) {
      const s = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      for (const t of turns) expect(s.apply(t)).toBe(true);
      expect(turns.filter((t) => t.angle !== undefined).length).toBeGreaterThan(20);
      const chunks = new Map<string, number>();
      model.pieces.forEach((_, i) => {
        const k = s.matrix(i).map((x) => Math.round(x * 50)).join();
        chunks.set(k, (chunks.get(k) ?? 0) + 1);
        if (s.orientation(i)) moved.add(i);
      });
      expect(Math.max(...chunks.values()) / model.pieces.length).toBeLessThan(0.4);
    }
    expect(moved.size).toBe(model.pieces.length);
  });
});
