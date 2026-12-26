/** Sequences that end in the solved shape and move pieces about, found by tools/prisms/search.gen.ts and split.gen.ts. */

/** On two ends, six small and three large triangles. */
export const JUMBLE_PRISM_ALGORITHMS: readonly string[] = [
  // the three large ones
  'UF2- DR2- UR- DR+ UR+ UF2+ DR+ DL2- DR2- DL2+',
  // three small ones
  'UF2- DF- UF- DL2+ UF2- UL+ DL+ UL- DL- UF2+ DL2- DF2+ UF2-',
  // four small ones and a large one
  'UF2- UR- DR2+ UR- DR+ UF2+ DR- UR- DR2-',
  'UF2- DF- UF- DL2+ UF+ DF- UF2+ DF- DL2-',
  // with an end
  'UF2+ UL2- UF2- DF2- UF2+ UL- DL- UL- DL+ DF2+ UF2-',
];

export const RHOMDO_ALGORITHMS: readonly string[] = [
  // nine pieces each
  'DR BL2- DR BL2+',
  'BL2+ UR BL2- UR',
  'FL2+ BR2- UL FL2- UL BR2+',
  // these part the halves of the split pieces: between two trapezoids,
  'FL2+ UF UL UF UL UF FL2-',
  'UF- FR+ UF2- L2- UL L2+ UF2+ FR- UF+',
  // between a rhombus and a trapezoid,
  'FL- FR2- R FR FL+ FR- FL- FR2- R FR2+ FL+',
  'UF- UL+ UF2- FR+ UF FR- UF2+ UL- UF+',
  // and between two rhombi
  'UF- UL+ UF UL- BL- UL BL+ UL+ UF UL- UF+',
];
