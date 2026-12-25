import { mulberry32 } from '../puzzle/moves';
import { type Vec3, dot, mat3Vec } from '../puzzle/vec';
import { measure } from './mixing';
import { notate, resolveTurn } from './notation';
import type { TetraModel } from './pieces';
import { TetraState, type TetraTurn } from './state';

/**
 * Trefoil: turning corners and halves never parts a corner piece from the triangles beside it, because the
 * same cuts always meet round it. These do (found with tools/tetra/breaks.gen.ts): turns of the halves put a
 * corner piece half way out of a cap that can still turn, the cap turns, and the halves go back. The outline
 * comes back whole. Each part of a corner goes: `UL UR UL'`, then `R`, then `UL UR' UL'`.
 */
export const BREAKS: ReadonlyArray<readonly [setup: readonly string[], cap: string]> = [
  [['UL', 'UR', "UL'"], 'R'],
  [['UL2', 'UR2'], 'U'],
  [['UL2', 'UR2', 'UL2'], 'U'],
  [['UL', 'UR', 'UL2', 'UR'], 'R'],
];

export interface ScrambleOptions {
  /** Random turns by whole steps. */
  readonly turns: number;
  /** Trefoil: how many times to part corners from the triangles beside them. */
  readonly breaks: number;
  /** Trefoil: length of the walk at the end that breaks the shape up. */
  readonly jumble: number;
}

export function defaultScramble(model: TetraModel): ScrambleOptions {
  const { id } = model.spec;
  if (id === 'lee-pyraminx-2') return { turns: 24, breaks: 0, jumble: 0 };
  if (id.startsWith('limcube')) return { turns: 12, breaks: 4, jumble: 60 };
  if (id.startsWith('diansheng')) return { turns: 0, breaks: 0, jumble: 70 };
  if (id === 'qiyi-duomo-cube' || id === 'heshu-gear-pyraminx') return { turns: 30, breaks: 0, jumble: 0 };
  return { turns: 60, breaks: 0, jumble: 0 };
}

export interface TetraScramble {
  readonly turns: TetraTurn[];
  readonly state: TetraState;
}

/** A break moved to another place by a rotation of the tetrahedron, or its mirror image. */
function placed(model: TetraModel, [setup, cap]: (typeof BREAKS)[number], rotation: number, mirror: boolean, reverse: boolean): string[] {
  const m = model.group[rotation];
  const move = (word: string, back = false): string => {
    const [, id, two, prime] = /^([A-Z]+)(2?)('?)$/.exec(word)!;
    const n = model.gripById.get(id)!.normal;
    const to = mat3Vec(m, mirror ? ([-n[0], n[1], n[2]] as Vec3) : n);
    const name = model.grips.find((g) => dot(g.normal, to) > 1 - 1e-6)!.id;
    return name + two + ((prime !== '') !== (mirror !== back) ? "'" : '');
  };
  return [...setup.map((w) => move(w)), move(cap, reverse), ...setup.slice().reverse().map((w) => move(w, true))];
}

const WALKS = 12;

/** A scramble is a sequence of legal turns from solved, every one of them listed and played. */
export function generateScramble(model: TetraModel, seed: number, options = defaultScramble(model)): TetraScramble {
  const rng = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const turns: TetraTurn[] = [];
  const state = TetraState.solved(model);
  let last = -1;
  const play = (t: TetraTurn) => {
    state.apply(t);
    turns.push(t);
    last = t.grip;
  };
  const parallel = (a: number, b: number) => a >= 0 && Math.abs(dot(model.grips[a].normal, model.grips[b].normal)) > 1 - 1e-6;
  /** Random turns; `keep` picks out the ones allowed. */
  const whole = (n: number, keep: (t: TetraTurn) => boolean = () => true) => {
    for (let i = 0; i < n; i++) {
      const options = state.freeGrips().filter((g) => !parallel(last, g)).flatMap((g) => Array.from({ length: model.grips[g].order - 1 }, (_, k) => state.stepTurn(g, k + 1)).filter(keep));
      if (!options.length) return;
      play(pick(options));
    }
  };

  // Lee Pyraminx II: line the cuts up first, or only one axis turns.
  if (model.grips[0].twist !== undefined) play(state.stops(0, pick([1, -1] as const))[0].turn);
  if (!options.breaks) whole(options.turns);
  else {
    // Trefoil: turns that keep the outline, with a break after every few of them.
    const inShape = (t: TetraTurn) => {
      const next = state.clone();
      next.apply(t);
      return next.isShape();
    };
    const attempt = () => {
      const words = placed(model, pick(BREAKS), Math.floor(rng() * model.group.length), rng() < 0.5, rng() < 0.5);
      const trial = state.clone();
      const done: TetraTurn[] = [];
      for (const w of words) {
        const r = resolveTurn(trial, notate(model, w)!);
        if (!r.ok) return;
        trial.apply(r.turn);
        done.push(r.turn);
      }
      done.forEach(play);
    };
    const each = Math.ceil(options.turns / options.breaks);
    for (let b = 0; b < options.breaks; b++) {
      whole(each, inShape);
      attempt();
    }
  }
  if (options.jumble) {
    // A walk of random turns that breaks the shape up. Some pairs only part at a cap opposite a corner, so such a
    // cap is taken more often than not when it is free. The best mixed of a few walks is the one that is played.
    const caps = new Set(model.grips.filter((g) => g.id.endsWith('o')).map((g) => g.index));
    let best: { turns: TetraTurn[]; rank: number } | null = null;
    for (let w = 0; w < WALKS; w++) {
      const at = state.clone();
      const done: TetraTurn[] = [];
      let before = last;
      for (let i = 0; i < options.jumble; i++) {
        const grips = at.freeGrips().filter((g) => !parallel(before, g));
        const open = grips.filter((g) => caps.has(g));
        const g = pick(open.length && rng() < 0.7 ? open : grips);
        const { order } = model.grips[g];
        // A hidden layer of the Carnation left half way would lock its corners.
        const t = at.stepTurn(g, model.spec.round && caps.has(g) ? pick([2, order - 2]) : 1 + Math.floor(rng() * (order - 1)));
        at.apply(t);
        done.push(t);
        before = g;
      }
      const m = measure(at);
      const rank = m.worstPair.share + m.together + m.chunk;
      if (!best || rank < best.rank) best = { turns: done, rank };
    }
    best!.turns.forEach(play);
  }
  return { turns, state };
}
