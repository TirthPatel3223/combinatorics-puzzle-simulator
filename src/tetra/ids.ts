/** Names of the flat-cut tetrahedra, apart so that the start page does not load their models. */
export const TETRA_IDS = [
  'lee-pyraminx-2', 'limcube-trefoil-1', 'limcube-trefoil-2', 'limcube-trefoil-3', 'mefferts-vulcano', 'z-magic-volcano', 'qiyi-duomo-cube',
] as const;
export type TetraId = (typeof TETRA_IDS)[number];
