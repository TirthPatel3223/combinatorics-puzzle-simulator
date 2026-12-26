/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface CubeModEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export const CUBEMODS = [
  { id: 'qiyi-clover-cube', title: 'QiYi Clover Cube', subtitle: 'Yukang Wu · twelve edges turn and jumble, four petals a face', badge: 'Jumbling' },
  { id: 'qiyi-clover-cube-plus', title: 'QiYi Clover Cube Plus', subtitle: 'The Clover Cube with the turns of a 2×2×2', badge: 'Jumbling' },
  { id: 'four-leaf-clover-plus-6-color', title: 'Four-Leaf Clover Plus (6-Color)', subtitle: 'Clover Cube Plus coloured by its upright edges', badge: 'Jumbling' },
  { id: 'lee-super-clover-plus', title: 'Lee Super Four-Leaf Clover Plus', subtitle: 'Clover Cube Plus whose petal tips turn round each face', badge: 'Jumbling' },
  { id: 'meilong-clover-3x3', title: 'MFJS MeiLong Clover 3×3', subtitle: 'A 3×3×3 with curved cuts that draw a clover', badge: '3 layers' },
  { id: 'diansheng-corner-turning-3x3', title: 'DianSheng Galaxy Corner-Turning 3×3', subtitle: 'A 3×3×3 whose eight corners twist as well', badge: 'Corners + faces' },
  { id: 'limcube-fission-skewb', title: 'LimCube Fission Skewb', subtitle: 'A Skewb whose twelve edges turn by themselves', badge: 'Jumbling' },
  { id: 'limcube-rexo-cube', title: 'LimCube RexO Cube', subtitle: 'A Rex Cube turning inside a fixed frame', badge: '8 corners' },
  { id: 'limcube-mixup-skewb-prism', title: 'LimCube Mixup Skewb Prism', subtitle: 'Hexagonal prism · Skewb turns and four level layers', badge: 'Shape-shifting' },
  { id: 'mf8-skewby-2x2-octahedron', title: 'MF8 Skewby 2×2 Octahedron', subtitle: 'Octahedron with the turns of a 2×2×2 and a Skewb', badge: '2×2 + Skewb' },
  { id: 'shattered-eye-cube', title: 'ZePuzzles Shattered Eye Cube', subtitle: 'Jacob Keener · four corners turn, six split centres turn', badge: 'Corners + centres' },
  { id: 'limcube-2x2-maple-leaf-cube', title: 'LimCube 2×2 + Maple Leaf Cube', subtitle: 'A 2×2×2 with four corners that turn on curved cuts', badge: 'Bandaged' },
  { id: 'limcube-cakez', title: 'LimCube CakeZ', subtitle: 'A round cake with the turns of a 2×2×2 and a Skewb', badge: 'Shape-shifting' },
  { id: 'limcube-superz', title: 'LimCube SuperZ 2×2 + Skewb Cube', subtitle: 'The turns of a 2×2×2 and of a Skewb in one cube', badge: '2×2 + Skewb' },
  { id: 'limcube-wonderz', title: 'LimCube WonderZ 2×2 + Skewb Cube', subtitle: 'SuperZ that turns like a Skewb only past its four slotted corners', badge: 'Bandaged' },
  { id: 'limcube-ghostz-cube', title: 'LimCube GhostZ Cube', subtitle: 'FangShi · SuperZ as a ghost cube in one colour', badge: 'Shape-shifting' },
  { id: 'limcube-hyperv', title: 'LimCube HyperV (2×2 + Offset Skewb Plus)', subtitle: 'A 2×2×2 with four offset corner cuts', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v1', title: 'LimCube Crucis Cube V1', subtitle: '3×3×3 + Skewb · every turn is always free', badge: '3×3 + Skewb' },
  { id: 'limcube-crucis-cube-v2', title: 'LimCube Crucis Cube V2', subtitle: '3×3×3 + Skewb · one bound corner', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v3', title: 'LimCube Crucis Cube V3', subtitle: '3×3×3 + Skewb · two bound corners', badge: 'Bandaged' },
  { id: 'limcube-crucis-cube-v4', title: 'LimCube Crucis Cube V4', subtitle: '3×3×3 + Skewb · four bound corners', badge: 'Bandaged' },
  { id: 'limcube-crucis-mixup-cube', title: 'LimCube Crucis Mixup Cube', subtitle: 'Curved 3×3×3 whose middle layers stop at 45°', badge: 'Shape-shifting' },
  { id: 'z-hawkeye-cube', title: 'Z Hawkeye Cube', subtitle: 'Ivy Cube with a printed eye on every face', badge: '4 corners' },
  { id: 'qiyi-six-spot-cube', title: 'QiYi Six Spot Cube', subtitle: 'David Pitcher · four corners turn and carry round centres', badge: '4 corners' },
  { id: 'shengshou-eye-cube', title: 'ShengShou Eye Cube', subtitle: 'Four corners turn and carry round centres, stickerless', badge: '4 corners' },
] as const satisfies readonly CubeModEntry[];

export type CubeModId = (typeof CUBEMODS)[number]['id'];

export const isCubeModId = (id: string | null): id is CubeModId => CUBEMODS.some((p) => p.id === id);
