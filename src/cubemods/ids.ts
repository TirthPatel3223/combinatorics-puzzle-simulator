/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface CubeModEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'face' | 'corner' | 'edge' | 'mixed';
  readonly subGroup: string;
  readonly badge: string;
}

export const CUBEMODS = [
  { id: 'qiyi-clover-cube', title: 'QiYi Clover Cube', subtitle: 'Yukang Wu · twelve edges turn and jumble, four petals a face', category: 'edge', subGroup: 'Clover Cubes', badge: 'Jumbling' },
  { id: 'qiyi-clover-cube-plus', title: 'QiYi Clover Cube Plus', subtitle: 'The Clover Cube with the turns of a 2x2x2', category: 'edge', subGroup: 'Clover Cubes', badge: 'Jumbling' },
  { id: 'four-leaf-clover-plus-6-color', title: 'Four-Leaf Clover Plus (6-Color)', subtitle: 'Clover Cube Plus coloured by its upright edges', category: 'edge', subGroup: 'Clover Cubes', badge: 'Jumbling' },
  { id: 'lee-super-clover-plus', title: 'Lee Super Four-Leaf Clover Plus', subtitle: 'Clover Cube Plus whose petal tips turn round each face', category: 'edge', subGroup: 'Clover Cubes', badge: 'Jumbling' },
  { id: 'meilong-clover-3x3', title: 'MFJS MeiLong Clover 3x3', subtitle: 'A 3x3x3 with curved cuts that draw a clover', category: 'face', subGroup: '3x3x3 Variants', badge: '3 layers' },
  { id: 'diansheng-corner-turning-3x3', title: 'DianSheng Galaxy Corner-Turning 3x3', subtitle: 'A 3x3x3 whose eight corners twist as well', category: 'mixed', subGroup: 'Corners + Faces', badge: 'Corners + faces' },
  { id: 'limcube-fission-skewb', title: 'LimCube Fission Skewb', subtitle: 'A Skewb whose twelve edges turn by themselves', category: 'mixed', subGroup: 'Corners + Edges', badge: 'Jumbling' },
  { id: 'limcube-rexo-cube', title: 'LimCube RexO Cube', subtitle: 'A Rex Cube turning inside a fixed frame', category: 'corner', subGroup: 'Rex Cubes', badge: '8 corners' },
  { id: 'limcube-mixup-skewb-prism', title: 'LimCube Mixup Skewb Prism', subtitle: 'Hexagonal prism · Skewb turns and four level layers', category: 'corner', subGroup: 'Skewb Mixups', badge: 'Shape-shifting' },
  { id: 'mf8-skewby-2x2-octahedron', title: 'mf8 Skewby 2x2 Octahedron', subtitle: 'Octahedron with the turns of a 2x2x2 and a Skewb', category: 'mixed', subGroup: '2x2 + Skewb', badge: '2x2 + Skewb' },
  { id: 'shattered-eye-cube', title: 'ZePuzzles Shattered Eye Cube', subtitle: 'Jacob Keener · four corners turn, six split centres turn', category: 'mixed', subGroup: 'Corners + Faces', badge: 'Corners + centres' },
  { id: 'limcube-2x2-maple-leaf-cube', title: 'LimCube 2x2 + Maple Leaf Cube', subtitle: 'A 2x2x2 with four corners that turn on curved cuts', category: 'mixed', subGroup: '2x2 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-cakez', title: 'LimCube CakeZ', subtitle: 'A round cake with the turns of a 2x2x2 and a Skewb', category: 'mixed', subGroup: '2x2 + Skewb', badge: 'Shape-shifting' },
  { id: 'limcube-superz', title: 'LimCube SuperZ 2x2 + Skewb Cube', subtitle: 'The turns of a 2x2x2 and of a Skewb in one cube', category: 'mixed', subGroup: '2x2 + Skewb', badge: '2x2 + Skewb' },
  { id: 'limcube-wonderz', title: 'LimCube WonderZ 2x2 + Skewb Cube', subtitle: 'SuperZ that turns like a Skewb only past its four slotted corners', category: 'mixed', subGroup: '2x2 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-ghostz-cube', title: 'LimCube GhostZ Cube', subtitle: 'FangShi · SuperZ as a ghost cube in one colour', category: 'mixed', subGroup: '2x2 + Skewb', badge: 'Shape-shifting' },
  { id: 'limcube-hyperv', title: 'LimCube HyperV (2x2 + Offset Skewb Plus)', subtitle: 'A 2x2x2 with four offset corner cuts', category: 'mixed', subGroup: '2x2 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v1', title: 'LimCube Crucis Cube V1', subtitle: '3x3x3 + Skewb · every turn is always free', category: 'mixed', subGroup: '3x3 + Skewb', badge: '3x3 + Skewb' },
  { id: 'limcube-crucis-cube-v2', title: 'LimCube Crucis Cube V2', subtitle: '3x3x3 + Skewb · one bound corner', category: 'mixed', subGroup: '3x3 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v3', title: 'LimCube Crucis Cube V3', subtitle: '3x3x3 + Skewb · two bound corners', category: 'mixed', subGroup: '3x3 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v4', title: 'LimCube Crucis Cube V4', subtitle: '3x3x3 + Skewb · four bound corners', category: 'mixed', subGroup: '3x3 + Skewb', badge: 'Bandaged' },
  { id: 'limcube-crucis-mixup-cube', title: 'LimCube Crucis Mixup Cube', subtitle: 'Curved 3x3x3 whose middle layers stop at 45°', category: 'face', subGroup: 'Mixup Cubes', badge: 'Shape-shifting' },
  { id: 'z-hawkeye-cube', title: 'Z Hawkeye Cube', subtitle: 'Ivy Cube with a printed eye on every face', category: 'corner', subGroup: 'Ivy Cubes', badge: '4 corners' },
  { id: 'qiyi-six-spot-cube', title: 'QiYi Six Spot Cube', subtitle: 'David Pitcher · four corners turn and carry round centres', category: 'corner', subGroup: 'Ivy Cubes', badge: '4 corners' },
  { id: 'shengshou-eye-cube', title: 'ShengShou Eye Cube', subtitle: 'Four corners turn and carry round centres, stickerless', category: 'corner', subGroup: 'Ivy Cubes', badge: '4 corners' },
] as const satisfies readonly CubeModEntry[];

export type CubeModId = (typeof CUBEMODS)[number]['id'];

export const isCubeModId = (id: string | null): id is CubeModId => CUBEMODS.some((p) => p.id === id);
