import { C1_LIM4, C3_LIM4, D1_OSKAR, D_IN_PLUS, D_OCTA_30, D_OUT_PLUS, type FaceId, OCTA_PLAY, SON_B, SQRT2, T1_30, T2_30, T3_30, T_LIM4, ULTIMATE_COLORS } from './config';
import { type OctaShape } from './octaPieces';
import { SM_D, SM_OUT } from './sonmumPieces';

export type MixupFamily = 'oskar' | 'edge-split' | 'plus' | '30deg' | 'limcube4v4' | 'limcube-master' | 'sonmum' | 'sonmum-v1' | 'sonmum4-v2' | 'sonmum4-v3' | 'sonmum-hybrid' | 'octahedral' | 'icosahedral';

export type MixupId =
  | '3x3-mixup'
  | '3x3x4-mixup'
  | '4x4x3-mixup'
  | '4x4-mixup'
  | '3x3-mixup-edge-split'
  | '3x3x4-mixup-edge-split'
  | '4x4x3-mixup-edge-split'
  | '4x4-mixup-edge-split'
  | '3x3-mixup-plus'
  | 'witeden-wormhole-i'
  | '3x3x4-mixup-plus'
  | '4x4x3-mixup-plus'
  | '4x4-mixup-plus'
  | '3x3-mixup-30deg'
  | 'limcube-4x4-mixup-i'
  | 'limcube-4x4-mixup-ii'
  | 'limcube-4x4-mixup-iv'
  | 'limcube-3x3-mixup-ultimate'
  | 'limcube-master-mixup-0'
  | 'limcube-master-mixup-i'
  | 'limcube-master-mixup-ii'
  | 'limcube-master-mixup-iii'
  | 'limcube-master-mixup-vii'
  | '3x3-son-mum-v1'
  | 'son-mum-v2'
  | '4x4-son-mum-v1'
  | '4x4-son-mum-v2'

  | '4x4-son-mum-v3'
  | 'son-mum-hybrid'
  | 'octahedral-mixup-1'
  | 'octahedral-mixup-1-plus'
  | 'octahedral-mixup-2'
  | 'mike-armbrust-octahedral-mixup'
  | 'octahedral-mixup-3'
  | 'octahedral-mixup-4'
  | 'octahedral-mixup-30deg'
  | 'icosahedral-mixup';

export const DEFAULT_MIXUP_ID: MixupId = '3x3-mixup';

export interface MixupFamilyInfo {
  readonly id: MixupFamily;
  readonly label: string;
}

export const MIXUP_FAMILIES: readonly MixupFamilyInfo[] = [
  { id: 'oskar', label: 'Oskar Mixup' },
  { id: 'edge-split', label: 'Edge-Split' },
  { id: 'plus', label: 'Mixup Plus' },
  { id: '30deg', label: '30° Mixup' },
  { id: 'limcube4v4', label: 'LimCube Mixup' },
  { id: 'limcube-master', label: 'LimCube Master Mixup' },
  { id: 'sonmum-v1', label: 'Son-Mum V1' },
  { id: 'sonmum', label: 'Son-Mum V2' },
  { id: 'sonmum4-v2', label: 'Son-Mum V2' },
  { id: 'sonmum4-v3', label: 'Son-Mum V3' },
  { id: 'sonmum-hybrid', label: 'Son-Mum Hybrid' },
  { id: 'octahedral', label: 'Octahedral Mixup' },
  { id: 'icosahedral', label: 'Icosahedral Mixup' },
];

export interface MixupSpec {
  readonly id: MixupId;
  readonly name: string;
  readonly shortName: string;
  readonly family: MixupFamily;
  /** Layer counts along [X, Y, Z] axes; Y is vertical (U/D faces show X × Z). */
  readonly layers: readonly [3 | 4, 3 | 4, 3 | 4];
  /** Primary inner-outer slice plane in [-1, 1] cube coordinates. */
  readonly tCut: number;
  /** Secondary edge split plane (D_OUT_PLUS) for Mixup Plus; undefined otherwise. */
  readonly tOut?: number;
  /** Third cut planes (T2, T3) for 30° Mixup; undefined otherwise. */
  readonly tMid30?: readonly [number, number];
  /** Whether 2-color edges are split along their 45° bevel diagonal. */
  readonly edgeSplit: boolean;
  /** Middle-slice single turn angle in degrees (45° or 30°). */
  readonly middleStepDeg: 45 | 30;
  readonly subtitle: string;
  readonly summary: string;
  readonly expectedPieces: number;
  readonly expectedStickers: number;
  /** Convex solids when a rigid piece is built from several (Son-Mum wings); defaults to `expectedPieces`. */
  readonly expectedParts?: number;
  /** Straddle clearance in cube units: a piece may cross a slab plane by up to this much (plastic slack, tapers). */
  readonly straddleTol?: number;
  /** Inner edge caps are open shells; their colour is on the floor of the opening. */
  readonly hollow?: boolean;
  /** Octahedral Mixups: the outer solid and the mechanism inside it. */
  readonly octa?: OctaShape;
  /** Octahedral Mixups: how deep pieces may rub during a turn before it counts as blocked, in cube units. */
  readonly play?: number;
  /** Sticker colours of the faces where the real puzzle does not wear the usual six. */
  readonly faceColors?: Readonly<Record<FaceId, number>>;
  /** Maker line for the library card and panel (defaults to WitEden · Oskar). */
  readonly credit?: string;
}

export const MIXUP_CATALOG: readonly MixupSpec[] = [
  // 1. WitEden & Oskar Mixup Series (45°)
  {
    id: '3x3-mixup',
    name: 'WitEden & Oskar 3x3 Mixup Cube',
    shortName: '3x3 Mixup',
    family: 'oskar',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '45° middle slices swap centers & edges',
    summary:
      'Original Oskar van Deventer & WitEden 3x3x3 Mixup Cube. Cuts sit at sqrt(2) - 1 (~0.414) so 45° E/M/S turns exchange centers with edges and trigger deep bandaging.',
    expectedPieces: 26,
    expectedStickers: 54,
  },
  {
    id: '3x3x4-mixup',
    name: 'WitEden 3x3x4 Mixup Cube',
    shortName: '3x3x4 Mixup',
    family: 'oskar',
    layers: [3, 4, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '4 split middle equator slices, cubic profile',
    summary:
      'WitEden 3x3x4 Mixup with two independent 45° middle Y layers (Eu/Ed) and 90° half-cube turns (Uw/Dw).',
    expectedPieces: 34,
    expectedStickers: 66,
  },
  {
    id: '4x4x3-mixup',
    name: 'WitEden 4x4x3 Mixup Cube',
    shortName: '4x4x3 Mixup',
    family: 'oskar',
    layers: [4, 3, 4],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: 'Two 4-layer axes, one 3-layer axis',
    summary:
      'WitEden 4x4x3 Mixup with 4x4 U/D faces and 4x3 side faces in an overall cubic 66 mm silhouette.',
    expectedPieces: 44,
    expectedStickers: 80,
  },
  {
    id: '4x4-mixup',
    name: 'WitEden 4x4 Mixup Cube',
    shortName: '4x4 Mixup',
    family: 'oskar',
    layers: [4, 4, 4],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '4 layers per axis + 45° middle slice turns',
    summary:
      'WitEden 4x4x4 Mixup Cube: 56 solid pieces. Unsplit 2-color edges bandage the 0-plane half-turns when rotated into center slots.',
    expectedPieces: 56,
    expectedStickers: 96,
  },

  // 2. WitEden Mixup Edge-Split / Edge-Rebuilt Series (45° + Diagonal Split Edges)
  {
    id: '3x3-mixup-edge-split',
    name: 'WitEden 3x3 Mixup Edge-Split',
    shortName: '3x3 Edge-Split',
    family: 'edge-split',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: true,
    middleStepDeg: 45,
    subtitle: 'Diagonal 45° rebuilt edge architecture',
    summary:
      'WitEden 3x3x3 Mixup Edge-Rebuilt / Edge-Split edition with every edge divided into two triangular-prism halves along its 45° bevel.',
    expectedPieces: 38,
    expectedStickers: 54,
  },
  {
    id: '3x3x4-mixup-edge-split',
    name: 'WitEden 3x3x4 Mixup Edge-Split',
    shortName: '3x3x4 Edge-Split',
    family: 'edge-split',
    layers: [3, 4, 3],
    tCut: D1_OSKAR,
    edgeSplit: true,
    middleStepDeg: 45,
    subtitle: 'Split edges align cleanly with Y=0 equator',
    summary:
      'WitEden 3x3x4 Edge-Split Mixup: vertical edges can split along their 45° seam when rotated into center orbits and cut across Y=0.',
    expectedPieces: 50,
    expectedStickers: 66,
  },
  {
    id: '4x4x3-mixup-edge-split',
    name: 'WitEden 4x4x3 Mixup Edge-Split',
    shortName: '4x4x3 Edge-Split',
    family: 'edge-split',
    layers: [4, 3, 4],
    tCut: D1_OSKAR,
    edgeSplit: true,
    middleStepDeg: 45,
    subtitle: '4x4 U/D axes with 45° split-edge separation',
    summary:
      'WitEden 4x4x3 Edge-Split Mixup combining dual 4-layer X/Z axes with separated triangular-prism edge halves.',
    expectedPieces: 64,
    expectedStickers: 80,
  },
  {
    id: '4x4-mixup-edge-split',
    name: 'WitEden 4x4 Mixup Edge-Split',
    shortName: '4x4 Edge-Split',
    family: 'edge-split',
    layers: [4, 4, 4],
    tCut: D1_OSKAR,
    edgeSplit: true,
    middleStepDeg: 45,
    subtitle: 'Edges split across all three 0-planes',
    summary:
      'WitEden 4x4x4 Edge-Split Mixup: unlike the original 4x4 Mixup, diagonal edge seams match the x=0, y=0, and z=0 slice planes after 45° turns.',
    expectedPieces: 80,
    expectedStickers: 96,
  },

  // 3. WitEden Mixup Plus Series (45° + Outer/Inner Edge Bands)
  {
    id: '3x3-mixup-plus',
    name: 'WitEden 3x3 Mixup Plus Cube',
    shortName: '3x3 Plus',
    family: 'plus',
    layers: [3, 3, 3],
    tCut: D_IN_PLUS,
    tOut: D_OUT_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '78 stickers: split outer wedges + inner edge caps',
    summary:
      'WitEden 3x3x3 Mixup Plus with secondary edge cut D_out = (1+sqrt(2))/(1+2*sqrt(2)), freeing two 1-color inner edge caps per outer edge.',
    expectedPieces: 50,
    expectedStickers: 78,
  },
  {
    id: 'witeden-wormhole-i',
    name: 'WitEden Wormhole I',
    shortName: 'Wormhole I',
    family: 'plus',
    layers: [3, 3, 3],
    tCut: D_IN_PLUS,
    tOut: D_OUT_PLUS,
    edgeSplit: false,
    hollow: true,
    middleStepDeg: 45,
    credit: 'WitEden · Mixup Plus mechanism',
    subtitle: 'A 3x3 with four openings on every face, coloured inside',
    summary:
      'The 3x3x3 Mixup Plus with its 24 inner edge caps hollowed out: four openings on every face show the colours of the pieces inside. It scrambles like a 3x3x3; turning a middle layer by 45° takes the inner pieces away from their edges.',
    expectedPieces: 50,
    expectedStickers: 78,
  },
  {
    id: '3x3x4-mixup-plus',
    name: 'WitEden 3x3x4 Mixup Plus Cube',
    shortName: '3x3x4 Plus',
    family: 'plus',
    layers: [3, 4, 3],
    tCut: D_IN_PLUS,
    tOut: D_OUT_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '98 stickers with split Y middle band',
    summary:
      'WitEden 3x3x4 Mixup Plus with 13-sticker U/D faces, 18-sticker sides, and independent inner Y-band turns.',
    expectedPieces: 66,
    expectedStickers: 98,
  },
  {
    id: '4x4x3-mixup-plus',
    name: 'WitEden 4x4x3 Mixup Plus Cube',
    shortName: '4x4x3 Plus',
    family: 'plus',
    layers: [4, 3, 4],
    tCut: D_IN_PLUS,
    tOut: D_OUT_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '120 stickers across 4x4 U/D and 4x3 sides',
    summary:
      'WitEden 4x4x3 Mixup Plus: 24-sticker U/D faces and 18-sticker side faces inside a true cubic body.',
    expectedPieces: 84,
    expectedStickers: 120,
  },
  {
    id: '4x4-mixup-plus',
    name: 'WitEden 4x4 Mixup Plus Cube',
    shortName: '4x4 Plus',
    family: 'plus',
    layers: [4, 4, 4],
    tCut: D_IN_PLUS,
    tOut: D_OUT_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '144 stickers: 4x4 Plus bands on all axes',
    summary:
      'WitEden 4x4x4 Mixup Plus featuring 104 independently moving pieces and 24 stickers per face.',
    expectedPieces: 104,
    expectedStickers: 144,
  },

  // 4. WitEden 30° Mixup Series
  {
    id: '3x3-mixup-30deg',
    name: 'WitEden 3x3 30° Mixup Cube',
    shortName: '30° Mixup',
    family: '30deg',
    layers: [3, 3, 3],
    tCut: T1_30,
    tMid30: [T2_30, T3_30],
    edgeSplit: true,
    middleStepDeg: 30,
    subtitle: '30°/60° middle slice turns, 102 stickers',
    summary:
      'WitEden 30° Mixup Cube with stepped cuts at T1=(sqrt(3)-1)/4, T2=2*T1, and T3=(1+2*T1)/sqrt(3), allowing 30° and 60° E/M/S middle turns.',
    expectedPieces: 86,
    expectedStickers: 102,
  },

  // 4b. LimCube 4x4 Mixup I, II & IV (30° 4-layer Mixups)
  {
    id: 'limcube-4x4-mixup-i',
    name: 'LimCube 4x4 Mixup I',
    shortName: '4x4 Mixup I',
    family: 'limcube4v4',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup, 200 pieces & 240 stickers',
    summary:
      'FangShi LimCube 4x4 Mixup I (Master Mixup Type 1, designer Guan Yang, 2015): 4-layer 30° mixup with cuts at T=3*sqrt(3)-5 (~0.196). All 21 slices start free: every face carries a 2x2 center, four 2x4 X-center arms, and 24 two-colored outer edges (200 pieces, 240 stickers, 36 per ring).',
    expectedPieces: 200,
    expectedStickers: 240,
    credit: 'LimCube · FangShi',
  },
  {
    id: 'limcube-4x4-mixup-iv',
    name: 'LimCube 4x4 Mixup IV',
    shortName: '4x4 Mixup IV',
    family: 'limcube4v4',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: true,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup, partially bandaged centres & arms',
    summary:
      'FangShi LimCube 4x4 Mixup IV (Master Mixup IV): 4-layer 30° mixup with cuts at T=3*sqrt(3)-5 (~0.196). U and D carry 2x2 centers while F/B/R/L centers split at y=0, and every face pairs two 1x4 (2x1 bar) arms with two 2x4 (1x1) arms (162 pieces, 178 stickers).',
    expectedPieces: 162,
    expectedStickers: 178,
    credit: 'LimCube · FangShi',
  },
  {
    id: 'limcube-4x4-mixup-ii',
    name: 'LimCube 4x4 Mixup II',
    shortName: '4x4 Mixup II',
    family: 'limcube4v4',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: true,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup, fully bandaged 2x2 centers',
    summary:
      'FangShi LimCube 4x4 Mixup II (Master Mixup II): 4-layer 30° mixup with cuts at T=3*sqrt(3)-5 (~0.196). All 6 centers are fused 2x2 blocks that bandage the 0-planes until shifted off-axis, while every face carries four 2x4 (1x1) cross arms (206 pieces, 222 stickers).',
    expectedPieces: 206,
    expectedStickers: 222,
    credit: 'LimCube · FangShi',
  },
  // LimCube 3x3 Mixup Ultimate (docs/limcube-3x3-mixup-ultimate.md)
  {
    id: 'limcube-3x3-mixup-ultimate',
    name: 'LimCube 3x3 Mixup Ultimate',
    shortName: '3x3 Mixup Ultimate',
    family: 'limcube-master',
    layers: [3, 3, 3],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '30° middle layers, 24 pieces round every ring',
    summary:
      'Guan Yang\'s 3x3 Mixup whose middle layers stop every 30° instead of every 45°. Each turn drops big edge blocks into the centre slots and two-coloured edge strips between them, so the cube leaves its shape at once.',
    expectedPieces: 74,
    expectedStickers: 102,
    faceColors: ULTIMATE_COLORS,
    credit: 'LimCube · Guan Yang',
  },

  // LimCube Master Mixup 0, I, II, III and VII (docs/limcube-master-mixup.md)
  {
    id: 'limcube-master-mixup-0',
    name: 'LimCube Master Mixup 0',
    shortName: 'Master Mixup 0',
    family: 'limcube-master',
    layers: [3, 3, 3],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '3-layer 30° mixup with one-piece centres and arms',
    summary:
      'The 3-layer Master Mixup: every centre, wing, inner edge and outer edge is one piece. A 30° turn of a middle layer drops an inner edge into each centre slot, so centres and edges trade places.',
    expectedPieces: 74,
    expectedStickers: 102,
    credit: 'LimCube · Guan Yang',
  },
  {
    id: 'limcube-master-mixup-i',
    name: 'LimCube Master Mixup I',
    shortName: 'Master Mixup I',
    family: 'limcube-master',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup, cut into the most pieces',
    summary:
      'The Master Mixup with nothing glued together: each face has four centre pieces and four arms of six small pieces. On the solved cube every layer can turn.',
    expectedPieces: 200,
    expectedStickers: 240,
    credit: 'LimCube · Guan Yang',
  },
  {
    id: 'limcube-master-mixup-ii',
    name: 'LimCube Master Mixup II',
    shortName: 'Master Mixup II',
    family: 'limcube-master',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup with solid centres',
    summary:
      'Master Mixup I with each centre in one piece. A centre lies across two middle planes, so the layers next to it stay locked until 30° turns move it out of the way.',
    expectedPieces: 182,
    expectedStickers: 222,
    credit: 'LimCube · Guan Yang',
  },
  {
    id: 'limcube-master-mixup-iii',
    name: 'LimCube Master Mixup III',
    shortName: 'Master Mixup III',
    family: 'limcube-master',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup with inner-edge bars',
    summary:
      'Master Mixup I with each pair of inner-edge pieces joined into a bar. A bar turned across a centre slot locks a middle plane until it is turned back.',
    expectedPieces: 152,
    expectedStickers: 192,
    credit: 'LimCube · Guan Yang',
  },
  {
    id: 'limcube-master-mixup-vii',
    name: 'LimCube Master Mixup VII',
    shortName: 'Master Mixup VII',
    family: 'limcube-master',
    layers: [4, 4, 4],
    tCut: T_LIM4,
    tMid30: [C1_LIM4, C3_LIM4],
    edgeSplit: false,
    middleStepDeg: 30,
    subtitle: '4-layer 30° mixup with solid centres and inner-edge bars',
    summary:
      'Solid centres as on Master Mixup II and inner-edge bars as on III: the most glued of the 4-layer Master Mixups here, and the one that locks most often.',
    expectedPieces: 134,
    expectedStickers: 174,
    credit: 'LimCube · Guan Yang',
  },

  // 5. MF8 Son-Mum V1 (Mike Armbrust, 2017)
  {
    id: '3x3-son-mum-v1',
    name: 'MF8 Son-Mum 3x3 V1',
    shortName: 'Son-Mum 3x3 V1',
    family: 'sonmum-v1',
    layers: [3, 3, 3],
    tCut: SON_B,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: 'A 3x3 "son" on every centre; 45° middle slabs',
    summary:
      'Mike Armbrust\'s Son-Mum Cube (MF8, 2017): a Mixup with layer cuts at 0.522 of the half-edge and a 3x3 "son" of nine pieces on every face centre, seamed at 0.261. The outer layers turn 90°, the middle slabs 90° or 45°; a 45° slab carries the son seams onto the layer planes, so the nine centre pieces separate and mix between faces.',
    expectedPieces: 74,
    expectedStickers: 102,
    credit: 'MF8 · Mike Armbrust',
  },

  // 6. MF8 Son-Mum V2 (Mike Armbrust's Shallow Mixup)
  {
    id: 'son-mum-v2',
    name: 'MF8 Son-Mum 3x3 V2',
    shortName: 'Son-Mum V2',
    family: 'sonmum',
    layers: [3, 3, 3],
    tCut: SM_D,
    tOut: SM_OUT,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '3x3 mixup with a 3x3 son on every centre, 98 pieces',
    summary:
      'MF8 Son-Mum Cube II (2019), the mass-produced Mike Armbrust Shallow Mixup Cube. Cuts at ±0.278 and ±0.556 give each face 4 corners, 4 bars, 8 wing triangles and a 3x3 son (25 stickers). It turns like a Mixup with thin outer layers: outer layers 90°, thick middle slices 45°. The wing triangles come off their bar once an edge has been turned through a centre (E R U\' R\' E\' F E, then R).',
    expectedPieces: 98,
    expectedStickers: 150,
    expectedParts: 98,
    credit: 'MF8 · Mike Armbrust',
  },

  // 7. MF8 Son-Mum 4x4 V1
  {
    id: '4x4-son-mum-v1',
    name: 'MF8 Son-Mum 4x4 V1',
    shortName: 'Son-Mum 4x4 V1',
    family: 'sonmum-v1',
    layers: [4, 4, 4],
    tCut: SON_B,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: 'A 4x4 "son" on every centre; 45° middle layers',
    summary:
      'MF8 Son-Mum 4x4 V1 (Mixup Series): a 4x4x4 with layer planes at 0 and 0.522 of the half-edge and a 4x4 "son" of sixteen pieces on every face centre, seamed at 0 and 0.261. The outer layers turn 90°, the two middle layers turn 90° or 45° singly or together; a 45° turn carries the son seams onto the layer planes, so the centre pieces separate and mix between faces.',
    expectedPieces: 128,
    expectedStickers: 168,
    credit: 'MF8',
  },

  // 8. MF8 Son-Mum 4x4 V2
  {
    id: '4x4-son-mum-v2',
    name: 'MF8 Son-Mum 4x4 V2',
    shortName: 'Son-Mum 4x4 V2',
    family: 'sonmum4-v2',
    layers: [4, 4, 4],
    tCut: SON_B,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '4x4 son on every centre; wedge-cut wings, 152 pieces',
    summary:
      'MF8 Son-Mum 4x4 V2 (Mixup Series, "4x4 II" on the box): the 4x4 V1 frame with every wing cut into a pentagon bar and a small wedge. Each face has 4 corners, 8 bars, 8 wedge triangles and a 4x4 "son" of sixteen cells (36 stickers). The cuts are the 4x4 V1 ones (layer planes at 0 and 0.522, son seams at 0 and 0.261), so the outer layers turn 90 degrees and the middle layers 90 or 45 degrees; a wedge comes off its bar once a wing has been carried across a layer plane by 45 degree turns.',
    expectedPieces: 152,
    expectedStickers: 216,
    credit: 'MF8',
  },

  // 8. MF8 Son-Mum 4x4 V3 ("Hybrid Son 3 - Mum 4")
  {
    id: '4x4-son-mum-v3',
    name: 'MF8 Son-Mum 4x4 V3',
    shortName: 'Son-Mum 4x4 V3',
    family: 'sonmum4-v3',
    // The shell has 4 layers, but the big centre cells span the 0 planes, so only the 3x3 slice set (outer layers and
    // the |s| <= b middle slabs) ever turns: the spec carries that slice set (see docs/mf8-son-mum-4x4-v3.md).
    layers: [3, 3, 3],
    tCut: SON_B,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: 'A 3x3 "son" inside a 4x4 "mum"; 45° middle layers',
    summary:
      'MF8 Son-Mum 4x4 V3 (Hybrid Son 3 - Mum 4): the 4x4 V1 shell (4 corners and 8 wings per face, layer planes at 0 and 0.522 of the half-edge) around the 3x3 V1 son (nine cells per face centre, seamed at 0.261, with no seam at 0). Each face shows 21 stickers. The outer layers turn 90 degrees, the middle layers 90 or 45 degrees where the big centre cells let them; a 45 degree turn carries the son seams onto the layer planes, so the centre cells separate and mix between faces.',
    expectedPieces: 86,
    expectedStickers: 126,
    credit: 'MF8',
  },
  {
    id: 'son-mum-hybrid',
    name: 'MF8 Son-Mum Hybrid 4x4+3x3',
    shortName: 'Son-Mum Hybrid',
    family: 'sonmum-hybrid',
    // The seams through the middle of the son never line up with a layer that can turn: only the 3x3 layers do.
    layers: [3, 3, 3],
    tCut: SON_B,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: 'A 4x4 "son" in every centre of a 3x3 "mum"',
    summary:
      'A 3x3 with a 4x4 set into each centre. Turn a middle layer 45° and the outer layers cut through the small pieces, which then trade places with the pieces of other faces.',
    expectedPieces: 116,
    expectedStickers: 144,
    credit: 'MF8',
  },

  // WitEden Octahedral Mixups: the 3x3 Mixup mechanisms in octahedral shells (docs/octahedral-mixups.md)
  {
    id: 'octahedral-mixup-1',
    name: 'WitEden Octahedral Mixup I',
    shortName: 'Octahedral Mixup I',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'greenhill', mech: 'oskar', borderMm: 2.5 },
    play: OCTA_PLAY,
    credit: 'WitEden · You YuChun',
    subtitle: 'Flat octahedron, 45° middle slices swap centers & edges',
    summary:
      'WitEden Octahedral Mixup I (You YuChun, 2017): the 3x3 Mixup in a flat octahedron whose belt is a square. Middle slices turn in 45° steps, so centers and edges trade places.',
    expectedPieces: 26,
    expectedStickers: 56,
  },
  {
    id: 'octahedral-mixup-1-plus',
    name: 'WitEden Octahedral Mixup I Plus',
    shortName: 'Octahedral Mixup I Plus',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D_IN_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'greenhill', mech: 'plus', strip: SQRT2 * D_IN_PLUS, boxFrom: D_OUT_PLUS, borderMm: 1.8 },
    play: OCTA_PLAY,
    credit: 'WitEden · You YuChun',
    subtitle: 'Mixup Plus cuts: every edge has two loose caps',
    summary:
      'WitEden Octahedral Mixup I Plus (2017, 92 mm): the I with the cuts of the 3x3 Mixup Plus. Each edge is a thin strip with a cap on either side, and the caps change partners after a 45° slice turn.',
    expectedPieces: 50,
    expectedStickers: 88,
    expectedParts: 54,
  },
  {
    id: 'octahedral-mixup-2',
    name: 'WitEden Octahedral Mixup II',
    shortName: 'Octahedral Mixup II',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'trajber', mech: 'oskar', borderMm: 2.0 },
    play: OCTA_PLAY,
    credit: 'WitEden · You YuChun',
    subtitle: 'Regular octahedron that jams after 45° turns',
    summary:
      'WitEden Octahedral Mixup II (2017): the 3x3 Mixup in a regular octahedron. An edge standing in a center slot leans over the next layers, so crossing slices go 45° and then hit, and most other turns lock.',
    expectedPieces: 26,
    expectedStickers: 56,
  },
  {
    id: 'mike-armbrust-octahedral-mixup',
    name: 'Mike Armbrust Octahedral Mixup (II Plus)',
    shortName: 'Octahedral Mixup II Plus',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D_IN_PLUS,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'trajber', mech: 'plus', strip: SQRT2 * D_IN_PLUS, borderMm: 1.3 },
    play: OCTA_PLAY,
    credit: 'Mike Armbrust · WitEden',
    subtitle: 'Regular octahedron with Mixup Plus cuts',
    summary:
      'Octahedral Mixup II Plus: designed by Mike Armbrust (2011), made by WitEden (2017). The corners stay a 2x2x2 while the equators move in 45° steps, and the wings mix with the edges.',
    expectedPieces: 50,
    expectedStickers: 104,
  },
  {
    id: 'octahedral-mixup-3',
    name: 'WitEden Octahedral Mixup III (Pyramid Pillow)',
    shortName: 'Octahedral Mixup III',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'capped', mech: 'oskar', borderMm: 2.0 },
    play: OCTA_PLAY,
    credit: 'WitEden · You YuChun',
    subtitle: 'Cube belt with a pyramid on top and below',
    summary:
      'WitEden Octahedral Mixup III, the Pyramid Pillow (2017): the flat octahedron of the I cut off by the sides of a cube, 12 faces in 8 colors, with the 3x3 Mixup inside.',
    expectedPieces: 26,
    expectedStickers: 44,
  },
  {
    id: 'octahedral-mixup-4',
    name: 'WitEden Octahedral Mixup IV',
    shortName: 'Octahedral Mixup IV',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    octa: { solid: 'steep', mech: 'oskar', belt45: true, borderMm: 2.4 },
    play: OCTA_PLAY,
    credit: 'WitEden · You YuChun',
    subtitle: 'The I with its belt moulded 45° round',
    summary:
      'WitEden Octahedral Mixup IV (2017): like the I, a touch steeper, with the middle layer set 45° round, so its edges sit on the sides and its centers at the four belt corners.',
    expectedPieces: 26,
    expectedStickers: 56,
  },
  {
    id: 'octahedral-mixup-30deg',
    name: 'WitEden 30° Octahedral Mixup Type II',
    shortName: '30° Octahedral Mixup II',
    family: 'octahedral',
    layers: [3, 3, 3],
    tCut: D_OCTA_30,
    edgeSplit: false,
    middleStepDeg: 30,
    octa: { solid: 'trajber', mech: '30deg', strip: T2_30, borderMm: 1.2 },
    play: OCTA_PLAY,
    credit: 'WitEden · Guan Yang',
    subtitle: 'Middle slices turn in 30° steps',
    summary:
      'WitEden 30° Octahedral Mixup Type II (Guan Yang, 2021, 85 mm edge): a regular octahedron whose middle slices turn in 30° steps. Every edge is five strips that part and regroup.',
    expectedPieces: 74,
    expectedStickers: 152,
  },
  {
    id: 'icosahedral-mixup',
    name: 'WitEden Icosahedral Mixup',
    shortName: 'Icosahedral Mixup',
    family: 'icosahedral',
    layers: [3, 3, 3],
    tCut: D1_OSKAR,
    edgeSplit: false,
    middleStepDeg: 45,
    subtitle: '3x3 Mixup in a shell with six tips',
    summary:
      'The 3x3 Mixup mechanism with eight flat triangles, twelve flat squares and six pointed pieces. Every square piece fits every square slot, so 45° turns of E, M and S carry the tips all over the puzzle and nothing ever blocks.',
    expectedPieces: 26,
    expectedStickers: 44,
    credit: 'WitEden',
  },
];

export function isValidMixupId(value: string | null | undefined): value is MixupId {
  return MIXUP_CATALOG.some((s) => s.id === value);
}

export function getMixupSpec(id: string | null | undefined): MixupSpec {
  return MIXUP_CATALOG.find((s) => s.id === id) ?? MIXUP_CATALOG[0];
}
