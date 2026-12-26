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
  'UF- DR BL3- DR BL3+ UF+',
  'FL- BL3+ UR BL3- UR FL+',
  'FL3+ BR3- UL FL3- UL BR3+',
  // these part the halves of the split pieces: between two trapezoids,
  'FL3+ UF UL UF UL UF FL3-',
  'UF2- FR2+ UF3- L3- UL L3+ UF3+ FR2- UF2+',
  // between a rhombus and a trapezoid,
  'FL2- FR3- R FR FL2+ FR2- FL2- FR3- R FR3+ FL2+',
  'UF2- UL2+ UF3- FR2+ UF FR2- UF3+ UL2- UF2+',
  // and between two rhombi
  'UF2- UL2+ UF UL2- BL2- UL BL2+ UL2+ UF UL2- UF2+',
];
