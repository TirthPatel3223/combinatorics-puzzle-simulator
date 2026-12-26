/**
 * Sequences that keep the shape of a jumbling puzzle and carry its pieces where plain turns cannot. At all the solid's places
 * those of one puzzle together bring every kind of piece, but for the fixed middles, to every place of its kind. Found by
 * tools/assorted/search.gen.ts, picked by choose.gen.ts.
 */

/** The 12-Axis Hexadecagon, whose hexagons do not turn; they work on the 16-Axis as well. */
export const PENTAGON_ALGORITHMS: readonly string[] = ['RUF- FUR2- RUF2- FUR2+ RDB2- RUF2- RDB2+', 'RUF+ UBL2- UFR- UBL2+ UFR- RUF2+ UFR2- RUF2+'];
/** Those of the 16-Axis that turn its hexagons: they reach the pieces beside those, and move many at once. */
export const HEXAGON_ALGORITHMS: readonly string[] = ["DBL3 BDR2+ DBR2- DBL2' DBR2+ BDR2- UFL2' DBL", "DBL3 DFR2' UBR2 UFR- UFR+ UFL2 DBL"];
/** The 30-Axis puzzles: two with an octagon between pentagons, two of pentagons only for the pieces between those. */
export const OCTAGON_ALGORITHMS: readonly string[] = [
  "U' UFR2- F2' UFR2+ U3", "U' UFL2+ F2' UFL2- U3", "UFR- B2' D2 UFR+",
  'UFR- URF2- UFR2- URF2+ UFL2- UFR2- UFL2+', 'UFR2+ URF+ URB2+ URF+ UFR2+ URF2+ URB2- UFR+',
];
/** The same on the 30-Axis Wheels of Wisdom, whose pentagons have more stops. */
export const WHEEL_ALGORITHMS: readonly string[] = [
  "U' UFR2- F2' UFR2+ U3", "U' UFL2+ F2' UFL2- U3", "UFR- B2' D2 UFR+",
  'UFR- URF2- UFR2- UFL2- URF2+ UFR2- UFL2+', 'UFR2+ UFL2- UFR2- ULF2+ UFL2- ULF2- UFL-',
];
/** The 12-Axis Puzzle Ball. */
export const BALL_ALGORITHMS: readonly string[] = ['UF- BR DB BR UF2-', 'UF2- BL DB BL UF-', 'UF- DB UF+'];
