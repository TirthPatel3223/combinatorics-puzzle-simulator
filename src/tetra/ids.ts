/** Names of the tetrahedra, apart so that the start page does not load their models. */
export const PYRA_IDS = [
  'moyu-pyraminx-duo', 'moyu-corner-twist-pyraminx', 'moyu-bead-pyraminx', 'moyu-boomerang-pyraminx', 'moyu-windmill-pyraminx', 'moyu-triangle-pyraminx', 'moyu-maple-leaf-pyraminx',
  'yj-petal-pyraminx', 'calvins-crazy-pyraminx', 'calvins-time-wheel-pyraminx', 'qiyi-coin-pyraminx', 'qiyi-clover-pyraminx',
  'mefferts-professor-pyraminx', 'yuxin-5x5-pyraminx', 'shengshou-6x6-pyraminx', 'timur-royal-pyraminx', 'qj-jing-pyraminx',
  'mefferts-flat-jing-pyraminx', 'shengshou-void-pyraminx', 'qiyi-tori-pyraminx', 'kanyon-fot-face-obstructed-tetrahedron',
  'mefferts-tetraminx-mod', 'qiyi-dna-pyraminx', 'qiyi-dimension-pyraminx', 'qiyi-volcano-pyraminx',
  'zepuzzles-tricky-pyraminx', 'lefun-gemini-pyraminx', 'lee-3-axis-mutabilis-pyraminx', 'lanlan-star-pyraminx', 'mf8-oskar-more-madness-pyraminx',
] as const;
export type PyraId = (typeof PYRA_IDS)[number];

export const TETRA_IDS = [
  'lee-pyraminx-2', 'limcube-trefoil-1', 'limcube-trefoil-2', 'limcube-trefoil-3', 'mefferts-vulcano', 'qiyi-duomo-cube', 'diansheng-carnation-tetrahedron', 'shengshou-q-platypus-3', 'heshu-gear-pyraminx',
  ...PYRA_IDS,
] as const;
export type TetraId = (typeof TETRA_IDS)[number];
