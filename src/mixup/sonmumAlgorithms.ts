/**
 * Separating algorithms for the MF8 Son-Mum 4x4 V1, found by an offline search (random legal walks from the
 * solved state that start with a 45° middle-layer turn and end with every piece axis-aligned again).
 *
 * Each string is a sequence of legal turns `<slice><steps>` (steps in the slice's own step: 45° for the
 * middle layers M E S Mr Ml Eu Ed Sf Sb, 90° for the others).  Every one of them restores the cube shape, so
 * they can be chained, and each pulls apart a different part of the rigid groups of a solved cube: some
 * split 2x2 quarters of a face centre (the cells that only separate under a 45° layer turn), the rest
 * trade centre cells between faces.  Best single effect from solved: 10 of 24 quarters split, or 60 of 144
 * neighbouring cell pairs.  `tests/mixup/sonmum4.test.ts` replays every one of them.
 */
export const SON_MUM_4_ALGORITHMS: readonly string[] = [
  'Ed4 E-3 R2 S4 Dw1 L2 Uw2 E1',
  'M-1 E4 D2 Lw2 S4 M1',
  'Sb-3 Sf-1 L-1 R-1 F2 M-2 E1 L1 Uw-1',
  'E1 Uw-1 Ed4 L2 Dw1 M4 E-3',
  'E-1 R2 B2 L2 D-1 E-3 Dw2',
  'Eu4 Sf-2 Lw2 M3 E4 Rw1 Ml4 M-1',
  'E1 M4 E-1 Bw1 Ml2 R1 Dw2',
  'S-3 M4 Fw2 S-3 Dw1',
  'Sf1 Sb3 M4 S-3 U2 Rw2',
  'S1 E4 S3 L1 Sf4 Lw2',
  'Eu2 M3 L-1 U2 F2 M3 Rw1',
  'Mr2 E-3 R2 F2 D-1 E-3 Rw1 Uw2',
  'S3 U2 L2 Fw2 S-3',
  'M1 S4 M1 U-1 Uw-1',
  'M-1 S4 Lw2 M-3 E2',
  'E3 B2 Dw1 F2 E1',
  'M-3 B2 U2 M3 Dw-1',
  'S3 U2 M2 L-1 R-1 E-3 Dw-1',
  'E3 D1 U2 R2 Uw2 B2 E-3',
  'Mr-3 Ml3 M2 S4 M3',
  'Ed-2 S3 L2 Fw2 L2 S-3',
  'Ed2 M-1 B2 Rw-1 B2 M-1',
  'M3 Ml4 Lw-1 L-1 S-2 Rw2 S2 M1',
  'M-1 D2 Rw1 D2 M1',
  'E3 L2 Dw2 R2 E1',
  'M-1 D2 M1 Fw2 Dw2 Rw1',
  'Ed2 Dw2 Rw-1 Fw2 Uw1 D-1 M-3 U2 M1',
  'Sf-2 Uw-1 B-1 Lw2 S-1 D2 S3 Bw2',
  'Mr4 Sf2 S-3 L2 S3 Dw2',
  'Sf2 U2 Ml-2 Dw2 E1 F2 E1',
  'Ml2 B1 E3 R2 E-3 Eu2 Fw1',
  'Eu-2 Bw1 Mr-2 E-1 F2 E-3',
  'Ed4 Sf2 B1 E-1 R2 Uw-1 E-3',
  'M-1 Rw-1 D2 M-1 L1 Bw1 L2 Lw2',
  'Ed3 Uw-1 Ed1 Bw2 Ml-2',
  'Ml4 Bw2 Ed-3 D2 Ed-1',
  'Ml4 Ed-1 Dw-1 Ed1 Bw2 Rw2',
  'M3 Lw2 M1 Fw-1 Lw1 Fw-1 Ed4',
  'Ml2 Dw1 E-1 B2 E-1 L-1 Mr-2',
  'Mr4 F1 E-1 F2 E-3 U2 Uw-1 Lw2',
  'E-1 Ed4 E3 Fw-1 Mr-2 Uw-1',
  'Eu3 Uw-1 Eu3 Ml-2 Fw-1 S-2 Sf-2 Mr2',
  'E-3 Eu-2 E-1 Rw1 Fw2 E-2 U2 Sf2 Eu2',
  'Eu4 Rw2 M3 D2 M-3 Uw1',
  'E-2 B1 Lw1 E3 Ed-2 L2 E-1 Mr4',
  'M3 Mr-1 Ml-1 Sb2 Ed-2',
  'Mr4 Bw-1 Sf3 Bw1 Sf3 Eu4',
  'E-1 Eu-1 Ed-1 L-1 Rw-1 Ed-2 R-1 Uw-1',
  'Eu4 D1 Sb1 F2 Sb3 Rw-1 Ed4 Bw2',
  'Ml-3 R2 Ml-1 Rw2 Uw2 R2 Ml2 Sb4',
  'E-2 Lw-1 Sf2 Rw1 Fw2 S3 D2 S1',
  'E-1 F2 Ed-3 Eu-3 Rw-1 F2 B-1 Lw1',
];
