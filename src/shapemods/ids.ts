/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface ShapeModEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export const SHAPE_MODS = [
  { id: 'calvins-mirror-square-1', title: "Calvin's Mirror Square-1", subtitle: 'Square-1 with its centre shifted, one colour, solved by shape', badge: 'Mirror' },
  { id: 'lee-mirror-square-2', title: 'Lee Mirror Square-2', subtitle: 'Square-2 with its centre shifted: twelve equal wedges a layer, one colour, solved by shape', badge: 'Mirror' },
  { id: 'zepuzzles-ghost-square-0', title: 'ZePuzzles Ghost Square-0', subtitle: 'Four quarters a layer and a slice, tilted inside a cube · every layer sits at an odd angle', badge: 'Ghost' },
  { id: 'kanyon-ghost-square-1', title: 'Kanyon Ghost Square-1', subtitle: 'Kanyon · Square-1 tilted inside a black cube, one half turned · solved by shape alone', badge: 'Ghost' },
  { id: 'lee-square-2-barrel', title: 'Lee Square-2 Barrel', subtitle: 'Square-2 as a cylinder, its left half turned a quarter · solved by shape', badge: 'Shape shift' },
  { id: 'lee-square-2-shift-cube', title: 'Lee Square-2 Shift Cube', subtitle: 'Square-2 whose left half is turned a quarter in the solved cube · six colours', badge: 'Shape shift' },
  { id: 'calvins-mirror-2-layer-super-square-1', title: "Calvin's Mirror 2-Layer Super Square-1", subtitle: 'Two layers round a split disc that turns by itself · one colour, solved by shape', badge: 'Mirror' },
  { id: 'calvins-mirror-2-layer-cheese', title: "Calvin's Mirror 2-Layer Cheese", subtitle: 'Two layers of six wedges in a shifted cylinder · one colour, solved by shape', badge: 'Mirror' },
  { id: 'slim-pyraminx', title: 'ZePuzzles Slim Pyraminx', subtitle: 'A Pyraminx one layer thick: corners flip over in half turns · 9 pieces', badge: 'Half turns' },
  { id: 'pyramonx', title: 'ZePuzzles Pyramonx', subtitle: 'Xsquared · Tetraminx squashed into the corner of a cube · changes shape', badge: 'Shape shift' },
  { id: 'qiyi-corner-mastermorphix', title: 'QiYi Corner Mastermorphix', subtitle: 'Domed tetrahedron cut through its centre, like a Skewb · 14 pieces', badge: 'Third turns' },
  { id: 'mfjs-container-cube', title: 'MFJS Container Cube', subtitle: 'Skewb as a tall box, √2 times as high as wide · changes shape', badge: 'Shape shift' },
  { id: 'golden-dodecahedron', title: 'Tony Fisher Golden Dodecahedron', subtitle: "Tony Fisher · Meffert's ghost Skewb in a dodecahedron, one half turned by 60° · solved by shape", badge: 'Ghost' },
  { id: 'pillowed-hexaminx', title: 'Tony & Traiphum Pillowed Hexaminx', subtitle: 'Tony Fisher and Traiphum Prungtaengkit · Megaminx as a pillowed cube · 12 axes, 62 pieces', badge: 'Fifth turns' },
  { id: 'qiyi-ivy-mastermorphix', title: 'QiYi Ivy Mastermorphix', subtitle: 'Alan Ramirez · Ivy Cube as a domed tetrahedron · four faces and six leaves', badge: 'Third turns' },
  { id: 'shengshou-mr-m-square-0', title: 'ShengShou Mr. M Square-0', subtitle: 'SengSo · SQ-0, stickerless and magnetic · every corner joined to its edge: four quarters a layer', badge: 'Shape shift' },
  { id: 'calvins-square-2', title: "Calvin's Square-2", subtitle: 'David Litwin · twelve wedges of 30° a layer, so the slice is never blocked · six colours', badge: 'Shape shift' },
  { id: 'calvins-square-3-plus-v1', title: "Calvin's Square-3 Plus V1", subtitle: 'W-SQ2, Y-SQ1 · Square-1 on the yellow side, Square-2 on the white side', badge: 'Shape shift' },
  { id: 'calvins-square-3-plus-v2', title: "Calvin's Square-3 Plus V2", subtitle: 'W-SQ1, Y-SQ2 · Square-2 on the yellow side, Square-1 on the white side', badge: 'Shape shift' },
  { id: 'ylogic-square-4', title: 'YLogic Square-4', subtitle: 'Eighteen wedges of 20° a layer · SQ4, tiled', badge: 'Shape shift' },
  { id: 'square-5-cube-3-layers', title: 'Ge Square-5 (3 Layers)', subtitle: "Ge, Calvin's Puzzle · 24 wedges of 9°, 18° and 27° a layer, turned in 9° steps · SQ5", badge: 'Shape shift' },
  { id: 'lam-curvy-square-5', title: 'Lam Curvy Square-5 (Ge Mod)', subtitle: 'Lam and Ge · golden pillow round an off-centre Square-5 · one colour, solved by shape', badge: 'Mirror' },
  { id: 'kanyon-square-equal', title: 'Kanyon Square-Equal', subtitle: 'Kanyon · Proportional Square-1 · corners and edges both 45°, so the slice is never blocked', badge: 'Shape shift' },
  { id: 'kanyon-2x3-square-1', title: 'Kanyon 2×3 Square-1', subtitle: 'Kanyon · brick with four corners of 72° and two edges of 36° a layer', badge: 'Shape shift' },
  { id: 'kanyon-2x2-constrained-square-1', title: 'Kanyon 2×2 Constrained Square-1', subtitle: 'Kanyon · Square-1 above, 2×2 below · wide corners block the slice, so the shapes form a maze', badge: 'Bandaged' },
  { id: 'kanyon-bandaged-circle-square-1', title: 'Kanyon Bandaged Circle Square-1', subtitle: 'Kanyon · circle Square-1 with one corner of each layer fused to its circle · 32 pieces', badge: 'Bandaged' },
  { id: 'ge-square-8-3-layers', title: 'Ge Square-8 (3 Layers)', subtitle: 'Gecube SQ-8 · 36 wedges of 6°, 12° and 18° a layer, two slices that cross · SQ8', badge: 'Shape shift' },
  { id: 'ge-square-5-5-layers', title: 'Ge Square-5 (5 Layers)', subtitle: 'Gecube SQ-5 · four layers of 24 wedges, each turned by itself, round one slice · SQ5', badge: 'Shape shift' },
  { id: 'ge-square-5-plus', title: 'Ge Square-5 Plus', subtitle: 'Gecube SQ-5 V3 · 16 wedges of 15° and 30° a layer, three slices 60° apart', badge: 'Shape shift' },
  { id: 'ge-ghost-square-5-plus', title: 'Ge Ghost Square-5 Plus', subtitle: 'Gecube Ghost SQ-5 · Square-5 Plus tilted inside a silver cube, one half turned · solved by shape', badge: 'Ghost' },
  { id: 'ji-sq1-time-machine', title: 'Ji SQ1 Time Machine', subtitle: 'Square-1 with a free circle in both outer layers, ringed in the colours of the sides', badge: 'Shape shift' },
  { id: 'aj-dino-square-1', title: 'AJ Dino Square-1', subtitle: 'AJ · four quarters a layer in the four colours of a Dino Cube · always a cube', badge: 'Half turns' },
  { id: 'ji-ghost-square-golden-egg', title: 'Ji Ghost Square Golden Egg', subtitle: 'Ji · Square-1 inside a golden egg, one half a quarter turn round · solved by shape', badge: 'Ghost' },
] as const satisfies readonly ShapeModEntry[];

export type ShapeModId = (typeof SHAPE_MODS)[number]['id'];

export const isShapeModId = (id: string | null): id is ShapeModId => SHAPE_MODS.some((p) => p.id === id);
