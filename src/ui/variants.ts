/**
 * Puzzles that are one and the same underneath: the same cuts in the same outer shape, sold with other stickers, colours or a
 * finish of its own, with mirror layers of other thicknesses, or with another choice of what is held fast. The library lists
 * the first one of a family; the Variants tab beside the puzzle (variantsTab.ts) leads to the others. Each keeps its address.
 *
 * A puzzle with its own bandaging, its own cuts or its own body is no variant: it has its own place in classification.ts.
 */
export interface Variant {
  /** Id of the library entry, such as `yj-fisher-cube` or `cuboid:3x3x3`. */
  readonly id: string;
  /** Its name among the variants. */
  readonly label: string;
  /** What sets it apart from the others. */
  readonly note: string;
}

export interface VariantFamily {
  /** What the library calls the family, if not by the name of its first puzzle. */
  readonly title?: string;
  readonly subtitle?: string;
  /** The one the library opens comes first. */
  readonly variants: readonly Variant[];
}

type Row = readonly [id: string, label: string, note: string];
const family = (rows: readonly Row[], texts: Omit<VariantFamily, 'variants'> = {}): VariantFamily => ({ ...texts, variants: rows.map(([id, label, note]) => ({ id, label, note })) });

/** The planets of DaYan and mf8, each with its own rule for the circles. */
const planets = (prefix: string, rows: readonly (readonly [planet: string, note: string])[], more: readonly Row[], texts: Omit<VariantFamily, 'variants'>): VariantFamily =>
  family([...rows.map(([planet, note]): Row => [`${prefix}-${planet.toLowerCase()}`, planet, note]), ...more], texts);

const SAIL = 'Large stickers on black plastic';

export const VARIANT_FAMILIES: readonly VariantFamily[] = [
  // N×N×N cubes
  family([
    ['cuboid:3x3x3', 'Rubik’s Cube', 'The ordinary 3×3×3'],
    ['qiyi-sail-3x3', 'QiYi Sail', SAIL],
    ['ghost-hand-phoenix-3x3', 'Ghost Hand Phoenix', 'Bowl-shaped stickers'],
    ['meilong-clover-3x3', 'MFJS MeiLong Clover', 'Curved cuts that draw a clover on every face'],
    ['mefferts-venus-cube', 'Meffert’s Venus Cube', 'Puffed-up faces and wavy cuts'],
    ['mfjs-pandora-cube', 'MFJS Pandora Cube', 'Slanting triangles on every side'],
    ['super-triangle-cube-3x3', 'Super Triangle Cube', 'Two shades on every sticker, so the centres count'],
    ['vk-3x3-sloping-frame-cube-2-solutions', 'VK Sloping Frame Cube', 'Frames in other colours: two ways to solve it'],
    ['grey-matter-3x3-bastinazo-cube', 'Grey Matter Bastinazo Cube', 'Frames and shapes in several colours'],
    ['david-tricky-cube', 'David Tricky Cube', 'Circles and ribbons in red, blue and yellow'],
    ['yj-diamond-cube', 'YJ Diamond Cube', 'See-through, set with cut stones'],
  ]),
  family([['cuboid:2x2x2', 'Pocket Cube', 'The ordinary 2×2×2'], ['qiyi-sail-2x2', 'QiYi Sail', SAIL]]),
  family([['cuboid:4x4x4', 'Rubik’s Revenge', 'The ordinary 4×4×4'], ['qiyi-sail-4x4', 'QiYi Sail', SAIL]]),
  family([['cuboid:5x5x5', 'Professor’s Cube', 'The ordinary 5×5×5'], ['qiyi-sail-5x5', 'QiYi Sail', SAIL]]),
  family([['cuboid:7x7x7', '7×7×7', 'The ordinary 7×7×7'], ['qiyi-sail-7x7', 'QiYi Sail', SAIL]]),

  // Cubes in other shapes
  family([
    ['yj-fisher-cube', 'YJ Fisher Cube', 'One colour on each side'],
    ['calvins-lite-super-fisher-cube-v1', 'Lite-Super, Type 1', 'Supercube stickers on all sides'],
    ['calvins-lite-super-fisher-cube-v2', 'Lite-Super, Type 2', 'Coloured bands on top and bottom'],
  ]),
  family([
    ['z-3x3-mirror-blocks', 'Z Mirror Blocks', 'Nine layers of nine thicknesses'],
    ['yj-inequilateral-3x3', 'YJ Inequilateral', 'Only the heights differ: thin top, thick bottom'],
    ['calvins-irregular-cube', 'Calvin’s Irregular Cube', 'Only the heights differ, by a little less'],
    ['calvins-horror-mirror-3x3x3-cube', 'Calvin’s Horror Mirror', 'The middle shifted in all three directions'],
    ['mfjs-asymmetric-cube', 'MFJS Asymmetric Cube', 'Only the heights differ, by a little more'],
  ]),
  family([
    ['qiyi-2x2-mirror-cube', 'QiYi Mirror Cube', 'Layers of different thickness'],
    ['calvins-horror-mirror-2x2', 'Calvin’s Horror Mirror', 'Eight pieces of eight sizes'],
  ]),
  family([
    ['eitans-twist-cube', 'Eitan’s Twist Cube', 'Stickers on black plastic'],
    ['ziina-twisty-3x3', 'Ziina Twisty 3×3', 'Coloured plastic without stickers'],
    ['mfjs-dna-3x3', 'MFJS DNA 3×3', 'Shaded metal, layers of uneven height'],
  ]),
  family([
    ['eitans-fishertwist-cube', 'Eitan’s FisherTwist Cube', 'Stickers on black plastic'],
    ['mfjs-fisher-dna-cube', 'MFJS Fisher DNA Cube', 'Blue metal, layers of uneven height'],
  ]),
  family([
    ['qiyi-pyramorphix', 'QiYi Pyramorphix', 'Coloured plastic without stickers'],
    ['mozhi-pyramorphinx', 'MoZhi Pyramorphinx', 'Stickers on black plastic'],
  ]),
  family([
    ['calvins-pyraminx-star-2x2', 'Calvin’s Pyraminx Star', 'Red, blue, yellow and green'],
    ['mefferts-pyrastar', 'Meffert’s PyraStar', 'Yellow, orange, green and white'],
  ]),
  family([
    ['fanxin-3x3-octahedron', 'FanXin Octahedron', 'Stickers on black plastic'],
    ['diansheng-dual-octahedron', 'DianSheng Galaxy Dual Octahedron', 'Coloured plastic without stickers, larger corners'],
  ]),

  // Cubes with circles
  family([
    ['cuboid:3x3x4-super', ':00', 'Both circles stay with the core'],
    ['cuboid:3x3x4-super-01', ':01', 'The white circle turns with its layer, the yellow one stays'],
  ]),
  family([
    ['cuboid:3x3x5-super-i', 'I', 'One circle, on the white end: it stays with the core'],
    ['cuboid:3x3x5-super-ii', 'II', 'One circle, on the white end: it turns with its layer'],
    ['cuboid:3x3x5-super-00', ':00', 'Circles on both ends: both stay with the core'],
    ['cuboid:3x3x5-super-01', ':01', 'Circles on both ends: one stays, one turns'],
  ], { title: 'WitEden Super 3×3×5', subtitle: 'WitEden · I, II, :00, :01 · 3×3×5 with a circle in one or both square ends' }),
  family([
    ['mf8-crazy-2x2-plus-type-000', 'Type 000', 'The circles of white, red and green stay'],
    ['mf8-crazy-2x2-plus-type-001', 'Type 001', 'The circles of white and red stay'],
    ['mf8-crazy-2x2-plus-type-011', 'Type 011', 'Only the white circle stays'],
    ['shengshou-full-function-crazy-2x2', 'ShengShou Full-Function', 'The circles of white, orange and blue stay; they are smaller'],
    ['super-crazy-2x2', 'Super Crazy', 'Three circles stay; every sticker rimmed in its neighbours’ colours'],
  ], { title: 'Crazy 2×2 Plus', subtitle: 'mf8, ShengShou, Calvin’s Puzzle · circles on every face, one glued corner says which of them stay' }),
  planets('dayan-mf8-crazy-3x3-plus', [
    ['Mercury', 'Only the white circle turns with its face'],
    ['Venus', 'The white and yellow circles turn with their faces'],
    ['Earth', 'The white and green circles turn with their faces'],
    ['Mars', 'The white, green and yellow circles turn with their faces'],
    ['Jupiter', 'Only the white circle stays behind'],
    ['Saturn', 'The white and yellow circles stay behind'],
    ['Uranus', 'The white and green circles stay behind'],
    ['Neptune', 'The white, green and red circles stay behind'],
  ], [], { title: 'DaYan + mf8 Crazy 3×3 Plus', subtitle: 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune · circles on six faces; the planet says which of them stay' }),
  family([
    ['shengshou-crazy-3x3', 'ShengShou', 'The rings stay behind when their faces turn'],
    ['calvins-full-function-crazy-3x3-center-locking', 'Calvin’s Centre-Locking', 'Padlocks on the centres say that the circles stay'],
  ], { title: 'Crazy 3×3 with Fixed Circles', subtitle: 'ShengShou, Calvin’s Puzzle · puffed-up 3×3×3 whose six circles never turn with their faces' }),
  planets('mf8-crazy-tetrahedron-plus', [
    ['Mercury', 'Three circles stay, one turns along'],
    ['Venus', 'One circle stays, one turns along, two faces have none'],
    ['Earth', 'One circle stays, three faces have none'],
    ['Mars', 'Two circles stay, two turn along'],
    ['Jupiter', 'One circle stays, three turn along'],
    ['Saturn', 'One circle stays, two turn along, one face has none'],
    ['Uranus', 'Three circles stay, one face has none'],
    ['Neptune', 'Two circles stay, two faces have none'],
  ], [['calvins-full-function-crazy-tetrahedron', 'Calvin’s Full-Function', 'All four circles stay with the core']], { title: 'mf8 Crazy Tetrahedron Plus', subtitle: 'Eight planets and Calvin’s Full-Function · tetrahedron with circles on its faces; the planet says which of them stay' }),
  planets('mf8-crazy-pentahedron', [
    ['Mercury', 'Circles on both ends, the purple one turns'],
    ['Venus', 'Circles on the three sides, the white one stays'],
    ['Earth', 'Circles all round, white and orange turn'],
    ['Mars', 'Circles all round, yellow, blue and orange turn'],
    ['Jupiter', 'Circles on both ends, none turns'],
    ['Saturn', 'Circles on the three sides, the white one turns'],
    ['Uranus', 'Circles all round, none turns'],
    ['Neptune', 'Circles all round, yellow and orange turn'],
  ], [], { title: 'mf8 Crazy Pentahedron', subtitle: 'Eight planets · triangular prism with circles on its faces; the planet says where they are and which of them turn' }),
  planets('dayan-mf8-crazy-octahedron-plus', [
    ['Mercury', 'Circles on four sides, one of them turns'],
    ['Venus', 'Circles on all eight sides, none turns'],
    ['Mars', 'Circles on four sides, all of them turn'],
    ['Jupiter', 'Circles on four sides, three of them turn'],
    ['Saturn', 'Circles on four sides, two of them turn'],
  ], [], { title: 'DaYan + mf8 Crazy Octahedron Plus', subtitle: 'Mercury, Venus, Mars, Jupiter, Saturn · octahedron with circles on its faces; the planet says which of them turn' }),
  planets('dayan-crazy-megaminx', [
    ['Mercury', '2 circles turn with their face, 10 stay'],
    ['Venus', '3 circles turn with their face, 9 stay'],
    ['Earth', '4 circles turn with their face, 8 stay'],
    ['Mars', '6 circles turn with their face, 6 stay'],
    ['Jupiter', '2 circles stay, 10 turn with their face'],
    ['Saturn', '6 circles stay, 6 turn with their face'],
    ['Uranus', '4 circles stay, 8 turn with their face'],
    ['Neptune', '6 circles stay, 6 turn with their face'],
  ], [], { title: 'DaYan + mf8 Crazy Megaminx Plus', subtitle: 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune · Megaminxes with a circle on every face; the planet says which circles turn along · 182 pieces' }),

  // Constrained cubes
  family([
    ['tomz-constrained-cube-90', '90', 'Every face turns a quarter turn and back'],
    ['tomz-constrained-cube-180', '180', 'Every face turns up to half a turn and back'],
    ['tomz-constrained-cube-270', '270', 'Every face turns up to three quarters and back'],
    ['tomz-constrained-180-hybrid', '180 & 333 Hybrid', 'Two faces stop at 180°, four turn all the way round'],
    ['tomz-constrained-cube-mix-1', 'Mix I', 'Three faces stop at 90°, three at 180°'],
    ['tomz-constrained-cube-mix-2', 'Mix II', 'Three faces stop at 270°, three at 90°'],
    ['tomz-constrained-cube-mix-3', 'Mix III', 'Three faces stop at 180°, three at 270°'],
    ['tomz-constrained-cube-ultimate', 'Ultimate', 'One face locked, one free, four that stop'],
  ], { title: 'TomZ Constrained Cube', subtitle: 'TomZ · 90, 180, 270, Hybrid, Mix I to III, Ultimate · 3×3×3 whose faces only turn so far and back' }),
  family([
    ['okamoto-latch-cube', 'Latch Cube', 'Arrows on all six faces'],
    ['okamoto-latch-cube-2', 'Latch Cube II', 'Four arrows, on two opposite faces'],
    ['okamoto-latch-cube-3', 'Latch Cube III', 'Arrows on four faces, two left plain'],
  ]),
  family([
    ['evgeniy-cross-road-cube', 'Cross-Road', 'A face that shows a no-entry sign cannot turn'],
    ['evgeniy-edge-road-cube', 'Edge-Road', 'Signs on the four edges of one face'],
    ['evgeniy-corner-road-cube', 'Corner-Road', 'Signs on the four corners of one face'],
    ['evgeniy-belt-road-cube', 'Belt-Road', 'Eight signs round one face'],
  ]),

  // Skewbs, Dino Cubes, Ivy Cubes
  family([
    ['qiyi-skewb', 'QiYi Skewb', 'The competition Skewb'],
    ['qiyi-sail-skewb', 'QiYi Sail', 'Larger centres and smaller corners'],
    ['qiyi-dimension-skewb', 'QiYi Dimension', 'Outlines instead of stickers'],
    ['z-pillowed-skewb', 'Z Pillowed Skewb', 'Puffed-up faces, five-part centre stickers'],
  ]),
  family([
    ['qj-skewb-diamond', 'QJ Skewb Diamond', 'Its own eight colours'],
    ['qiyi-2x2-fto', 'QiYi 2×2 FTO', 'The colours of an FTO'],
  ]),
  family([
    ['mf8-dino-cube', 'mf8 Dino Cube', 'Stickers on black plastic'],
    ['calvins-flat-dino', 'Calvin’s Flat Dino', 'Coloured plastic without stickers'],
    ['evgeniy-pillow-dino', 'Evgeniy Pillow Dino I', 'Puffed-up faces'],
    ['evgeniy-void-dino', 'Evgeniy Void Pillowed Dino II', 'Puffed-up faces with holes in the middle'],
  ]),
  family([
    ['qiyi-dimension-ivy', 'QiYi Dimension', 'Outlines instead of stickers'],
    ['z-hawkeye-cube', 'Z Hawkeye Cube', 'A printed eye on every face'],
  ]),
  family([
    ['qiyi-six-spot-cube', 'QiYi Six Spot Cube', 'Stickers on black plastic'],
    ['shengshou-eye-cube', 'ShengShou Eye Cube', 'Coloured plastic without stickers'],
  ]),

  // Pyraminxes and tetrahedra
  family([
    ['pyraminx', 'Pyraminx', 'The ordinary Pyraminx'],
    ['qiyi-dna-pyraminx', 'QiYi DNA', 'Made of bars, without tips'],
    ['qiyi-dimension-pyraminx', 'QiYi Dimension', 'Smoky clear plastic with outlines'],
    ['qiyi-volcano-pyraminx', 'QiYi Volcano', 'Coloured as a mountain, three sides alike'],
    ['mefferts-pillowed-pyraminx', 'Meffert’s Pillowed', 'Puffed-up faces'],
  ], { subtitle: 'Uwe Mèffert · tetrahedron, 4 corners and tips turning in thirds, 36 stickers' }),
  family([
    ['yuxin-5x5-pyraminx', 'YuXin', 'Coloured plastic, 2020'],
    ['mefferts-professor-pyraminx', 'Meffert’s Professor', 'The first one, with stickers, 2011'],
  ], { title: '5×5 Pyraminx', subtitle: 'YuXin, Meffert’s Professor · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 stickers' }),
  family([
    ['shengshou-6x6-pyraminx', 'ShengShou', 'Coloured plastic, 2025'],
    ['timur-royal-pyraminx', 'Calvin’s Royal', 'With stickers, 2015'],
  ], { title: '6×6 Pyraminx', subtitle: 'ShengShou, Calvin’s Royal · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 stickers' }),
  family([
    ['mefferts-flat-jing-pyraminx', 'Meffert’s Flat', 'Flat faces'],
    ['qj-jing-pyraminx', 'QJ Curved', 'Puffed-up faces'],
  ], { title: 'Jing’s Pyraminx', subtitle: 'Meffert’s, QJ · Halpern-Meier tetrahedron, flat or curved, one deep cut on each of 4 axes · 14 pieces, 28 stickers' }),
  family([
    ['calvins-crazy-pyraminx', 'Calvin’s Crazy Pyraminx', 'Stickers on black plastic'],
    ['yj-petal-pyraminx', 'YJ Petal Pyraminx', 'Coloured plastic without stickers'],
    ['calvins-time-wheel-pyraminx', 'Calvin’s Time Wheel', 'The discs numbered 1 to 6'],
  ]),
  family([
    ['limcube-trefoil-1', 'V1', 'Twelve colours'],
    ['limcube-trefoil-2', 'V2', 'One colour for each face'],
    ['limcube-trefoil-3', 'V3', 'One colour for each corner'],
  ], { title: 'LimCube Trefoil Tetrahedron' }),

  // Clovers, hybrids and the rest
  family([
    ['qiyi-clover-cube-plus', 'QiYi Clover Cube Plus', 'One colour on each side'],
    ['four-leaf-clover-plus-6-color', 'Four-Leaf Clover Plus', 'Coloured by its upright edges'],
  ]),
  family([
    ['limcube-crucis-cube-v1', 'V1', 'Every turn is always free'],
    ['limcube-crucis-cube-v2', 'V2', 'One bound corner'],
    ['limcube-crucis-cube-v3', 'V3', 'Two bound corners'],
    ['limcube-crucis-cube-v4', 'V4', 'Four bound corners'],
  ], { title: 'LimCube Crucis Cube', subtitle: 'V1 to V4 · 3×3×3 + Skewb, with no, one, two or four bound corners' }),
  family([
    ['jumble-prism-1', 'Jumble Prism I', 'The first colours'],
    ['jumble-prism-2', 'Jumble Prism II', 'White, green and orange'],
  ], { title: 'mf8 & Oskar Jumble Prism' }),
  family([
    ['evgeniy-icosahedron-standard', 'Standard', 'Ten colours'],
    ['evgeniy-icosahedron-dogix', 'Dogix', 'Twelve colours, one round each corner'],
    ['evgeniy-icosahedron-carousel', 'Carousel', 'Twenty colours, one on each face'],
  ], { title: 'Evgeniy Icosahedron', subtitle: 'Evgeniy Grigoriev · Standard, Dogix, Carousel · the Dogic, 12 corners turning at two depths · 80 pieces' }),
  family([
    ['megaminx-barrel-v1', 'V1', 'Blue, yellow and red'],
    ['megaminx-barrel-v2', 'V2', 'Metallic stickers with windows'],
  ], { title: 'Junior Megaminx Barrel' }),
  family([
    ['calvins-square-3-plus-v1', 'V1', 'Square-1 on the yellow side, Square-2 on the white side'],
    ['calvins-square-3-plus-v2', 'V2', 'Square-2 on the yellow side, Square-1 on the white side'],
  ], { title: 'Calvin’s Square-3 Plus' }),
  family([
    ['diansheng-2-layer-super-square-star', 'DianSheng Super Square Star', 'Stickers on black plastic'],
    ['lefun-2x2-dart', 'Lefun 2×2 Dart', 'Coloured plastic without stickers'],
  ]),
];

const FAMILY_OF = new Map(VARIANT_FAMILIES.flatMap((f) => f.variants.map((v) => [v.id, f] as const)));

/** The family of a puzzle; undefined for one that stands by itself. */
export const familyOf = (id: string): VariantFamily | undefined => FAMILY_OF.get(id);

/** The puzzle that stands for this one in the library: itself, unless it is a variant of another. */
export const mainOf = (id: string): string => FAMILY_OF.get(id)?.variants[0].id ?? id;
