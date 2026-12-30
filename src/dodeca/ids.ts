/** Names of the puzzles of this engine, apart so that the start page does not load their models. */
export const DODECA_IDS = [
  'pyraminx-crystal', 'mf8-starminx-1', 'mf8-starminx-2', 'mf8-curvy-starminx', 'evgeniy-curvy-megaminx', 'meilong-rediminx',
  'mf8-bauhinia-rex-dodecahedron', 'mf8-bauhinia-ball', 'verypuzzle-megaminx-ball-c1', 'mf8-helicopter-dodecahedron', 'mf8-helicopter-ball', 'yuxin-petal-dodecahedron',
  'verypuzzle-clover-dodecahedron', 'andromeda-dodecahedron', 'andromeda-dodecahedron-plus', 'lanlan-12-axis-dodecahedron',
  'hanoiminx', 'void-hanoiminx', 'mf8-constrained-megaminx', 'aj-split-megaminx', 'mf8-multi-dodecahedron', 'mf8-skewby-multi-dodecahedron',
  'dayan-crazy-megaminx-mercury', 'dayan-crazy-megaminx-venus', 'dayan-crazy-megaminx-earth', 'dayan-crazy-megaminx-mars',
  'dayan-crazy-megaminx-jupiter', 'dayan-crazy-megaminx-saturn', 'dayan-crazy-megaminx-uranus', 'dayan-crazy-megaminx-neptune',
  'shengshou-crazy-megaminx', 'calvins-crazy-megaminx', 'aj-double-crazy-megaminx', 'mf8-triple-crazy-megaminx', 'mf8-crazy-curvy-megaminx',
] as const;
export type DodecaId = (typeof DODECA_IDS)[number];
