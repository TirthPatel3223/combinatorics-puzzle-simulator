import { mulberry32 } from '../puzzle/moves';
import { dot } from '../puzzle/vec';
import { neighbours } from './mixing';
import type { DodecaModel } from './model';
import type { Scramble } from './scramble';
import { DodecaState, type Turn, invertTurn, stepLabel } from './state';

/** Turns of a scramble, and how strongly it prefers turns that open up many faces, and faces seldom turned so far (tools/dodeca/c1mix.gen.ts). */
export const HEX_TURNS = 300;
const POWER = 3;
/** How strongly it prefers turns that part neighbours in a hexagon, and turns after which a free pentagon could part some. */
const PULL = 1;
const LOOK = 1;

/** A turn by `k` of the places a part comes to rest in, the short way round, with its name. */
export function placeTurn(model: DodecaModel, grip: number, k: number): Turn {
  const g = model.grips[grip];
  const of = g.stops ?? g.order;
  const n = 2 * k > of ? k - of : k;
  const per = of / g.order;
  const label = n % per ? `${g.id}${n > 0 ? '+' : '-'}${Math.abs(n) > 1 ? Math.abs(n) : ''}` : stepLabel(g, n / per);
  return { grip, angle: (n * 2 * Math.PI) / of, label };
}

/**
 * Scramble of a ball with hexagons among its pentagons (Megaminx Ball C1). Most of its faces are blocked most of the time, and
 * plain random turns soon go to and fro between the two that are left. So every turn is drawn from all that are legal, weighted
 * by the faces that are free after it, a face counting less the more often it has turned, and by the neighbours in the hexagons
 * it parts: those come apart only when a row of three leaves through the one pentagon in line, so a turn that brings such a row in line
 * counts too. A turn that leaves only the way back is never taken.
 */
export function hexScramble(model: DodecaModel, seed: number, count = HEX_TURNS, power = POWER, fair = true, pull = PULL, look = LOOK): Scramble {
  const rng = mulberry32(seed);
  const { grips } = model;
  const state = DodecaState.solved(model);
  const turns: Turn[] = [];
  /** Axes turned since the last turn that got in their way: turning one of those again would be one turn. */
  const after = (spent: ReadonlySet<number>, grip: number) => new Set([...spent].filter((x) => dot(grips[x].n, grips[grip].n) < -1 + 1e-9).concat(grip));
  const spent: Array<ReadonlySet<number>> = [new Set()];
  const used = grips.map(() => 0);
  const hexagon = grips.flatMap((g) => (g.stops ? [model.caps.findIndex((c) => c.id === g.id)] : []));
  const inside = (i: number) => model.kinds[model.pieces[i].kind].inside;
  const pairs = neighbours(model).filter(({ a, b }) => hexagon.some((h) => inside(a).includes(h) && inside(b).includes(h)));
  const kept = (s: DodecaState) => pairs.filter(({ a, b }) => s.orients[a] === s.orients[b]);
  /** The most of those neighbours that one turn of a free face would part. */
  const chance = (s: DodecaState, free: readonly number[], left: typeof pairs) =>
    Math.max(0, ...free.map((g) => left.reduce((n, { a, b }) => n + (s.side(a, g) === s.side(b, g) ? 0 : 1), 0)));
  while (turns.length < count) {
    const now = spent[spent.length - 1];
    const all: Array<readonly [Turn, number]> = [];
    let sum = 0;
    const before = kept(state).length;
    for (const grip of state.freeGrips()) {
      if (now.has(grip)) continue;
      const of = grips[grip].stops ?? grips[grip].order;
      const then = after(now, grip);
      for (let k = 1; k < of; k++) {
        const t = placeTurn(model, grip, k);
        const next = state.clone();
        next.apply(t);
        const free = next.freeGrips();
        if (free.every((g) => then.has(g))) continue;
        const room = free.reduce((a, g) => a + (fair ? (turns.length / grips.length + 1) / (used[g] + 1) : 1), 0);
        const left = kept(next);
        const weight = (room ** power * Math.exp(pull * (before - left.length) + look * chance(next, free.filter((g) => !then.has(g)), left))) / Math.sqrt(of);
        sum += weight;
        all.push([t, weight]);
      }
    }
    if (!all.length) {
      // Nothing leads on from here: one turn back, and another way.
      const back = turns.pop()!;
      used[back.grip]--;
      state.apply(invertTurn(back));
      spent.pop();
      continue;
    }
    let at = rng() * sum;
    const [turn] = all.find(([, w]) => (at -= w) < 0) ?? all[all.length - 1];
    state.apply(turn);
    turns.push(turn);
    used[turn.grip]++;
    spent.push(after(now, turn.grip));
  }
  return { turns, mixed: turns.length };
}
