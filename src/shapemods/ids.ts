/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface ShapeModEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'shape' | 'corner' | 'face';
  readonly subGroup: string;
  readonly badge: string;
}

export const SHAPE_MODS = [
  { id: 'calvins-mirror-square-1', title: "Calvin's Mirror Square-1", subtitle: 'Square-1 with its centre shifted, one colour, solved by shape', category: 'shape', subGroup: 'Square-1', badge: 'Mirror' },
  { id: 'lee-mirror-square-2', title: 'Lee Mirror Square-2', subtitle: 'Square-2 with its centre shifted: twelve equal wedges a layer, one colour, solved by shape', category: 'shape', subGroup: 'Square-1', badge: 'Mirror' },
  { id: 'zepuzzles-ghost-square-0', title: 'ZePuzzles Ghost Square-0', subtitle: 'Four quarters a layer and a slice, tilted inside a cube · every layer sits at an odd angle', category: 'shape', subGroup: 'Square-1', badge: 'Ghost' },
  { id: 'kanyon-ghost-square-1', title: 'Kanyon Ghost Square-1', subtitle: 'Kanyon · Square-1 tilted inside a black cube, one half turned · solved by shape alone', category: 'shape', subGroup: 'Square-1', badge: 'Ghost' },
  { id: 'lee-square-2-barrel', title: 'Lee Square-2 Barrel', subtitle: 'Square-2 as a cylinder, its left half turned a quarter · solved by shape', category: 'shape', subGroup: 'Square-1', badge: 'Shape shift' },
  { id: 'lee-square-2-shift-cube', title: 'Lee Square-2 Shift Cube', subtitle: 'Square-2 whose left half is turned a quarter in the solved cube · six colours', category: 'shape', subGroup: 'Square-1', badge: 'Shape shift' },
  { id: 'calvins-mirror-2-layer-super-square-1', title: "Calvin's Mirror 2-Layer Super Square-1", subtitle: 'Two layers round a split disc that turns by itself · one colour, solved by shape', category: 'shape', subGroup: 'Square-1', badge: 'Mirror' },
  { id: 'calvins-mirror-2-layer-cheese', title: "Calvin's Mirror 2-Layer Cheese", subtitle: 'Two layers of six wedges in a shifted cylinder · one colour, solved by shape', category: 'shape', subGroup: 'Square-1', badge: 'Mirror' },
  { id: 'slim-pyraminx', title: 'ZePuzzles Slim Pyraminx', subtitle: 'A Pyraminx one layer thick: corners flip over in half turns · 9 pieces', category: 'corner', subGroup: 'Pyraminxes', badge: 'Half turns' },
  { id: 'pyramonx', title: 'ZePuzzles Pyramonx', subtitle: 'Xsquared · Tetraminx squashed into the corner of a cube · changes shape', category: 'corner', subGroup: 'Pyraminxes', badge: 'Shape shift' },
  { id: 'qiyi-corner-mastermorphix', title: 'QiYi Corner Mastermorphix', subtitle: 'Domed tetrahedron cut through its centre, like a Skewb · 14 pieces', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'mfjs-container-cube', title: 'MFJS Container Cube', subtitle: 'Skewb as a tall box, √2 times as high as wide · changes shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Shape shift' },
  { id: 'golden-dodecahedron', title: 'Tony Fisher Golden Dodecahedron', subtitle: "Tony Fisher · Meffert's ghost Skewb in a dodecahedron, one half turned by 60° · solved by shape", category: 'corner', subGroup: 'Skewb Mods', badge: 'Ghost' },
  { id: 'pillowed-hexaminx', title: 'Tony & Traiphum Pillowed Hexaminx', subtitle: 'Tony Fisher and Traiphum Prungtaengkit · Megaminx as a pillowed cube · 12 axes, 62 pieces', category: 'face', subGroup: 'Dodecahedra', badge: 'Fifth turns' },
  { id: 'qiyi-ivy-mastermorphix', title: 'QiYi Ivy Mastermorphix', subtitle: 'Alan Ramirez · Ivy Cube as a domed tetrahedron · four faces and six leaves', category: 'corner', subGroup: 'Spherical-Cut Corner-Turners', badge: 'Third turns' },
] as const satisfies readonly ShapeModEntry[];

export type ShapeModId = (typeof SHAPE_MODS)[number]['id'];

export const isShapeModId = (id: string | null): id is ShapeModId => SHAPE_MODS.some((p) => p.id === id);
