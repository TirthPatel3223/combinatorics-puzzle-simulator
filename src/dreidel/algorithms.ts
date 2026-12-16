import { type Notated, parseTurns } from './notation';

/**
 * The algorithms the scramble is built from, found by tools/dreidel/search.gen.ts (short commutators
 * [A, B] on the engine itself) and pinned by tests/dreidel/algorithms.test.ts, which checks exactly
 * which pieces each one moves. Nothing here is copied from another puzzle or from a video.
 *
 *  - KEEP: leave the cube shape intact and move the pieces of the corner units, which plain 3x3
 *    turns cannot reach: a slice and a 120 degree corner turn swap three "edge triples" at once.
 *  - FLUSH: commutators with a 60 degree corner turn that nevertheless end flush (the cube shape is
 *    back) with many bonds broken: the unit is turned 60 degrees, a layer turn cuts through it,
 *    and the unit is turned back, so pieces of one unit end up apart. They break the pieces of a unit
 *    from each other, which 120 degree turns and 3x3 turns cannot. The counterpart of the Curvy
 *    Copter's jumble-turn-unjumble combo.
 *  - SHIFT: the same commutators with a 60 degree corner turn; they end out of shape, with the
 *    pieces of the turned unit sticking out.
 *
 * Each is played in a random one of its 48 orientations (src/dreidel/variants.ts).
 */

export interface Algorithm {
  readonly name: string;
  readonly text: string;
  readonly kind: 'keep' | 'shift' | 'flush';
  /** From solved: pieces moved, pieces left sticking out of the cube, and moved pieces by kind. */
  readonly moved: number;
  readonly askew: number;
  readonly kinds: Readonly<Record<string, number>>;
  /** Flush algorithms only: solved bonds (pairs of neighbours) they break. */
  readonly broken?: number;
}

const keep = (name: string, text: string, moved: number, kinds: Record<string, number>): Algorithm => ({
  name,
  text,
  kind: 'keep',
  moved,
  askew: 0,
  kinds,
});
const flush = (name: string, text: string, moved: number, broken: number, kinds: Record<string, number>): Algorithm => ({
  name,
  text,
  kind: 'flush',
  moved,
  askew: 0,
  kinds,
  broken,
});
const shift = (name: string, text: string, moved: number, askew: number, kinds: Record<string, number>): Algorithm => ({
  name,
  text,
  kind: 'shift',
  moved,
  askew,
  kinds,
});

export const ALGORITHMS: readonly Algorithm[] = [
  keep('Triple swap', "M ufr2 M' ufr2'", 9, { bit: 6, wing: 3 }),
  keep('Double-corner swap', "ufr2 ubl2 U2 ubl2' ufr2' U2", 12, { bit: 8, wing: 4 }),
  keep('Centre-turning swap', "M ufr2 E2 ufr2' M' E2", 13, { centre: 4, bit: 6, wing: 3 }),
  keep('Quarter-turn swap', "R U ufr2 U' R' ufr2'", 15, { bit: 10, wing: 5 }),
  keep('Centre 3-cycle', "M ufr2 E ufr2' M' E'", 15, { centre: 6, bit: 6, wing: 3 }),
  keep('Corner trio', "ufr2 ufl2 M ufl2' ufr2' M'", 18, { bit: 12, wing: 6 }),
  keep('Cap swap', "R E dbr2 E' R' dbr2'", 20, { bit: 14, wing: 4, cap: 2 }),
  keep('Face triple swap', "R ufr2 R' ufr2'", 23, { bit: 16, wing: 5, cap: 2 }),
  keep('Kite and centre swap', "M ufr2 D2 ufr2' M' D2", 23, { kite: 3, centre: 2, bit: 12, wing: 6 }),
  keep('Wide quarter swap', "R U ubr2 U' R' ubr2'", 26, { bit: 18, wing: 6, cap: 2 }),
  keep('Kite 3-cycle', "R2 ufr2 E ufr2' R2 E'", 26, { kite: 3, centre: 2, bit: 14, wing: 7 }),
  keep('Four-way kite swap', "M2 ufr2 D2 ufr2' M2 D2", 30, { kite: 4, centre: 2, bit: 16, wing: 8 }),
  flush('Unit unpick', "ufr ubl U2 ubl' ufr' U2", 8, 28, { bit: 6, wing: 2 }),
  flush('Triangle split', "M ufr ufr2 ufr' M' ufr2'", 9, 27, { bit: 6, wing: 3 }),
  flush('Equator unpick', "ufr ubl' E2 ubl ufr' E2", 10, 32, { bit: 8, wing: 2 }),
  flush('Face unpick', "R ufr ufr2 ufr' R' ufr2'", 23, 52, { bit: 16, wing: 5, cap: 2 }),
  flush('Kite unpick', "M ufr D2 ufr' M' D2", 23, 58, { kite: 3, centre: 2, bit: 12, wing: 6 }),
  flush('Slice scatter', "M2 ufr D2 ufr' M2 D2", 30, 74, { kite: 4, centre: 2, bit: 16, wing: 8 }),
  flush('Cap scatter', "R ufr D ufr' R' D'", 37, 86, { kite: 3, bit: 24, wing: 6, cap: 4 }),
  flush('Slice mixer', "M ufr D ufr' M' D'", 37, 93, { kite: 5, centre: 2, bit: 20, wing: 10 }),
  flush('Face mixer', "R ufr D2 ufr' R' D2", 41, 94, { kite: 3, bit: 27, wing: 6, cap: 5 }),
  flush('Slice scrambler', "M2 ufr D ufr' M2 D'", 44, 110, { kite: 6, centre: 2, bit: 24, wing: 12 }),
  flush('Face scrambler', "R2 ufr D2 ufr' R2 D2", 45, 102, { kite: 3, bit: 30, wing: 6, cap: 6 }),
  shift('Slice shift', "M ufr M' ufr'", 8, 6, { bit: 6, wing: 2 }),
  shift('Corner-pair shift', "ufr M dfr M' ufr' dfr'", 8, 6, { bit: 7, wing: 1 }),
  shift('Equator shift', "ufr2 ubl E2 ubl' ufr2' E2", 11, 6, { bit: 8, wing: 3 }),
  shift('Centre shift', "M ufr E2 ufr' M' E2", 12, 6, { centre: 4, bit: 6, wing: 2 }),
  shift('Double twist', "ufr ufl E ufl' ufr' E'", 12, 6, { bit: 9, wing: 3 }),
  shift('Centre 3-cycle shift', "M ufr E ufr' M' E'", 14, 6, { centre: 6, bit: 6, wing: 2 }),
  shift('Quarter shift', "R U ufr U' R' ufr'", 15, 12, { bit: 11, wing: 4 }),
  shift('Corner trio shift', "ufr ufl M ufl' ufr' M'", 16, 12, { bit: 12, wing: 4 }),
  shift('Cap shift', "R E dbr E' R' dbr'", 18, 14, { bit: 12, wing: 4, cap: 2 }),
  shift('Face shift', "R ufr R' ufr'", 22, 20, { bit: 15, wing: 5, cap: 2 }),
  shift('Wide shift', "R U ubr U' R' ubr'", 26, 26, { bit: 18, wing: 6, cap: 2 }),
  shift('Kite shift', "R ufr E ufr' R' E'", 36, 6, { kite: 5, centre: 2, bit: 20, wing: 9 }),
  shift('Four-cap shift', "ufr R B R' ufr' B'", 37, 14, { kite: 3, bit: 22, wing: 8, cap: 4 }),
];

function notate(text: string): Notated[] {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(`bad built-in algorithm "${text}": ${p.error}`);
  return p.turns;
}

export const KEEP_ALGORITHMS: readonly { readonly alg: Algorithm; readonly turns: readonly Notated[] }[] = ALGORITHMS.filter(
  (a) => a.kind === 'keep',
).map((alg) => ({ alg, turns: notate(alg.text) }));

export const FLUSH_ALGORITHMS: readonly { readonly alg: Algorithm; readonly turns: readonly Notated[] }[] = ALGORITHMS.filter(
  (a) => a.kind === 'flush',
).map((alg) => ({ alg, turns: notate(alg.text) }));

export const SHIFT_ALGORITHMS: readonly { readonly alg: Algorithm; readonly turns: readonly Notated[] }[] = ALGORITHMS.filter(
  (a) => a.kind === 'shift',
).map((alg) => ({ alg, turns: notate(alg.text) }));
