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
/** The 12-Axis Puzzle Ball. */
export const BALL_ALGORITHMS: readonly string[] = ['UF- BR DB BR UF2-', 'UF2- BL DB BL UF-', 'UF- DB UF+'];

/** The Helicopter Cubes: half turns alone leave the triangles in their own quarters. */
export const HELICOPTER_ALGORITHMS: readonly string[] = ['UF- BR DB DL UF2-', 'UF+ BR BL UF2+'];
/** The Curvy Copter III. */
export const COPTER_ALGORITHMS: readonly string[] = ['UF- BR DB DL UF2-', 'UF+ BL DR UF2+', 'UF- BR UF2-'];
/** The 3x3x3 Curvy Copter, whose faces turn as well. */
export const FACED_ALGORITHMS: readonly string[] = ["UF- F' U UF+", 'UF- BR F U UF+'];
/** The Cubo-Copter, whose wings are split; the last ones take their halves apart. */
export const CUBO_ALGORITHMS: readonly string[] = ['UF- UR BR DB DL UF FL UF+', 'UF+ BR BL UF2+', 'UF- UR+ FL+ UF FL- UR- UF2-', 'UF- UR+ FL+ UF FL- UR- UF+'];
/** The Hexacopter, on which even a half turn changes the shape. */
export const HEXACOPTER_ALGORITHMS: readonly string[] = [
  'UF2- UL- UB2+ UL2- UF2+ UL- UB2-', 'UF2- FR- DF2+ FR2- UF2+ FR- DF2-', 'FR BR- UR+ FR2- UR2+ BR2- UR+ FR- BR',
  'UR DR UR2- BR- DR2+ BR2- UR2+ BR- DR+ UR', 'FR2- UL2- UB- UR UB2- UL- UB- UR FR2+ UL', 'FR2- UL2- DF- FL DF2- FR- DF- FL FR UL2+',
];
/** The Clover Octahedron, which has no plain turns: these move its big middles and its edge pieces. */
export const DISC_ALGORITHMS: readonly string[] = ['uF- uL2- uF2- uL2+ fU2- uF2- fU2+', 'uF- uL- uB+ uL3- uF+ uL- uB-', 'uF- uL2- lU2+ uL- lU2- uL2- uF+'];
/** The Morphos: an edge or two turned aside, a half turned past them, and back. The first of the last three take split pieces apart. */
export const DEIDAMIA_ALGORITHMS: readonly string[] = ['UF+ UFR UBR UB2+'];
export const HELENA_ALGORITHMS: readonly string[] = ['UF- DFR DL- DFR DL+ UF+', 'UF+ UFR UBR UB4+'];
export const MARINITA_ALGORITHMS: readonly string[] = ["UF- UBR' BL- UBR' BL+ UF+", "UF+ DBR' DBL UF4+"];
export const OCTAVIA_ALGORITHMS: readonly string[] = ['UF4- DB4- R2 DB4+ UF4+', 'UF- DB- R2 DB4- UF4-'];

/** Oskar's Sloppy Cube: no single turn lines up. In shape its middles and the three edges at the wide angles stay together; only the jumbling at the end parts them. */
export const SLOPPY_ALGORITHMS: readonly string[] = ['U2- L2- D2+ L- U2+ L2- D2-', 'U2- L2+ U2+ L- F2- L3+ F2+ L+', 'U- B2- U3- B2+ U2+ R2+ U2+ L- R2- L+', 'U2- L2+ U2+ R- U2+ L2- U2- L- R+ L+'];

/** The Crazy Choppers. Plain turns leave the parts where two edges overlap outside the faces in four sets of six; the first of these joins them. */
export const CHOPPER_ALGORITHMS: readonly string[] = ['UF+ BL2- UL BL- D UF2+', 'UF+ UB DF R UF2+'];
/** The F1. All three join those sets as well, and part the slices of an overlap: the first along one extra cut, the second along the other, the third along both. */
export const CHOPPER_F1_ALGORITHMS: readonly string[] = [
  'UF- UR+ FL+ UF FL- UR- UF+', 'DR- UL- UR+ DL+ UF DF F2 DF UF DL- UR- UL+ DR+', 'BR2- BL2- DR2+ UL2+ UF DF F2 DF UF UL2- DR2- BL2+ BR2+',
];
