/**
 * Scrambles from a recipe (algorithms.ts): algorithms first, then the jumble.
 *
 * A layer with a circle turns only while the circle is whole, and a cap only while it is complete. Most turns of the sides end that, so
 * random turns soon move nothing but sides, and the kinds of piece that need an open puzzle stay together. The algorithms start and end
 * open, so they mix every kind. Between them single layers turn that leave the puzzle open too.
 *
 * Only then is the puzzle broken out of its shape. A walk chooses among the possible turns those that leave the fewest boxes in the
 * solved outline and the fewest side by side, and keeps some layers free so that it does not lock itself up. Everything is a turn of
 * the real puzzle, listed and played from the solved position.
 */
import { jumbleWalk } from '../puzzle/jumble';
import type { ScrambleRecipe } from './algorithms';
import { FACE_AXIS, rotateBox, rotateFace } from './geometry';
import { type CuboidModel, boxKey } from './model';
import type { CuboidMoveCatalog, SliceSpec } from './moves';
import { formatSequence, invertMove, parseAlgorithm } from './notation';
import type { CuboidScrambleResult } from './scramble';
import { circlesTogether, intactOutline } from './shape';
import { type CuboidMove, CuboidState, type TurnAmount } from './state';

const ANY_AMOUNT: readonly TurnAmount[] = [1, -1, 2];

/** The last stage: the best of a few walks, between 14 and 26 turns. */
export const LAST_STAGE = { moves: 26, minMoves: 14, walks: 4, choices: 6, heat: 0.03, patience: 8 } as const;
/** Plain turns at the end of the puzzles that never jam. */
const PLAIN_TURNS = 12;

/** The ways to hold the puzzle that show the same outline and the same circles. */
export function symmetries(model: CuboidModel): number[] {
  const faces = model.spec.circles?.faces ?? {};
  const out: number[] = [];
  for (let g = 0; g < 24; g++) {
    if (!model.pieces.every((p) => model.homeBoxKeys.has(boxKey(rotateBox(g, p.homeBox))))) continue;
    if (!Object.entries(faces).every(([f, type]) => faces[rotateFace(g, f as keyof typeof faces)] === type)) continue;
    out.push(g);
  }
  return out;
}

/** The same moves done from another side. Null where that side has no such layer. */
export function turnedTo(moves: readonly CuboidMove[], g: number, catalog: CuboidMoveCatalog): CuboidMove[] | null {
  const out: CuboidMove[] = [];
  for (const m of moves) {
    const s = catalog.byToken.get(m.token)!;
    const face = rotateFace(g, s.face);
    const { axis } = FACE_AXIS[face];
    const like = catalog.byAxis[axis].find((x) => x.face === face && x.depth === s.depth && x.slot === undefined === (s.slot === undefined) && !x.beyond === !s.beyond && Math.abs(x.cut) === Math.abs(s.cut));
    if (!like) return null;
    out.push({ token: like.token, amount: m.amount });
  }
  return out;
}

export function recipeScramble(model: CuboidModel, recipe: ScrambleRecipe, rng: () => number, rounds = recipe.rounds): CuboidScrambleResult {
  const st = CuboidState.solved(model);
  const { catalog } = st;
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
  const amountsOf = (s: SliceSpec) => (s.quarterAllowed ? ANY_AMOUNT : ([2] as const));
  const canTurn = (state: CuboidState, s: SliceSpec) => state.checkMove(s.token, s.quarterAllowed ? 1 : 2).ok;
  const turnAtStart = catalog.primary.filter((s) => canTurn(st, s));
  const isOpen = (state: CuboidState) => turnAtStart.every((s) => canTurn(state, s)) && (recipe.anyShape || state.isCuboidShape());

  const moves: CuboidMove[] = [];
  const groups: string[] = [];
  const lastToken = () => moves[moves.length - 1]?.token;
  /** Plays all of it or nothing, and only if the puzzle is open and in shape again afterwards. */
  const play = (seq: readonly CuboidMove[], wrap: boolean): boolean => {
    const trial = st.clone();
    for (const m of seq) {
      if (!trial.checkMove(m.token, m.amount).ok) return false;
      trial.apply(m, false);
    }
    if (!isOpen(trial)) return false;
    for (const m of seq) st.apply(m, false);
    moves.push(...seq);
    groups.push(wrap ? `(${formatSequence(seq)})` : formatSequence(seq));
    return true;
  };

  // ------------------------------------------------------------------------------------ algorithms
  const read = (text: string): CuboidMove[] => {
    const p = parseAlgorithm(text, catalog);
    if (!p.ok) throw new Error(`${model.spec.id}: ${text}: ${p.error}`);
    return p.moves;
  };
  const holds = symmetries(model);
  /** A shuffled pack, dealt to the end before it is shuffled again, so that every algorithm gets its turn. */
  const pack = (texts: readonly string[]) => {
    const all = texts.map(read);
    let left: CuboidMove[][] = [];
    return () => {
      if (left.length === 0) left = all.map((a) => [a, rng()] as const).sort((a, b) => a[1] - b[1]).map(([a]) => a);
      return left.pop()!;
    };
  };
  const fine = pack(recipe.fine);
  const wide = pack(recipe.wide);
  for (let n = 0; n < rounds; n++) {
    const deal = n % 2 ? fine : wide;
    for (let tries = 0; tries < 40; tries++) {
      const alg = turnedTo(deal(), pick(holds), catalog);
      if (!alg) continue;
      const seq = rng() < 0.5 ? alg : alg.slice().reverse().map(invertMove);
      if (seq[0].token === lastToken()) continue;
      // A turn before it, so that the next pieces come under the algorithm. Two where a turn on another axis is possible.
      for (let k = 0; k < 2; k++) {
        const axis = moves.length ? catalog.byToken.get(lastToken())!.axis : null;
        const free = catalog.primary.filter((s) => s.token !== lastToken() && s.token !== seq[0].token && (k === 0 || s.axis !== axis));
        for (let t = 0; t < 6 && free.length; t++) {
          const s = pick(free);
          if (play([{ token: s.token, amount: pick(amountsOf(s)) }], false)) break;
        }
      }
      if (seq[0].token !== lastToken() && play(seq, true)) break;
    }
  }

  // ------------------------------------------------------------------------------------ the last stage
  const lastStage = moves.length;
  const tail: CuboidMove[] = [];
  if (recipe.finish === 'turns') {
    for (let k = 0; k < PLAIN_TURNS; k++) {
      const free = catalog.primary.filter((s) => s.token !== (tail[tail.length - 1]?.token ?? lastToken()) && canTurn(st, s));
      if (free.length === 0) break;
      const s = pick(free);
      const m: CuboidMove = { token: s.token, amount: pick(amountsOf(s)) };
      st.apply(m);
      tail.push(m);
    }
  } else {
    const walk = jumbleWalk<CuboidState, CuboidMove, string>(
      st,
      {
        clone: (s) => s.clone(),
        apply: (s, m) => void s.apply(m, false),
        free: (s) => catalog.primary.filter((x) => canTurn(s, x)).map((x) => x.token),
        moves: (_, token) => amountsOf(catalog.byToken.get(token)!).map((amount) => ({ token, amount })),
        labels: () => [],
        score: recipe.finish === 'outline' ? intactOutline : circlesTogether,
      },
      rng,
      { ...LAST_STAGE, minFree: recipe.minFree ?? 4 },
      lastToken(),
    );
    tail.push(...walk.moves);
  }
  if (tail.length) groups.push(formatSequence(tail));
  moves.push(...tail);

  return {
    moves,
    text: groups.join(' '),
    tag: recipe.finish === 'outline' ? 'algorithms, then jumbled' : recipe.finish === 'circles' ? 'algorithms, then jammed' : 'algorithms',
    lastStage,
  };
}
