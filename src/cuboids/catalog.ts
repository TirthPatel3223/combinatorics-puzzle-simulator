import type { CircleSpec } from './circles';
import type { CuboidLook, PaletteId } from './config';
import type { FaceId } from './geometry';
import { type CubeShape, cubeShape } from './proportions';

export type CuboidFamilyId =
  | 'cubes'
  | 'bricks'
  | '2x2xN'
  | '3x3xN'
  | '4x4xN'
  | 'floppies'
  | 'dominoes'
  | 'shifted'
  | 'extensions'
  | 'super';

export type CuboidSplitStyle = 'split-centers-9' | 'rotated-mid-3' | 'roadblock-v1' | 'roadblock-v2';

export type CuboidRule =
  /** Non-shapeshifting: equal square faces turn 90°/180°, unequal rectangular faces turn 180° only. */
  | 'domino'
  /** M×M×N tower or center-shifted iCube: inner M×M×M core cuts turn freely 90°/180°; outer caps require complete M×M cap layers. */
  | 'tower'
  /** Asymmetric shape-shifting brick / Super Floppy: same-parity axes turn 90°/180°, axis-supported & connected. */
  | 'brick'
  /** Extended-face bandaged cube (e.g. Extended 3×5×7 with 3×3×3 cube corners, Cubic 3×3×5/7/9): exact AABB straddle bandaging. */
  | 'extended';

export interface CuboidSpec {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly dimsLabel: string;
  readonly family: CuboidFamilyId;
  readonly rule: CuboidRule;
  /** Layer thicknesses along each axis in cubie units (positive integers). */
  readonly widths: {
    readonly X: readonly number[];
    readonly Y: readonly number[];
    readonly Z: readonly number[];
  };
  /** Cubes only: how thick the outer layers are drawn, where an inner layer is 1. The engine's layers stay equal. */
  readonly outerLayer?: number;
  /** Cubes from 10×10×10 on: their real outline. They have so many pieces that render/bigCube.ts draws them. */
  readonly shape?: CubeShape;
  /** How thick every layer between top and bottom is drawn, in cubies. Only where the sides turn 180° and nothing else. */
  readonly layerHeight?: number;
  /** Origin shift along Y in doubled cubie units (+1 = +0.5 cubie upward shift). */
  readonly shiftY?: number;
  /** For `tower` cuboids: half-span of the central M×M×M core in doubled units (M). */
  readonly coreHalf?: number;
  /** For multi-cap 3×3×5 extensions (L-Cube, T-Cube, Trio, Crossoid, Temple, Cross): faces carrying 3×3×1 caps. */
  readonly capFaces?: readonly FaceId[];
  /** Optional internal piece-splitting/fusion geometry (WitEden Type II, Cube4You Roadblock V1/V2). */
  readonly splitStyle?: CuboidSplitStyle;
  /** Round cuts in some of the faces: the "Super" cuboids. */
  readonly circles?: CircleSpec;
  /** Every sticker carries strips in the colours of the neighbouring faces, so that turned and swapped centres show (TomZ). */
  readonly framed?: boolean;
  /** Sticker margins and rounding of this model where they differ from `LOOK`, in cubie units. */
  readonly look?: Partial<CuboidLook>;
  readonly designer: string;
  readonly summary: string;
  readonly palette?: PaletteId;
  readonly exampleAlg?: string;
}

export interface CuboidFamilyMeta {
  readonly id: CuboidFamilyId;
  readonly label: string;
  readonly shortLabel: string;
}

export const CUBOID_FAMILIES: readonly CuboidFamilyMeta[] = [
  { id: 'cubes', label: 'N×N×N Cubes', shortLabel: 'Cubes' },
  { id: 'bricks', label: 'Bricks & 3×5×7', shortLabel: 'Bricks' },
  { id: '2x2xN', label: '2×2×N Towers', shortLabel: '2×2×N' },
  { id: '3x3xN', label: '3×3×N Towers', shortLabel: '3×3×N' },
  { id: '4x4xN', label: '4×4×N Cuboids', shortLabel: '4×4×N' },
  { id: 'floppies', label: 'Floppies (1×N×M)', shortLabel: 'Floppies' },
  { id: 'dominoes', label: 'Dominoes & Flats', shortLabel: 'Dominoes' },
  { id: 'shifted', label: 'Center-Shifted (iCubes)', shortLabel: 'Shifted' },
  { id: 'extensions', label: '3×3×5 Mods & Roadblock', shortLabel: 'Mods' },
  { id: 'super', label: 'Super Cuboids', shortLabel: 'Super' },
];

function ones(n: number): readonly number[] {
  return Array.from({ length: n }, () => 1);
}

/** Radius of the round cuts in cubies, fitted to photographs (docs/super-cuboids.md): 1.17 to 1.19 on four WitEdens, 1.20 on two Calvin's, 0.58 to 0.62 on two photos of the 2×2×4. */
const WITEDEN_RHO = 1.18;
const CALVIN_RHO = 1.2;
const STEM_RHO = 0.6;

/** The plain cubes. All three axes are alike, so every slice turns 90°. */
const CUBES: readonly CuboidSpec[] = (
  [
    [2, 'Pocket Cube', 'Ernő Rubik', 'Only corners: the eight of a 3×3×3 and nothing else.', "R U R' U'"],
    [3, "Rubik's Cube", 'Ernő Rubik', 'Eight corners and twelve edges around six centres that never leave their faces.', "R U R' U' R' F R F'"],
    [4, "Rubik's Revenge", 'Péter Sebestény', 'No fixed centres. Every edge is split into two wings, and every face has four x-centres.', "2R U 2R' U2 F"],
    [5, "Professor's Cube", 'Udo Krell', 'Fixed centres, whole edges between two wings, and the first cube with t-centres, on the middle lines of a face.', "2R U 2R' U2 2F"],
    [6, 'V-Cube 6', 'Panagiotis Verdes', 'The first cube with oblique centres, which lie on neither the diagonals nor the middle lines of a face.', "3R U 2R' U2 2F"],
    [7, 'V-Cube 7', 'Panagiotis Verdes', 'The smallest cube with every type of piece: corners, edges, wings, x-centres, t-centres and oblique centres. Larger cubes only have more of them.', "3R U 2R' U2 3F"],
    [8, '8×8×8 Cube', 'Panagiotis Verdes / ShengShou', 'Three inner layers behind every face, with the same types of piece as the 6×6×6.', "4R U 3R' U2 2F"],
    [9, '9×9×9 Cube', 'Panagiotis Verdes / ShengShou', 'Three inner layers behind every face and a middle one, with the same types of piece as the 7×7×7.', "4R U 3R' U2 2F"],
    [10, '10×10×10 Cube', 'MoYu MeiLong / QiYi', 'Four inner layers behind every face. MoYu makes it 84 mm wide.', "5R U 4R' U2 3F"],
    [11, '11×11×11 Cube', 'MoYu MeiLong / QiYi', 'Four inner layers behind every face and a middle one, in 89 mm.', "5R U 4R' U2 3F"],
    [12, '12×12×12 Cube', 'MoYu MeiLong', 'Five inner layers behind every face. The first 12×12×12 with flat faces: larger cubes used to be pillowed.', "6R U 5R' U2 3F"],
    [13, '13×13×13 Cube', 'YuXin HuangLong', 'Five inner layers behind every face and a middle one, in 98 mm. The faces are flat.', "6R U 5R' U2 3F"],
    [14, '14×14×14 Cube', 'YuXin HuangLong', 'Six inner layers behind every face, in 103 mm.', "7R U 6R' U2 4F"],
    [15, '15×15×15 Cube', 'YuXin HuangLong', 'Six inner layers behind every face and a middle one, in 106 mm.', "7R U 6R' U2 4F"],
    [16, '16×16×16 Cube', 'YuXin HuangLong', 'Seven inner layers behind every face, in 115 mm. The largest cube of the series with flat faces.', "8R U 7R' U2 5F"],
    [17, '17×17×17 Cube', 'YuXin HuangLong', 'Seven inner layers behind every face and a middle one. Its faces bulge like a pillow, which keeps the corners on when a face turns.', "8R U 7R' U2 5F"],
    [18, '18×18×18 Cube', 'No maker known', 'No shop sells this size. The shape is a guess, from the pillowed 17×17×17, 19×19×19 and 21×21×21.', "9R U 8R' U2 6F"],
    [19, '19×19×19 Cube', 'SengSo', 'Eight inner layers behind every face and a middle one, pillowed, about 130 mm wide. It came out in 2020, then the largest cube on sale.', "9R U 8R' U2 6F"],
    [20, '20×20×20 Cube', 'Matt Bahner', 'Built once, in 2022, and not sold. The shape is a guess, from the pillowed 17×17×17, 19×19×19 and 21×21×21.', "10R U 9R' U2 7F"],
    [21, '21×21×21 Cube', 'MoYu', 'Nine inner layers behind every face and a middle one, pillowed, about 150 mm wide: the largest cube on sale, with 2,402 pieces you can see.', "10R U 9R' U2 7F"],
  ] as const
).map(([n, name, designer, summary, exampleAlg]) => ({
  id: `${n}x${n}x${n}`,
  name: name.includes('×') ? name : `${n}×${n}×${n} ${name}`,
  shortName: `${n}×${n}×${n}`,
  dimsLabel: `${n}×${n}×${n}`,
  family: 'cubes',
  rule: 'domino',
  widths: { X: ones(n), Y: ones(n), Z: ones(n) },
  outerLayer: cubeShape(n).outer,
  ...(n >= 10 && { shape: cubeShape(n) }),
  designer,
  summary,
  exampleAlg,
}));

/**
 * Curated catalog of 108 puzzles: the 20 cubes from 2×2×2 to 21×21×21 and 88 cuboids of 9 families.
 * Every puzzle's layer widths, center shift, parity restrictions, multi-cap extensions,
 * split-center/roadblock geometry, and bandaging behavior match the real physical mechanism.
 */
export const CUBOID_CATALOG: readonly CuboidSpec[] = [
  ...CUBES,

  // ===========================================================================
  // 1. ASYMMETRIC BRICKS & ULTIMATE SHAPE-SHIFTERS (including Extended 3×5×7!)
  // ===========================================================================
  {
    id: '3x5x7-extended',
    name: '3×5×7 Extended (Cube Corners)',
    shortName: '3×5×7 Ext',
    dimsLabel: '3×5×7 · 7×9×11',
    family: 'bricks',
    rule: 'extended',
    widths: {
      X: [3, 1, 1, 1, 3],
      Y: [3, 1, 3],
      Z: [3, 1, 1, 1, 1, 1, 3],
    },
    designer: 'TwistyTex / SAV / Ji Mod',
    summary:
      'Built on a 7×7×7 core with every outer face extended to width 3 so all 8 corners are exact 3×3×3 cubes. Turning any slice 90° shape-shifts all three axes and dynamically bandages every straddled cut.',
    exampleAlg: "R U 3F' 2R U'",
  },
  {
    id: '2x3x4',
    name: '2×3×4 Cuboid',
    shortName: '2×3×4',
    dimsLabel: '2×3×4',
    family: 'bricks',
    rule: 'brick',
    widths: { X: ones(2), Y: ones(3), Z: ones(4) },
    designer: 'MF8 Full-Function',
    summary:
      'Classic asymmetric cuboid where no two edges share the same layer count. The 2×4 (U/D) faces turn 90° to shape-shift into staircases, while the 3×4 and 2×3 faces turn 180°.',
    exampleAlg: "U F2 D' R2",
  },
  {
    id: '2x3x5',
    name: 'Maass Mini 2×3×5 Cuboid',
    shortName: '2×3×5',
    dimsLabel: '2×3×5',
    family: 'bricks',
    rule: 'brick',
    widths: { X: ones(2), Y: ones(3), Z: ones(5) },
    designer: 'Maass Puzzles',
    summary:
      'Asymmetric 2×3×5 brick cuboid. Because 3 and 5 share odd parity, the 3×5 R and L faces turn 90° and shape-shift dramatically while the 2×5 (U/D) and 2×3 (F/B) slices turn 180°.',
    exampleAlg: "R U2 L' 2F2",
  },
  {
    id: '3x4x5',
    name: '3×4×5 Cuboid',
    shortName: '3×4×5',
    dimsLabel: '3×4×5',
    family: 'bricks',
    rule: 'brick',
    widths: { X: ones(3), Y: ones(4), Z: ones(5) },
    designer: 'MF8 + Tom van der Zanden',
    summary:
      'Fully functional 3×4×5 brick. The 3×5 (U/2U/2D/D) slices turn 90° and 180° to shape-shift, while the odd×even X and Z slices are 180°-only.',
    exampleAlg: "U F2 2U' R2",
  },
  {
    id: '4x5x6',
    name: '4×5×6 Cuboid',
    shortName: '4×5×6',
    dimsLabel: '4×5×6',
    family: 'bricks',
    rule: 'brick',
    widths: { X: ones(4), Y: ones(5), Z: ones(6) },
    designer: 'MF8 Full-Function',
    summary:
      'Massive asymmetric 4×5×6 cuboid. The 4×6 (Y) axis shape-shifts via 90° turns across five slices, paired with 180° X and Z turns.',
    exampleAlg: "U 2F2 2U' R2",
  },
  {
    id: '2x4x6',
    name: "Calvin's Flat 2×4×6 Cuboid",
    shortName: '2×4×6 Flat',
    dimsLabel: '2×4×6 · 4×4×6',
    family: 'bricks',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(6), Z: [2, 2] },
    coreHalf: 4,
    designer: "Calvin's Puzzle / TomZ",
    summary:
      'Built on TomZ’s 4×4×6 mechanism (4×4×6 proportions) with the 2-layer axis extended to [2, 2]: 1×1 squares on the 4×6 faces and 2×1 rectangular bricks on the 2×6 and 2×4 faces. Turning U 90° straddle-bandages R and L; shape-shifting 2R or F swings the outer caps off-plane and quickly bandages down toward a 2×2×2 core.',
    exampleAlg: "U 2R F' 3U",
  },

  // ===========================================================================
  // 2. 2×2×N TOWERS (2×2×3 through 2×2×7)
  // ===========================================================================
  {
    id: '2x2x3',
    name: '2×2×3 Tower Cube',
    shortName: '2×2×3',
    dimsLabel: '2×2×3',
    family: '2x2xN',
    rule: 'domino',
    widths: { X: ones(2), Y: ones(3), Z: ones(2) },
    designer: 'Katsuhiko Okamoto / QiYi',
    summary:
      'The gateway cuboid. Top and bottom 2×2 faces turn 90° freely while the 2×3 side faces turn 180° only, preserving the tower silhouette.',
    exampleAlg: "R2 U R2 U' R2",
  },
  {
    id: '2x2x4',
    name: "2×2×4 Rubik's Tower",
    shortName: '2×2×4',
    dimsLabel: '2×2×4',
    family: '2x2xN',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(4), Z: ones(2) },
    coreHalf: 2,
    designer: 'Katsuhiko Okamoto / WitEden',
    summary:
      'True shape-shifting 2×2×4 tower built around a 2×2×2 core with top and bottom caps. Turning R or F 90° swings caps onto the sides and bandages U and D.',
    exampleAlg: "R2 U R2 F 2U'",
  },
  {
    id: '2x2x5',
    name: '2×2×5 Tower Cuboid',
    shortName: '2×2×5',
    dimsLabel: '2×2×5',
    family: '2x2xN',
    rule: 'domino',
    widths: { X: ones(2), Y: ones(5), Z: ones(2) },
    designer: 'Standard 2×2×5 Tower',
    summary:
      'Five-layer non-shapeshifting 2×2 tower (four independent horizontal cuts turn 90°, sides turn 180°). See Center-Shifted for the WitEden iCube variant.',
    exampleAlg: "R2 U 2U' R2 2D",
  },
  {
    id: '2x2x6',
    name: '2×2×6 Tower Cuboid',
    shortName: '2×2×6',
    dimsLabel: '2×2×6',
    family: '2x2xN',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(6), Z: ones(2) },
    coreHalf: 2,
    designer: 'WitEden',
    summary:
      'Six-layer proportional shape-shifting tower with a 2×2×2 central core and two stacked cap layers on both ends.',
    exampleAlg: "U 2U' R F2 3D",
  },
  {
    id: '2x2x7',
    name: '2×2×7 Tower Cuboid',
    shortName: '2×2×7',
    dimsLabel: '2×2×7',
    family: '2x2xN',
    rule: 'domino',
    widths: { X: ones(2), Y: ones(7), Z: ones(2) },
    designer: 'WitEden',
    summary:
      'Tall seven-layer 2×2 tower. Six horizontal cuts rotate 90° independently while the 2×7 sides rotate 180°.',
    exampleAlg: "R2 U 2U' 3U R2",
  },

  // ===========================================================================
  // 3. 3×3×N TOWERS (3×3×4 through 3×3×9 — Proportional & Cubic)
  // ===========================================================================
  {
    id: '3x3x4',
    name: '3×3×4 Cuboid',
    shortName: '3×3×4',
    dimsLabel: '3×3×4',
    family: '3x3xN',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(4), Z: ones(3) },
    designer: 'Tom van der Zanden / Cube4You',
    summary:
      'Classic non-shapeshifting 3×3×4 cuboid. All four horizontal layers turn 90° and 180°, while R, L, F, and B are 180°-only.',
    exampleAlg: "R2 U 2U' R2 U'",
  },
  {
    id: '3x3x4-cubic',
    name: 'Cubic 3×3×4',
    shortName: '3×3×4 Cubic',
    dimsLabel: '3×3×4 · cubic',
    family: '3x3xN',
    rule: 'domino',
    widths: { X: [2, 2, 2], Y: [1, 2, 2, 1], Z: [2, 2, 2] },
    // A cubie is two units wide here.
    look: { stickerMargin: 0.2, cornerRadius: 0.13, stickerRadius: 0.16 },
    designer: 'Cube4You',
    summary:
      'A 3×3×4 in the shape of a cube: the top and bottom layers are half as thick as the two in the middle. The sides turn 180° only, so the shape never changes.',
    exampleAlg: "R2 U F2 2U' R2",
  },
  {
    id: '3x3x5',
    name: '3×3×5 Proportional Cuboid',
    shortName: '3×3×5',
    dimsLabel: '3×3×5',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    coreHalf: 3,
    designer: "WitEden / Calvin's",
    summary:
      'Proportional shape-shifting 3×3×5 built on a 3×3×3 core with top and bottom caps. Quarter turns on R/L/F/B carry cap strips around the core and bandage U and D.',
    exampleAlg: "R2 U R2 F 2D'",
  },
  {
    id: '3x3x5-cubic',
    name: '3×3×5 Cubic (Extended)',
    shortName: '3×3×5 Cube',
    dimsLabel: '3×3×5 · 5×5×5',
    family: '3x3xN',
    rule: 'extended',
    widths: { X: [2, 1, 2], Y: ones(5), Z: [2, 1, 2] },
    designer: 'Extended 5×5×5 Cuboid',
    summary:
      'Cubic-silhouette 3×3×5 with thick outer X/Z layers ([2,1,2] × [1,1,1,1,1] × [2,1,2]). Turning R 90° keeps a perfect cube outline while straddle-bandaging U and D.',
    exampleAlg: "R 2U R' F 2D'",
  },
  {
    id: '3x3x6',
    name: '3×3×6 Cuboid (Type I)',
    shortName: '3×3×6',
    dimsLabel: '3×3×6',
    family: '3x3xN',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(6), Z: ones(3) },
    designer: 'WitEden (3×3×6 I)',
    summary:
      'Six-layer proportional non-shapeshifting 3×3 cuboid. All five horizontal cuts rotate 90°, with 180° turns on the four tall faces.',
    exampleAlg: "R2 U 2U' 3U R2",
  },
  {
    id: '3x3x7',
    name: '3×3×7 Proportional Cuboid',
    shortName: '3×3×7',
    dimsLabel: '3×3×7',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(7), Z: ones(3) },
    coreHalf: 3,
    designer: 'WitEden',
    summary:
      'Seven-layer proportional shape-shifting tower with a 3×3×3 core and two stacked cap layers above and below.',
    exampleAlg: "U 2U' R F' 3D",
  },
  {
    id: '3x3x7-cubic',
    name: '3×3×7 Cubic (Extended)',
    shortName: '3×3×7 Cube',
    dimsLabel: '3×3×7 · 7×7×7',
    family: '3x3xN',
    rule: 'extended',
    widths: { X: [3, 1, 3], Y: ones(7), Z: [3, 1, 3] },
    designer: 'Extended 7×7×7 Cuboid',
    summary:
      'Cubic-silhouette 3×3×7 ([3,1,3] × [1⁷] × [3,1,3]). A 90° side turn bandages the two outer Y layers on both ends while leaving the inner 3U/3D cuts open.',
    exampleAlg: "R 3U R' F 3D'",
  },
  {
    id: '3x3x8',
    name: '3×3×8 Cuboid',
    shortName: '3×3×8',
    dimsLabel: '3×3×8',
    family: '3x3xN',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(8), Z: ones(3) },
    designer: 'WitEden',
    summary:
      'Eight-layer non-shapeshifting 3×3 tower with seven horizontal 90° cuts and 180°-only side faces.',
    exampleAlg: "R2 U 2U' 3U 4U' R2",
  },
  {
    id: '3x3x9',
    name: '3×3×9 Proportional Cuboid',
    shortName: '3×3×9',
    dimsLabel: '3×3×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(9), Z: ones(3) },
    coreHalf: 3,
    designer: 'WitEden (Proportional)',
    summary:
      'Towering nine-layer proportional shape-shifter: a 3×3×3 core crowned with three stacked cap layers on both top and bottom.',
    exampleAlg: "U 2U' 3U R F'",
  },
  {
    id: '3x3x9-cubic',
    name: '3×3×9 Cubic (WitEden I)',
    shortName: '3×3×9 I',
    dimsLabel: '3×3×9 · 9×9×9',
    family: '3x3xN',
    rule: 'extended',
    widths: { X: [3, 3, 3], Y: ones(9), Z: [3, 3, 3] },
    designer: 'WitEden (3×3×9 I)',
    summary:
      'Iconic cubic 3×3×9 ([3,3,3] × [1⁹] × [3,3,3]). Each 3×3 layer splits into three thin slices on Y; 90° side turns bandage the thin slices while leaving 3U and 3D free.',
    exampleAlg: "R 3U R' F 3D'",
  },
  {
    id: '3x3x9-ii',
    name: 'WitEden 3×3×9 II (Split Centers)',
    shortName: '3×3×9 II',
    dimsLabel: '3×3×9 II · 9×9×9',
    family: '3x3xN',
    rule: 'extended',
    widths: { X: [3, 3, 3], Y: ones(9), Z: [3, 3, 3] },
    splitStyle: 'split-centers-9',
    designer: 'WitEden (3×3×9 II)',
    summary:
      'Cubic 3×3×9 with split U and D centers (each sliced into 3 thin strips along x = ±1). Rotating F and B 90° together aligns their thin equatorial slices with the split centers, unlocking inner 2R and 2L cuts unless a center was turned 90°.',
    exampleAlg: "F B' 2R2 F' B",
  },
  {
    id: '3x3x10-i',
    name: 'WitEden 3×3×10 I (Shifted)',
    shortName: '3×3×10 I',
    dimsLabel: '3×3×10 · 9×10×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: ones(10), Z: [3, 3, 3] },
    shiftY: 1,
    coreHalf: 9,
    designer: 'WitEden (3×3×10 I)',
    summary:
      'Center-shifted 10-layer WitEden cuboid: a 9×9×9 Type I core topped by one extra thin cap layer (3×3×11 I with one bottom thin layer removed). Quarter turns on R/L/F/B swing the top cap off-plane and bandage both thin layers and caps.',
    exampleAlg: "R2 D R2 D2 F2 D R2 U",
  },
  {
    id: '3x3x10-ii',
    name: 'WitEden 3×3×10 II (Rotated Mid)',
    shortName: '3×3×10 II',
    dimsLabel: '3×3×10 II · 9×10×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 3, 1, 1, 1, 1], Z: [3, 3, 3] },
    shiftY: 1,
    coreHalf: 9,
    splitStyle: 'rotated-mid-3',
    designer: 'WitEden (3×3×10 II)',
    summary:
      'Center-shifted 10-layer Type II cuboid whose 3-tall equatorial band has solid 3×3 centers and Z-split equatorial edges. Applying (R\' 4U\' R\' 4U\' R\' 4U R 4U R) brings the Z-split equatorial edges into +Y aligned with the thin slices so 2U/3U can slice them apart, while F/B 90° roadblocks the thin layers.',
    exampleAlg: "R' 4U' R' 4U' R' 4U R 4U R 2U",
  },
  {
    id: '3x3x11-i',
    name: 'WitEden 3×3×11 I Cuboid',
    shortName: '3×3×11 I',
    dimsLabel: '3×3×11 · 9×11×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: ones(11), Z: [3, 3, 3] },
    coreHalf: 9,
    designer: 'WitEden (3×3×11 I)',
    summary:
      'Full-function 11-layer WitEden cuboid: a 9×9×9 cubic core crowned with 1 thin cap layer above and below. All 10 horizontal slices turn 90° in cuboid shape; R/L/F/B 90° turns shape-shift the outer caps.',
    exampleAlg: "U 2U' R2 3U F 4D'",
  },
  {
    id: '3x3x11-ii',
    name: 'WitEden 3×3×11 II (Rotated Mid)',
    shortName: '3×3×11 II',
    dimsLabel: '3×3×11 II · 9×11×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 1, 3, 1, 1, 1, 1], Z: [3, 3, 3] },
    coreHalf: 9,
    splitStyle: 'rotated-mid-3',
    designer: 'WitEden (3×3×11 II)',
    summary:
      'Eleven-layer WitEden Type II with 4 thin layers above and below a rotated 3-tall equatorial band (solid 3×3 centers and Z-split middle edges extracted via R\' 4U\' R\' 4U\' R\' 4U R 4U R and bandaged via F/B 90° turns).',
    exampleAlg: "R' 4U' R' 4U' R' 4U R 4U R 2U",
  },
  {
    id: '3x3x13-i',
    name: 'WitEden 3×3×13 I Cuboid',
    shortName: '3×3×13 I',
    dimsLabel: '3×3×13 · 9×13×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: ones(13), Z: [3, 3, 3] },
    coreHalf: 9,
    designer: 'WitEden (3×3×13 I)',
    summary:
      'Thirteen-layer full-function WitEden tower: a 9×9×9 cubic core with 2 stacked thin cap layers on both top and bottom (12 independent horizontal 90° cuts plus shape-shifting R/L/F/B turns).',
    exampleAlg: "U 2U' R2 4U F 5D'",
  },
  {
    id: '3x3x13-ii',
    name: 'WitEden 3×3×13 II (Rotated Mid)',
    shortName: '3×3×13 II',
    dimsLabel: '3×3×13 II · 9×13×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1], Z: [3, 3, 3] },
    coreHalf: 9,
    splitStyle: 'rotated-mid-3',
    designer: 'WitEden (3×3×13 II)',
    summary:
      'Thirteen-layer WitEden Type II featuring 5 thin slices above and below a rotated equatorial band with Z-split middle edges and solid 3×3 equatorial centers.',
    exampleAlg: "R' 5U' R' 5U' R' 5U R 5U R 3U",
  },
  {
    id: '3x3x15-i',
    name: 'WitEden 3×3×15 I Cuboid',
    shortName: '3×3×15 I',
    dimsLabel: '3×3×15 · 9×15×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: ones(15), Z: [3, 3, 3] },
    coreHalf: 9,
    designer: 'WitEden (3×3×15 I)',
    summary:
      'Fifteen-layer full-function WitEden tower: a 9×9×9 core with 3 stacked thin cap layers above and below (14 horizontal 90° cuts and shape-shifting side turns).',
    exampleAlg: "U 2U' 3U R2 5U F",
  },
  {
    id: '3x3x15-ii',
    name: 'WitEden 3×3×15 II (Rotated Mid)',
    shortName: '3×3×15 II',
    dimsLabel: '3×3×15 II · 9×15×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1], Z: [3, 3, 3] },
    coreHalf: 9,
    splitStyle: 'rotated-mid-3',
    designer: 'WitEden (3×3×15 II)',
    summary:
      'Fifteen-layer WitEden Type II with 6 thin slices on each end around a rotated 3-tall equatorial band whose Z-split middle edges swap into the thin Y cuts via R\' 6U\' R\' 6U\' R\' 6U R 6U R.',
    exampleAlg: "R' 6U' R' 6U' R' 6U R 6U R 4U",
  },
  {
    id: '3x3x17-i',
    name: 'WitEden 3×3×17 I Cuboid',
    shortName: '3×3×17 I',
    dimsLabel: '3×3×17 · 9×17×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: ones(17), Z: [3, 3, 3] },
    coreHalf: 9,
    designer: 'WitEden (3×3×17 I)',
    summary:
      'Towering 17-layer full-function WitEden cuboid — the tallest mass-produced 3×3×N tower: a 9×9×9 core crowned by 4 stacked thin cap layers on both top and bottom (16 horizontal 90° cuts!).',
    exampleAlg: "U 2U' 3U 4U' R2 F",
  },
  {
    id: '3x3x17-ii',
    name: 'WitEden 3×3×17 II (Rotated Mid)',
    shortName: '3×3×17 II',
    dimsLabel: '3×3×17 II · 9×17×9',
    family: '3x3xN',
    rule: 'tower',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1], Z: [3, 3, 3] },
    coreHalf: 9,
    splitStyle: 'rotated-mid-3',
    designer: 'WitEden (3×3×17 II)',
    summary:
      'Monumental 17-layer WitEden Type II with 7 thin layers above and below a rotated equatorial band: solid 3×3 equatorial centers and Z-split middle edges extracted via R\' 7U\' R\' 7U\' R\' 7U R 7U R.',
    exampleAlg: "R' 7U' R' 7U' R' 7U R 7U R 5U",
  },

  // ===========================================================================
  // 4. 4×4×N CUBOIDS
  // ===========================================================================
  {
    id: '4x4x5',
    name: '4×4×5 Cuboid (Centered)',
    shortName: '4×4×5',
    dimsLabel: '4×4×5',
    family: '4x4xN',
    rule: 'domino',
    widths: { X: ones(4), Y: ones(5), Z: ones(4) },
    designer: "Ayi / Calvin's",
    summary:
      'Centered non-shapeshifting 4×4×5 cuboid. Four horizontal 90° cuts pair with 180°-only 4×5 side slices. Contrast with the center-shifted CrazyBad 4×4×5!',
    exampleAlg: "R2 U 2U' 2R2 D",
  },
  {
    id: '4x4x6',
    name: '4×4×6 Cuboid',
    shortName: '4×4×6',
    dimsLabel: '4×4×6',
    family: '4x4xN',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(6), Z: ones(4) },
    coreHalf: 4,
    designer: "Tom van der Zanden / Calvin's",
    summary:
      'Large shape-shifting 4×4×6 cuboid with a 4×4×4 core and top & bottom 4×4 caps. The parent mechanism of the CrazyBad 4×4×5.',
    exampleAlg: "U R2 D' R 2U'",
  },

  // ===========================================================================
  // 5. FLOPPIES & IDEAL CUBES (1×1×N and 1×N×M)
  // ===========================================================================
  {
    id: '1x1x2',
    name: "Calvin's Ideal Cube 1×1×2",
    shortName: '1×1×2',
    dimsLabel: '1×1×2',
    family: 'floppies',
    rule: 'domino',
    widths: { X: [2], Y: ones(2), Z: [2] },
    designer: "Calvin's Puzzle (Ideal)",
    summary:
      'Minimalist 2-piece cuboid split along a single horizontal plane: U and D spin freely in 90° and 180° increments.',
    exampleAlg: 'U D2 U',
  },
  {
    id: '1x1x3',
    name: "Calvin's Ideal Cube 1×1×3",
    shortName: '1×1×3',
    dimsLabel: '1×1×3',
    family: 'floppies',
    rule: 'domino',
    widths: { X: [3], Y: ones(3), Z: [3] },
    designer: "Calvin's Puzzle (Ideal)",
    summary:
      'Three-layer cube-proportioned Ideal 1×1×3 stack: top (U) and bottom (D) slabs rotate independently 90°/180° around the middle slab.',
    exampleAlg: "U D' U2",
  },
  {
    id: '1x1x4',
    name: 'ZiinA 1×1×4',
    shortName: '1×1×4',
    dimsLabel: '1×1×4',
    family: 'floppies',
    rule: 'domino',
    widths: { X: [1], Y: ones(4), Z: [1] },
    look: { cornerRadius: 0.022, stickerMargin: 0.035, stickerRadius: 0.06 },
    palette: 'ziina',
    designer: 'ZiinA',
    summary:
      'Four cubes of 25 mm in a row. Each one turns on its own, so the four sides are solved as soon as every cube faces the same way: 64 positions in all.',
    exampleAlg: "U 2U' D2",
  },
  {
    id: '1x2x3',
    name: '1×2×3 Cuboid',
    shortName: '1×2×3',
    dimsLabel: '1×2×3',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(1), Z: ones(2) },
    designer: 'QiYi / Classic',
    summary: 'Pocket-sized 6-piece cuboid with 180° turns on R, L, F, and B.',
    exampleAlg: 'R2 F2 L2 B2',
  },
  {
    id: '2x2x1',
    name: '2×2×1 Floppy',
    shortName: '2×2×1',
    dimsLabel: '2×2×1',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(2), Y: ones(1), Z: ones(2) },
    designer: 'Z Cube',
    summary: 'Minimal 4-piece flat floppy cuboid turning 180° across the two orthogonal splits.',
    exampleAlg: 'R2 F2 R2',
  },
  {
    id: '1x3x3',
    name: '1×3×3 Floppy Cube',
    shortName: '1×3×3',
    dimsLabel: '1×3×3',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(1), Z: ones(3) },
    designer: 'Katsuhiko Okamoto',
    summary:
      'The original 192-state Floppy Cube: a single 3×3 slice whose four outer edges flip 180° while staying flat.',
    exampleAlg: 'R2 F2 L2 B2',
  },
  {
    id: '1x3x3-super',
    name: '1×3×3 Super Floppy',
    shortName: 'Super 1×3×3',
    dimsLabel: '1×3×3 · 90°',
    family: 'floppies',
    rule: 'brick',
    widths: { X: ones(3), Y: ones(1), Z: ones(3) },
    designer: 'Katsuhiko Okamoto / QiYi',
    summary:
      'Upgraded Floppy Cube with full 90° turns on R, L, F, and B! Corners swing off the plane into wild 3D cross, staircase, and L-shapes.',
    exampleAlg: "R F' L B",
  },
  {
    id: '1x4x4',
    name: '1×4×4 Floppy Revenge',
    shortName: '1×4×4',
    dimsLabel: '1×4×4',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(4), Y: ones(1), Z: ones(4) },
    designer: 'ZePuzzles / Floppy Series',
    summary: 'Four-by-four flat floppy cuboid with outer and inner 180° cuts on both X and Z.',
    exampleAlg: 'R2 2F2 L2 2R2',
  },
  {
    id: '1x5x5',
    name: '1×5×5 Floppy Cube',
    shortName: '1×5×5',
    dimsLabel: '1×5×5',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(5), Y: ones(1), Z: ones(5) },
    designer: 'ZePuzzles / Floppy Series',
    summary: 'Five-by-five flat floppy with two layers on every side, all turning 180°.',
    exampleAlg: 'R2 2F2 2L2 B2',
  },
  {
    id: '1x6x6',
    name: 'ZePuzzles 1×6×6 Floppy Cube',
    shortName: '1×6×6',
    dimsLabel: '1×6×6',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(6), Y: ones(1), Z: ones(6) },
    designer: 'ZePuzzles',
    summary:
      'Large 36-piece 1×6×6 flat floppy cuboid with outer, second, and central 180° cuts along both X and Z.',
    exampleAlg: 'R2 2F2 3R2 2L2 B2',
  },
  {
    id: '1x7x7',
    name: 'ZePuzzles 1×7×7 Floppy Cube',
    shortName: '1×7×7',
    dimsLabel: '1×7×7',
    family: 'floppies',
    rule: 'domino',
    widths: { X: ones(7), Y: ones(1), Z: ones(7) },
    designer: 'ZePuzzles',
    summary:
      'Giant 49-piece 1×7×7 flat floppy cuboid featuring three independent 180° depths on every side.',
    exampleAlg: 'R2 2F2 3L2 2B2 3R2',
  },

  // ===========================================================================
  // 6. DOMINOES & FLATS (M×M×N with N < M)
  // ===========================================================================
  {
    id: '3x3x2',
    name: "3×3×2 Rubik's Domino",
    shortName: '3×3×2',
    dimsLabel: '3×3×2',
    family: 'dominoes',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(2), Z: ones(3) },
    designer: 'Ernő Rubik (1982)',
    summary:
      "The original 1982 cuboid classic: top and bottom 3×3 faces turn 90° freely while the four 3×2 sides flip 180°.",
    exampleAlg: "R2 U R2 U' R2 F2",
  },
  {
    id: '4x4x2',
    name: '4×4×2 Domino Cuboid',
    shortName: '4×4×2',
    dimsLabel: '4×4×2',
    family: 'dominoes',
    rule: 'domino',
    widths: { X: ones(4), Y: ones(2), Z: ones(4) },
    designer: 'Domino Series',
    summary: 'Wide 4×4 domino with 90° U/D turns and 180° inner and outer side cuts.',
    exampleAlg: "R2 2R2 U F2 D'",
  },
  {
    id: '4x4x2-camouflage',
    name: 'WitEden 4×4×2 Camouflage',
    shortName: '4×4×2 Camo',
    dimsLabel: '4×4×2 · 6×4×6',
    family: 'dominoes',
    rule: 'extended',
    widths: { X: [2, 1, 1, 2], Y: [2, 2], Z: [2, 1, 1, 2] },
    designer: 'WitEden (Camouflage)',
    summary:
      'Extended bandaged 4×4×2 built on a 4×4×4 core ([2,1,1,2] × [2,2] × [2,1,1,2]). Unlike a standard 4×4×2 domino, every side slice turns 90° to dramatically shape-shift and dynamically straddle-bandage inner cuts.',
    exampleAlg: "R L' 2F2 R' L U 2R",
  },
  {
    id: '4x4x3',
    name: '4×4×3 Cuboid',
    shortName: '4×4×3',
    dimsLabel: '4×4×3',
    family: 'dominoes',
    rule: 'domino',
    widths: { X: ones(4), Y: ones(3), Z: ones(4) },
    designer: 'Flat Cuboid Series',
    summary: 'Three-layer-tall 4×4 cuboid: U and D turn 90° freely while all 4×3 side slices turn 180°.',
    exampleAlg: "R2 U 2F2 D' L2",
  },
  {
    id: '5x5x3',
    name: '5×5×3 Cuboid (Shapeshifting)',
    shortName: '5×5×3',
    dimsLabel: '5×5×3 · 90°',
    family: 'dominoes',
    rule: 'brick',
    widths: { X: ones(5), Y: ones(3), Z: ones(5) },
    designer: 'Kanyon',
    summary:
      'Flat odd×odd×odd cuboid (5×5×3)! Because 5 and 3 share odd parity, every face turns 90° and 180° for dramatic shape-shifting and dynamic alignment lockouts.',
    exampleAlg: "R U F' 2L",
  },
  {
    id: '5x5x4',
    name: '5×5×4 Cuboid',
    shortName: '5×5×4',
    dimsLabel: '5×5×4',
    family: 'dominoes',
    rule: 'domino',
    widths: { X: ones(5), Y: ones(4), Z: ones(5) },
    designer: "Ayi / Calvin's",
    summary:
      'One of the largest mass-produced cuboids: 90° turns across all four 5×5 layers with 180° inner and outer turns on all four 5×4 sides.',
    exampleAlg: "R2 2F2 U 2U' L2",
  },

  // ===========================================================================
  // 7. CENTER-SHIFTED CUBOIDS (iCubes — Truncated Shape-Shifting Towers)
  // ===========================================================================
  {
    id: '2x2x3-shifted',
    name: '2×2×3 Asymmetric (Shifted)',
    shortName: '2×2×3 Shift',
    dimsLabel: '2×2×3 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(3), Z: ones(2) },
    shiftY: 1,
    coreHalf: 2,
    designer: 'WitEden (Asymmetric)',
    summary:
      'A 2×2×4 tower with its bottom layer removed (core shifted down into the bottom two layers). Quarter turns on R/L/F/B swing the top 2×2 cap onto the sides and bandage U!',
    exampleAlg: "R F' D R'",
  },
  {
    id: '2x2x5-shifted',
    name: '2×2×5 Center-Shifted',
    shortName: '2×2×5 Shift',
    dimsLabel: '2×2×5 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(5), Z: ones(2) },
    shiftY: 1,
    coreHalf: 2,
    designer: 'WitEden (2×2×5)',
    summary:
      'Center-shifted 2×2×6 with one bottom layer removed: 2×2×2 core with one cap below and two stacked caps above, unlocking full shape-shifting.',
    exampleAlg: "U 2U' R F' 2D",
  },
  {
    id: '2x2x6-shifted',
    name: 'WitEden 2×2×6 II (Shifted)',
    shortName: '2×2×6 II',
    dimsLabel: '2×2×6 · +1',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(6), Z: ones(2) },
    shiftY: 2,
    coreHalf: 2,
    designer: 'WitEden (2×2×6 II)',
    summary:
      'Center-shifted 2×2×8 with two bottom layers removed: a 2×2×2 core crowned with 3 stacked top cap layers and 1 bottom cap layer. Turning R/F 90° swings the asymmetric 3-vs-1 caps off-plane.',
    exampleAlg: "U 2U' 3U R F'",
  },
  {
    id: '2x2x7-shifted',
    name: 'WitEden 2×2×7 (Shifted)',
    shortName: '2×2×7 Shift',
    dimsLabel: '2×2×7 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(7), Z: ones(2) },
    shiftY: 1,
    coreHalf: 2,
    designer: 'WitEden (2×2×7)',
    summary:
      'Shape-shifting WitEden 2×2×7 (a 2×2×8 with one bottom layer removed): 2×2×2 core with 3 stacked top caps and 2 stacked bottom caps.',
    exampleAlg: "U 2U' 3U R F'",
  },
  {
    id: '3x3x2-camouflage',
    name: 'WitEden 3×3×2 Camouflage',
    shortName: '3×3×2 Camo',
    dimsLabel: '3×3×2 · +½',
    family: 'shifted',
    rule: 'extended',
    widths: { X: [2, 1, 2], Y: [2, 2], Z: [2, 1, 2] },
    shiftY: 1,
    designer: 'WitEden (Camouflage)',
    summary:
      'Center-shifted extended 3×3×2 built on a 3×3×3 core ([2,1,2] × [2,2] × [2,1,2] with Y shifted +½ so y = +1 aligns with the core cut). Quarter turns on R/L/F/B protrude off-plane and dynamically straddle-bandage.',
    exampleAlg: "R U' L",
  },
  {
    id: '3x3x4-icube',
    name: '3×3×4 i-Cube (Shifted)',
    shortName: '3×3×4 iCube',
    dimsLabel: '3×3×4 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(4), Z: ones(3) },
    shiftY: 1,
    coreHalf: 3,
    designer: "Calvin's Puzzle (i-Cube)",
    summary:
      'A shape-shifting 3×3×5 with its bottom cap removed: a 3×3×3 core plus a single top 3×3 cap layer. Turning R/L/F/B 90° offsets the cap and bandages U.',
    exampleAlg: "R F' 2U R'",
  },
  {
    id: '3x3x5-shifted',
    name: '3×3×5 II (2-Layer Shifted)',
    shortName: '3×3×5 II',
    dimsLabel: '3×3×5 · +1',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    shiftY: 2,
    coreHalf: 3,
    designer: 'WitEden (3×3×5 II)',
    summary:
      'A 3×3×7 with two bottom layers chopped off! The 3×3×3 core sits at the very bottom with two stacked cap layers on top, shifting both caps together on 90° side turns.',
    exampleAlg: "U 2U' R F' R'",
  },
  {
    id: '3x3x6-shifted',
    name: '3×3×6 II (Center-Shifted)',
    shortName: '3×3×6 II',
    dimsLabel: '3×3×6 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(6), Z: ones(3) },
    shiftY: 1,
    coreHalf: 3,
    designer: 'WitEden (3×3×6 II)',
    summary:
      'A 3×3×7 with one bottom layer removed: 3×3×3 core with one bottom cap and two top caps, enabling asymmetric shape-shifting on a 6-layer 3×3.',
    exampleAlg: "U 2U' R F' 3U",
  },
  {
    id: '4x4x5-crazybad',
    name: '4×4×5 CrazyBad (Shifted)',
    shortName: '4×4×5 CB',
    dimsLabel: '4×4×5 · +½',
    family: 'shifted',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(5), Z: ones(4) },
    shiftY: 1,
    coreHalf: 4,
    designer: "Dan Fast / Calvin's",
    summary:
      'Center-shifted TomZ 4×4×6 with the bottom layer truncated: a 4×4×4 core topped by an orange 5th cap layer that swings off the plane on 90° turns and bandages U/2U.',
    palette: 'crazybad',
    exampleAlg: 'R2 D R2 D2 F2 D R2 U',
  },

  // ===========================================================================
  // 8. 3×3×5 MULTI-CAP EXTENSIONS & CUBE4YOU ROADBLOCK SERIES
  // ===========================================================================
  {
    id: '3x3x5-roadblock-v1',
    name: 'Cube4You Roadblock 3×3×5 V1',
    shortName: 'RB 3×3×5 V1',
    dimsLabel: '3×3×5 RB1 · 6×6×6',
    family: 'extensions',
    rule: 'extended',
    widths: { X: [2, 2, 2], Y: [1, 1, 2, 1, 1], Z: [2, 2, 2] },
    splitStyle: 'roadblock-v1',
    designer: 'Cube4You (Roadblock)',
    summary:
      'Cubic 3×3×5 with 4 fused top (U) edges that initially roadblock the U slice! Move the 4 split bottom (D) edges up to +Y (e.g. R2 L2 F2 B2) to unlock U, or mix fused and split edges for intricate dynamic bandaging.',
    exampleAlg: "D R2 L2 F2 B2 U 2U'",
  },
  {
    id: '3x3x5-roadblock-v2',
    name: 'Cube4You Roadblock 3×3×5 V2',
    shortName: 'RB 3×3×5 V2',
    dimsLabel: '3×3×5 RB2 · 6×6×6',
    family: 'extensions',
    rule: 'extended',
    widths: { X: [2, 2, 2], Y: [1, 1, 2, 1, 1], Z: [2, 2, 2] },
    splitStyle: 'roadblock-v2',
    designer: 'Cube4You (Roadblock)',
    summary:
      'Cubic 3×3×5 where ALL 12 edges are split: the 8 U/D edges split along Y, while the 4 equatorial middle edges split perpendicular to Y in C4 pinwheel symmetry (FR/BL along Z; BR/FL along X) so 90° side turns both free and roadblock thin layers.',
    exampleAlg: "R' 2U' R' 2U' R' 2U R 2U R U",
  },
  {
    id: '3x3x7-roadblock-v1',
    name: 'Cube4You Roadblock 3×3×7 V1',
    shortName: 'RB 3×3×7 V1',
    dimsLabel: '3×3×7 RB1 · 9×9×9',
    family: 'extensions',
    rule: 'extended',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 3, 1, 1, 1], Z: [3, 3, 3] },
    splitStyle: 'roadblock-v1',
    designer: 'Cube4You (Roadblock)',
    summary:
      'Cubic 3×3×7 whose 4 top (U) edges are fused into solid 3×3×3 blocks, roadblocking both U and 2U at solved state while D and 2D turn freely until split edges are swapped up to +Y.',
    exampleAlg: "D 2D' R2 L2 F2 B2 U 2U'",
  },
  {
    id: '3x3x7-roadblock-v2',
    name: 'Cube4You Roadblock 3×3×7 V2',
    shortName: 'RB 3×3×7 V2',
    dimsLabel: '3×3×7 RB2 · 9×9×9',
    family: 'extensions',
    rule: 'extended',
    widths: { X: [3, 3, 3], Y: [1, 1, 1, 3, 1, 1, 1], Z: [3, 3, 3] },
    splitStyle: 'roadblock-v2',
    designer: 'Cube4You (Roadblock)',
    summary:
      'Cubic 3×3×7 with all 12 edges triple-split: the 8 U/D edges split along Y and the 4 equatorial middle edges split in C4 pinwheel symmetry (FR/BL along Z; BR/FL along X), enabling all 12 edges to interchange.',
    exampleAlg: "R' 3U' R' 3U' R' 3U R 3U R U 2U'",
  },
  {
    id: '3x3x5-l-cube',
    name: "Calvin's 3×3×5 L-Cube",
    shortName: 'L-Cube',
    dimsLabel: '3×3×5 · 2-Cap L',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(4), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'R'],
    designer: "Calvin's Puzzle / Aleh & Evgeniy",
    summary:
      '3×3×3 core with two adjacent 3×3×1 caps on U and R, forming an asymmetric L-shaped profile. Turning F 90° shifts U cap pieces directly onto R where the R cap cut stays unlocked to mix both caps!',
    exampleAlg: "2R D F' L 2U'",
  },
  {
    id: '3x3x5-t-cube',
    name: "Calvin's 3×3×5 T-Cube",
    shortName: 'T-Cube',
    dimsLabel: '3×3×5 · 3-Cap T',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(4), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['R', 'L', 'D'],
    designer: "Calvin's Puzzle / Aleh & Evgeniy",
    summary:
      '3×3×3 core with three coplanar 3×3×1 caps on R, L, and D, creating a bold T-shaped silhouette with dramatic shape-shifting and dynamic cap bandaging.',
    exampleAlg: "F 2R U' 2L B 2D",
  },
  {
    id: '3x3x5-trio',
    name: "Calvin's 3×3×5 Trio Cube",
    shortName: 'Trio Cube',
    dimsLabel: '3×3×5 · 3-Cap Trio',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(4), Z: ones(4) },
    coreHalf: 3,
    capFaces: ['U', 'R', 'F'],
    designer: "Calvin's Puzzle / Aleh & Evgeniy",
    summary:
      '3×3×3 core with three mutually adjacent 3×3×1 caps meeting around the URF corner (U, R, and F). Turning core slices transfers strips among all three caps and bandages incomplete arms.',
    exampleAlg: "2F 2R 2U' L 2R' B",
  },
  {
    id: '3x3x5-crossoid',
    name: "Calvin's 3×3×5 Crossoid (X-Cube)",
    shortName: 'Crossoid',
    dimsLabel: '3×3×5 · 4-Cap X',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(5), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'D', 'R', 'L'],
    designer: "Calvin's Puzzle / Evgeniy Grigoriev",
    summary:
      'Iconic 4-arm planar cross (X-Cube / Crossoid): a 3×3×3 core with 3×3×1 caps on U, D, R, and L and flat F/B faces. Turning F/B keeps all four caps unlocked to mix across arms, while 2R/2U grow wings out of the flat faces!',
    exampleAlg: "F 2R 2U' 2L B 2D",
  },
  {
    id: '3x3x5-temple',
    name: "Calvin's 3×3×5 Temple Cube",
    shortName: 'Temple Cube',
    dimsLabel: '3×3×5 · 5-Cap',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(5), Z: ones(4) },
    coreHalf: 3,
    capFaces: ['U', 'D', 'R', 'L', 'B'],
    designer: "Calvin's Puzzle / Aleh & Evgeniy",
    summary:
      'Five-cap 3×3×5 extension: 3×3×1 caps on U, D, R, L, and B leaving only the flat 5×5 front face (F) uncapped. Any 90° turn on 2R/2L/2U/2D sweeps the missing cap across the puzzle to shape-shift and bandage.',
    exampleAlg: "2B U R' 2R F'",
  },
  {
    id: '3x3x5-cross',
    name: "Calvin's 3×3×5 Cross Cube",
    shortName: 'Cross Cube',
    dimsLabel: '3×3×5 · 6-Cap',
    family: 'extensions',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(5), Z: ones(5) },
    coreHalf: 3,
    capFaces: ['U', 'D', 'R', 'L', 'F', 'B'],
    designer: "Calvin's Puzzle / Tony Fisher & Evgeniy",
    summary:
      'Full 6-arm 3D Cross Cube: a 3×3×3 core extended with 3×3×1 caps on all six faces (80 pieces, 126 stickers). Core turns exchange cap strips smoothly across all six arms while every outer cap remains free to spin!',
    exampleAlg: "2R U 2F' R 2U' F",
  },
  // ===========================================================================
  // SUPER CUBOIDS: circles in the faces (WitEden, Calvin's) and framed stickers (TomZ). See docs/super-cuboids.md.
  // ===========================================================================
  {
    id: '2x2x4-super',
    name: 'WitEden Super 2×2×4',
    shortName: 'Super 2×2×4',
    dimsLabel: '2×2×4 · circles',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(2), Y: ones(4), Z: ones(2) },
    coreHalf: 2,
    circles: { style: 'stem', rho: STEM_RHO, faces: { U: 0, D: 0 } },
    designer: 'WitEden',
    summary:
      'A shape-shifting 2×2×4 with a circle in both ends. A quarter of the circle is the top of the inner cubie below it, so the caps turn round the circle and the circle shows where the 2×2×2 core is.',
    exampleAlg: "U R2 D' R 2U'",
  },
  {
    id: '3x3x3-super',
    name: 'WitEden Super 3×3×3',
    shortName: 'Super 3×3×3',
    dimsLabel: '3×3×3 · circles',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(3), Z: ones(3) },
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0, D: 0 } },
    designer: 'WitEden (2011)',
    summary:
      'A 3×3×3 with a circle in the white and the yellow face. The circles are held by the core: the top layer turns round its circle, and only the middle layer takes the circles along. Whole pieces that come up from the sides jam it.',
    exampleAlg: "U R2 U' R2 D",
  },
  {
    id: '3x3x4-super',
    name: 'WitEden Super 3×3×4',
    shortName: 'Super 3×3×4',
    dimsLabel: '3×3×4 · circles',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(4), Z: ones(3) },
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0, D: 0 } },
    // 0.75 fits both shop photographs best, so four layers are as high as three cubies are wide.
    layerHeight: 0.75,
    designer: 'WitEden (2011)',
    summary:
      'A 3×3×4 with a circle in both square ends. Both circles stay with the core when the end layer turns round them, and the half turns of the sides mix the pieces of both. Its layers are three quarters of a cubie thick, so the whole puzzle is a cube.',
    exampleAlg: "U R2 D' F2 2U",
  },
  {
    id: '3x3x4-super-01',
    name: 'WitEden Super 3×3×4 :01',
    shortName: 'Super 3×3×4 :01',
    dimsLabel: '3×3×4 · circles :01',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(4), Z: ones(3) },
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 1, D: 0 } },
    designer: 'WitEden',
    summary:
      'The white circle is of type 1 and turns with its layer. The yellow one is of type 0 and stays with the core. The type belongs to the centre piece, so a flipped middle slab carries it to the other end.',
    exampleAlg: "U R2 D' F2 2U",
  },
  {
    id: '3x3x5-super-i',
    name: 'WitEden Super 3×3×5 I',
    shortName: 'Super 3×3×5 I',
    dimsLabel: '3×3×5 · circle, +½',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    shiftY: -1,
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0 } },
    designer: 'WitEden',
    summary:
      'A Super 3×3×6 with the end layer on one side left out: a white circle of type 0, a plain yellow end, and an axis half a cubie off the middle. A half turn of a side slab makes it stick out by one cubie.',
    exampleAlg: "U F2 D R2 D'",
  },
  {
    id: '3x3x5-super-ii',
    name: 'WitEden Super 3×3×5 II',
    shortName: 'Super 3×3×5 II',
    dimsLabel: '3×3×5 · circle, +½',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    shiftY: -1,
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 1 } },
    designer: 'WitEden',
    summary:
      'The Super 3×3×5 I with a circle of type 1: it turns with the ring, so whole pieces under it do not jam the white layer.',
    exampleAlg: "U R2 U F2 D'",
  },
  {
    id: '3x3x5-super-00',
    name: 'WitEden Super 3×3×5 :00',
    shortName: 'Super 3×3×5 :00',
    dimsLabel: '3×3×5 · circles :00, +½',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    shiftY: 1,
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0, D: 0 } },
    designer: 'WitEden',
    summary:
      'Circles in both ends, both of type 0, and an axis half a cubie off the middle. A half turn puts a white column on top of the yellow end, where its pieces stand on the same round track as the yellow ones.',
    exampleAlg: "U R2 D+ F2 D'",
  },
  {
    id: '3x3x5-super-01',
    name: 'WitEden Super 3×3×5 :01',
    shortName: 'Super 3×3×5 :01',
    dimsLabel: '3×3×5 · circles :01, +½',
    family: 'super',
    rule: 'domino',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    shiftY: 1,
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0, D: 1 } },
    designer: 'WitEden',
    summary:
      'As the :00, but the yellow circle is of type 1. Turning a white column that stands on the yellow end takes the whole yellow circle along and leaves the yellow ring behind.',
    exampleAlg: "U R2 D+ F2 D'",
  },
  {
    id: '3x3x6-super',
    name: 'WitEden Super 3×3×6',
    shortName: 'Super 3×3×6',
    dimsLabel: '3×3×6 · circles, +½',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(6), Z: ones(3) },
    shiftY: 1,
    coreHalf: 3,
    circles: { style: 'locked', rho: WITEDEN_RHO, faces: { U: 0, D: 0 } },
    designer: 'WitEden',
    summary:
      'A centre-shifted 3×3×7 with one end layer left out and a circle in both ends. The sides turn 90° too, so it changes shape: its box shows it as a bar with two arms.',
    exampleAlg: "U 2U' R2 D+ F2",
  },
  {
    id: '3x3x5-super-cuboid',
    name: "Calvin's Super 3×3×5 Cuboid",
    shortName: 'Super 3×3×5',
    dimsLabel: '3×3×5 · 4 circles',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'D'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { R: 1, L: 1, F: 1, B: 1 }, innerStickers: true },
    palette: 'crazybad',
    designer: "Calvin's Puzzle",
    summary:
      'A 3×3×3 with a cap on two faces and a circle on the other four. A circle is a cap whose height has been cut off: it turns by itself, and a cap that lands on it turns with it, so nothing ever locks up.',
    exampleAlg: "R U Fo R' F2",
  },
  {
    id: '3x3x4-super-icube',
    name: "Calvin's Super 3×3×4 i-Cube",
    shortName: 'Super i-Cube',
    dimsLabel: '3×3×4 · 5 circles',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(4), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { D: 1, R: 1, L: 1, F: 1, B: 1 }, innerStickers: true },
    palette: 'crazybad',
    designer: "Calvin's Puzzle",
    summary:
      'One cap and five circles round a 3×3×3. The cap has nine pieces like every circle, and they change places freely.',
    exampleAlg: "R U Do F' Ro",
  },
  {
    id: '3x3x5-super-semi',
    name: "Calvin's Semi-Super 3×3×5",
    shortName: 'Semi-Super 3×3×5',
    dimsLabel: '3×3×5 · 2 circles',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(3), Y: ones(5), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'D'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { F: 1, R: 1 } },
    palette: 'crazybad',
    designer: "Calvin's Puzzle",
    summary:
      'Circles on two adjacent faces only. The other two sides have whole pieces, and where one of those comes to lie in a circle or under a cap, that layer is locked.',
    exampleAlg: 'Fo U2 F Ro\'',
  },
  {
    id: '3x3x5-super-l-cube',
    name: "Calvin's Super 3×3×5 L-Cube",
    shortName: 'Super L-Cube',
    dimsLabel: '3×3×5 · 4 circles, L',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(4), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'R'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { D: 1, L: 1, F: 1, B: 1 }, innerStickers: true },
    palette: 'l-cube',
    designer: "Calvin's Puzzle",
    summary:
      'The L-Cube, two caps on adjacent faces, with a circle on each of the four faces without a cap.',
    exampleAlg: "F U Do L' Bo",
  },
  {
    id: '3x3x5-super-t-cube',
    name: "Calvin's Super 3×3×5 T-Cube",
    shortName: 'Super T-Cube',
    dimsLabel: '3×3×5 · 3 circles, T',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(4), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['R', 'L', 'D'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { U: 1, F: 1, B: 1 }, innerStickers: true },
    palette: 't-cube',
    designer: "Calvin's Puzzle",
    summary:
      'The T-Cube, three caps in a T, with a circle on each of the three other faces.',
    exampleAlg: "F R Uo B' L",
  },
  {
    id: '3x3x5-super-trio',
    name: "Calvin's Super 3×3×5 Trio-Cube",
    shortName: 'Super Trio',
    dimsLabel: '3×3×5 · 3 circles, trio',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(4), Z: ones(4) },
    coreHalf: 3,
    // The three caps are at the back so that one of the circles faces the viewer.
    capFaces: ['U', 'R', 'B'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { D: 1, L: 1, F: 1 }, innerStickers: true },
    palette: 'trio',
    designer: "Calvin's Puzzle",
    summary:
      'Three caps round one corner and three circles round the opposite one.',
    exampleAlg: "F U Do L' Fo",
  },
  {
    id: '3x3x5-super-crossoid',
    name: "Calvin's Super 3×3×5 Crossoid",
    shortName: 'Super Crossoid',
    dimsLabel: '3×3×5 · 2 circles, cross',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(5), Z: ones(3) },
    coreHalf: 3,
    capFaces: ['U', 'D', 'R', 'L'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { F: 1, B: 1 }, innerStickers: true },
    palette: 'crossoid',
    designer: "Calvin's Puzzle",
    summary:
      'Four caps in a flat cross, with a circle in front and one behind.',
    exampleAlg: "F U Fo B' R",
  },
  {
    id: '3x3x5-super-temple',
    name: "Calvin's Super 3×3×5 Temple Cube",
    shortName: 'Super Temple',
    dimsLabel: '3×3×5 · 1 circle, temple',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(5), Y: ones(5), Z: ones(4) },
    coreHalf: 3,
    capFaces: ['U', 'D', 'R', 'L', 'B'],
    circles: { style: 'free', rho: CALVIN_RHO, faces: { F: 1 }, innerStickers: true },
    palette: 'crossoid',
    designer: "Calvin's Puzzle",
    summary:
      'Five caps and a single circle, on the face that has no cap.',
    exampleAlg: "F U Fo 2B' R",
  },
  {
    id: '4x4x6-super',
    name: 'TomZ Super 4×4×6',
    shortName: 'Super 4×4×6',
    dimsLabel: '4×4×6 · framed',
    family: 'super',
    rule: 'tower',
    widths: { X: ones(4), Y: ones(6), Z: ones(4) },
    coreHalf: 4,
    framed: true,
    palette: 'tomz',
    designer: "Tom van der Zanden / Calvin's",
    summary:
      'The 4×4×6 with strips in the colours of the neighbouring faces on every sticker. They show which way every centre is turned and which part of the face it belongs to.',
    exampleAlg: "U R2 D' R 2U'",
  },
];

export const DEFAULT_CUBOID_ID = '3x5x7-extended';

export const CUBOID_BY_ID: ReadonlyMap<string, CuboidSpec> = new Map(CUBOID_CATALOG.map((c) => [c.id, c]));

export function getCuboidSpec(id: string | null | undefined): CuboidSpec {
  if (id) {
    const found = CUBOID_BY_ID.get(id);
    if (found) return found;
  }
  return CUBOID_BY_ID.get(DEFAULT_CUBOID_ID)!;
}
