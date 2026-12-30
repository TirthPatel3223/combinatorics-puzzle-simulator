/**
 * Where every puzzle stands in the library. This is the only place that says so.
 *
 * Puzzles are filed by family, under the name their owners would look for: all cubes from 2×2×2 to 21×21×21 stand together,
 * and so do all puzzles with circles, all mirrors and ghosts, all Pyraminxes. Within a family a section says what sets its
 * puzzles apart: their shape, their cuts, or what their parts do. Where a puzzle fits two families, the rarer idea counts: a
 * Megaminx with circles stands with the crazy puzzles, a gear Pyraminx with the gears, a mirror Skewb with the mirrors.
 *
 * To add a puzzle, put its library id (`cuboid:3x3x3`, `mixup:3x3-mixup`, `gear3:gear-ball`, or the id of its address)
 * into one section. A puzzle that is another one with other stickers goes into variants.ts instead.
 * tests/classification.test.ts fails for a puzzle that stands nowhere or twice.
 */
export interface PuzzleSection {
  readonly name: string;
  readonly puzzles: readonly string[];
}

export interface PuzzleCategory {
  readonly id: string;
  readonly label: string;
  /** What the family has in common, in one short sentence: shown under the category's name. */
  readonly turns: string;
  readonly sections: readonly PuzzleSection[];
}

const cuboids = (...ids: string[]) => ids.map((id) => `cuboid:${id}`);
const mixups = (...ids: string[]) => ids.map((id) => `mixup:${id}`);
const cubes = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `cuboid:${from + i}x${from + i}x${from + i}`);

export const CLASSIFICATION = [
  {
    id: 'cubes',
    label: 'N×N×N Cubes',
    turns: 'Cubes cut into equal layers. Every layer takes quarter turns.',
    sections: [
      { name: '2×2×2 to 21×21×21', puzzles: cubes(2, 21) },
      { name: 'Cubes With Extra Turning Parts', puzzles: ['time-machine', 'os-cube', 'qiyi-pentacle', 'verypuzzle-slip-3x3', 'moyu-wheel-of-time', 'moyu-axis-time-wheel', 'moyu-fisher-time-wheel', 'diansheng-galaxy-2x2-magic-wheel', 'dayan-wheels-of-wisdom'] },
    ],
  },
  {
    id: 'cuboids',
    label: 'Cuboids & Prisms',
    turns: 'Boxes and prisms with unequal sides. Some of the layers take only half turns.',
    sections: [
      { name: 'Floppies (1×N×M)', puzzles: [...cuboids('1x1x2', '1x1x3', '1x1x4', '1x2x3', '2x2x1', '1x3x3', '1x3x3-super', '1x4x4', '1x5x5', '1x6x6', '1x7x7'), 'z-christmas-tree-3x2x1'] },
      { name: 'N×N×M (Two Equal Sides)', puzzles: cuboids('2x2x3', '2x2x4', '2x2x5', '2x2x6', '2x2x7', '3x3x2', '3x3x4', '3x3x4-cubic', '3x3x5', '3x3x5-cubic', '3x3x6', '3x3x7', '3x3x7-cubic', '3x3x8', '3x3x9', '3x3x9-cubic', '3x3x9-ii', '3x3x10-i', '3x3x10-ii', '3x3x11-i', '3x3x11-ii', '3x3x13-i', '3x3x13-ii', '3x3x15-i', '3x3x15-ii', '3x3x17-i', '3x3x17-ii', '4x4x2', '4x4x3', '4x4x5', '4x4x6', '5x5x3', '5x5x4') },
      { name: 'N×M×K (Three Different Sides)', puzzles: cuboids('2x3x4', '2x3x5', '2x4x6', '3x4x5', '4x5x6', '3x5x7-extended') },
      { name: 'Centre-Shifted (i-Cubes)', puzzles: [...cuboids('2x2x3-shifted', '2x2x5-shifted', '2x2x6-shifted', '2x2x7-shifted', '3x3x4-icube', '3x3x5-shifted', '3x3x6-shifted'), 'crazybad-4x4x5'] },
      { name: 'Roadblocks, Camouflage & Hidden Layers', puzzles: [...cuboids('3x3x5-roadblock-v1', '3x3x5-roadblock-v2', '3x3x7-roadblock-v1', '3x3x7-roadblock-v2'), 'witeden-roadblock-1', 'witeden-roadblock-2', ...cuboids('3x3x2-camouflage', '4x4x2-camouflage'), 'witeden-camouflage-3x3x3', 'witeden-camouflage-2x2x3-1', 'witeden-camouflage-2x2x3-2', 'witeden-camouflage-3x3x4', 'xu-mirror-camouflage-2x3x4', 'lee-camouflage-mirror-4x4x4', 'xu-stealth-3x4x5', 'xu-stealth-4x4x4'] },
      { name: 'Crosses & Capped 3×3×5s', puzzles: ['x-cube-master', ...cuboids('3x3x5-l-cube', '3x3x5-t-cube', '3x3x5-trio', '3x3x5-crossoid', '3x3x5-temple', '3x3x5-cross')] },
      { name: 'Triangular Prisms', puzzles: ['j2-triangular-prism', 'shengshou-2-layer-pentahedron', 'shengshou-3-layer-pentahedron', 'shengshou-4-layer-pentahedron', 'mf8-pentahedron', 'mf8-5-layer-pentahedron'] },
      { name: 'Pentagonal Prisms & Stars', puzzles: ['yj-star-barrel', 'shengshou-7-axis-3x3-cube', 'lanlan-five-star'] },
    ],
  },
  {
    id: 'crazy',
    label: 'Crazy & Super Puzzles',
    turns: 'Puzzles with circles in their faces. A circle can stay behind while its face turns.',
    sections: [
      { name: 'Crazy 2×2×2 and 3×3×3', puzzles: ['mf8-crazy-2x2-plus-type-000', 'shengshou-crazy-2x2', 'dayan-mf8-crazy-3x3-2-faces', 'dayan-mf8-crazy-3x3-4-faces', 'dayan-mf8-crazy-3x3-plus-mercury', 'shengshou-crazy-3x3', 'mf8-double-crazy-cube'] },
      { name: 'Crazy 4×4×4 and 5×5×5', puzzles: ['shengshou-crazy-4x4', 'shengshou-crazy-4x4-v2', 'shengshou-crazy-4x4-v3', 'shengshou-crazy-5x5-v1', 'shengshou-crazy-5x5-v2', 'shengshou-crazy-5x5-v3', 'shengshou-crazy-5x5-v4'] },
      { name: 'Crazy & Super Cuboids', puzzles: ['diansheng-crazy-3x3x2', ...cuboids('2x2x4-super', '3x3x3-super', '3x3x4-super', '3x3x4-super-icube', '3x3x5-super-i', '3x3x5-super-cuboid', '3x3x5-super-semi', '3x3x5-super-l-cube', '3x3x5-super-t-cube', '3x3x5-super-trio', '3x3x5-super-crossoid', '3x3x5-super-temple', '3x3x6-super', '4x4x6-super')] },
      { name: 'Crazy Prisms & Tetrahedra', puzzles: ['mf8-crazy-pentahedron-mercury', 'mf8-crazy-5-layer-pentahedron', 'mf8-crazy-tetrahedron-plus-mercury', 'aj-double-crazy-pyramid', 'kanyon-fot-face-obstructed-tetrahedron', 'shengshou-crazy-magic-tower', 'shengshou-crazy-tower'] },
      { name: 'Crazy Octahedra', puzzles: ['mf8-crazy-octahedron-i', 'mf8-crazy-octahedron-ii', 'mf8-crazy-octahedron-iii', 'dayan-mf8-crazy-octahedron-plus-mercury'] },
      { name: 'Crazy Megaminxes & Crystals', puzzles: ['dayan-crazy-megaminx-mercury', 'shengshou-crazy-megaminx', 'calvins-crazy-megaminx', 'aj-double-crazy-megaminx', 'mf8-triple-crazy-megaminx', 'mf8-crazy-curvy-megaminx', 'mf8-crazy-pyraminx-crystal', 'mf8-multi-crazy-pyraminx-crystal'] },
      { name: 'Crazy Corner & Edge Turners', puzzles: ['mf8-crazy-unicorn-cube', 'mf8-crazy-grilles-i', 'mf8-crazy-rhomdo-plus'] },
    ],
  },
  {
    id: 'mirrors',
    label: 'Mirrors & Ghosts',
    turns: 'One colour all over. Every piece has a size or a slant of its own, and the shape is what you solve.',
    sections: [
      { name: 'Mirror Cubes', puzzles: ['qiyi-2x2-mirror-cube', 'z-3x3-mirror-blocks', 'lee-3x3x2-split-mirror-cube', 'lee-mirror-4x4x4-cube', 'lee-super-mirror-4x4', 'xu-ai-bandaged-mirror-4x4', 'lee-mirror-5x5x5-magnetic-cube', 'lee-mirror-7x7-cube', 'manqube-3x5x7-mirror-cube', 'manqube-4x4-burr-mirror', 'manqube-5x5-burr-mirror', 'manqube-4x4-penrose-mirror', 'manqube-4x4-curvy-mirror', 'manqube-3x5x7-curvy-mirror-cube', 'lee-crazy-mirror-2x2', 'shengshou-crazy-mirror-3x3', 'lee-mirror-crazy-3x3x2', 'ziina-mirror-illusion-3x3', 'bump-meson-cube-6x6-xu-mod'] },
      { name: 'Ghost Cubes', puzzles: ['fangshi-limcube-2x2-ghost-cube-v1', 'fangshi-limcube-2x2-ghost-cube-v2', 'limcube-2x2-ghost-cube', 'limcube-ghostz-cube', 'lee-ghost-fisher-2x2', 'lee-ghost-windmill-2x2', 'calvins-ghost-heart-2x2', 'lee-ghost-cube-3x3x2', 'lee-ghost-crazy-3x3x2', 'ninja-ghost-cube', 'aj-duo-ghost-cube', 'lee-ghost-cube-4x4', 'lee-ghost-cube-5x5', 'lee-ghost-cube-6x6', 'lee-ghost-cube-7x7', 'mefferts-ghost-hedgehog'] },
      { name: 'Ghost Prisms, Octahedra & Rounder Solids', puzzles: ['manqube-3x3-hexagonal-ghost', 'manqube-3x3-hexagonal-bipyramid-ghost', 'manqube-4x4-hexagonal-bipyramid-ghost', 'manqube-3x3-octahedron-ghost', 'manqube-4x4-octahedron-ghost', 'ji-ghost-fto', 'manqube-4x4-dodecahedron-ghost', 'manqube-4x4-icosahedron-ghost'] },
      { name: 'Mirror & Ghost Skewbs and Copters', puzzles: ['lee-mirror-skewb', 'fangcun-ghost-skewb', 'golden-dodecahedron', 'manish-rhomdo-ghost-skewb', 'manish-curvy-copter-mirror', 'manish-curvy-copter-ghost'] },
      { name: 'Mirror & Ghost Pyraminxes and Megaminxes', puzzles: ['shengshou-mirror-pyraminx', 'lefun-ghost-pyraminx', 'lee-mirror-kilominx', 'manish-kilohexaminx-mirror', 'manish-megaminx-mirror', 'ghost-megaminx', 'ghost-gigaminx', 'manish-hexaminx-ghost'] },
      { name: 'Mirror & Ghost Square-1s and Cheeses', puzzles: ['calvins-mirror-square-1', 'kanyon-ghost-square-1', 'calvins-mirror-2-layer-super-square-1', 'zepuzzles-ghost-square-0', 'ji-ghost-square-golden-egg', 'lee-mirror-square-2', 'ge-ghost-square-5-plus', 'calvins-mirror-2-layer-cheese'] },
      { name: 'Siamese Mirrors', puzzles: ['siamese-mirror-cube-1', 'siamese-mirror-cube-2'] },
    ],
  },
  {
    id: 'shapemods',
    label: 'Cube Shape Mods',
    turns: 'A cube or cuboid inside another body. It turns like the original, and most of them change shape.',
    sections: [
      { name: 'Fisher Cubes', puzzles: ['lee-2x2-fisher-cube-1', 'lee-dual-fisher-2x2', 'lee-crazy-fisher-2x2', 'yj-fisher-cube', 'super-fisher-3x3-cube', 'shengshou-phoenix-cube', 'calvins-bao-niao-chao-feng-fisher-cube', 'moyu-crazy-fisher-cube', 'calvins-4x4-fisher-cube', 'chester-4x4-halfish-cube', 'chester-4x4-halfish-cube-ii', 'lee-dual-fisher-5x5', 'lee-dual-fisher-6x6'] },
      { name: 'Fisher Cuboids', puzzles: ['zepuzzles-crazy-fisher-2x3x3-tiled', 'calvins-3x3x5-fisher-barrel-cuboid', 'calvins-3x3x5-fisher-rocket-v1', 'calvins-3x3x5-fisher-star-cuboid', 'calvins-4x4x5-fisher-cuboid-center-shifted', 'crazybad-4x4x6-fisher-cuboid', 'lee-5x5x5-fisher-cuboid-tiled', 'lee-6x6-fisher-cuboid', 'manqube-3x5x7-fisher-cube', 'sidgman-2x4x6-fisher-cuboid', 'sidgman-2x4x6-fisher-brick-wall-cube', 'sidgman-2x4x6-fisher-spiral-cube'] },
      { name: 'Windmill Cubes', puzzles: ['lee-2x2-windmill-cube', 'lee-crazy-windmill-2x2', 'yj-windmill-cube', 'moyu-crazy-windmill-cube', 'lanlan-curvy-windmill-cube', 'lefun-4x4-windmill-cube', 'chester-4x4-windmill-ultimate-cube', 'calvins-4x4-windmill-cube-extreme'] },
      { name: 'Wall Cubes (Layers of Two Puzzles)', puzzles: ['calvins-fisher-wall-cube-i', 'calvins-fisher-wall-cube-ii', 'calvins-fisher-wall-cube-iii', 'calvins-windmill-wall-cube-i', 'calvins-windmill-wall-cube-ii', 'calvins-windmill-wall-cube-iii'] },
      { name: 'Axis Cubes', puzzles: ['lee-2x2-axis-cube-1', 'z-axis-cube', 'cubestyle-4x4-axis-cube', 'lee-axis-cube-5x5', 'lee-axis-cube-6x6', 'manqube-3x5x7-axis-cube'] },
      { name: 'Duo Cubes (3×3×5s With Half Layers)', puzzles: ['mf8-duo-axis-cube', 'wu-duo-axis-cube-ii', 'wu-duo-trapezoid-edge-cube', 'wu-duo-slice-cube', 'wu-duo-hexagonal-cylinder'] },
      { name: 'Squished Cubes & Rhombohedra', puzzles: ['diansheng-galaxy-squished-2x2', 'diansheng-galaxy-squished-3x3', 'diansheng-galaxy-squished-4x4', 'diansheng-x2-cube', 'diansheng-blade-cube', 'lanlan-ddr-pillowed-3x3-rhombohedron'] },
      { name: 'Twisted, DNA & Penrose Cubes', puzzles: ['calvins-twisted-2x2', 'eitans-twist-cube', 'eitans-fishertwist-cube', 'mfjs-windmill-dna-cube', 'diansheng-spiral-3x3', 'diansheng-galaxy-penrose-2x2', 'z-penrose-3x3'] },
      { name: 'Mastermorphixes & Other Tetrahedra', puzzles: ['qiyi-pyramorphix', 'fangshi-limcube-2x2-transform-pyraminx', 'fangshi-limcube-2x2-frame-pyraminx', 'yj-mastermorphix', 'qiyi-clover-pyraminx', 'lefun-gemini-pyraminx', 'zepuzzles-tricky-pyraminx', 'limcube-discrete-pyraminx', 'aj-pyramid', 'aj-domino-pyramid', 'lefun-megamorphix', 'shengshou-gigamorphix', 'shengshou-6x6-mastermorphix', 'shengshou-7x7-mastermorphix', 'shengshou-8x8-mastermorphix', 'shengshou-9x9-mastermorphix', 'shengshou-10x10-mastermorphix'] },
      { name: 'Triangular, Hexagonal & Octagonal Bodies', puzzles: ['aj-tower-triangle-prism', 'aj-triangle-domino', 'aj-triangular-prism', 'aj-master-triangular-prism', 'fanxin-hexagonal-prism', 'diansheng-shield-cube', 'diansheng-3x3-hexagonal-dipyramid', 'diansheng-3x3-4-corner-hexagonal-dipyramid', 'diansheng-4x4-hexagonal-dipyramid', 'aj-master-hexagonal-prism', 'aj-master-hexagonal-prism-iii', 'maru-octagonal-prism'] },
      { name: 'Stars, Diamonds & Dodecahedra', puzzles: ['calvins-pyraminx-star-2x2', 'mefferts-4d8', 'troy-3d-star', 'troy-truncated-3d-star', 'yj-star-cube', 'calvins-lite-super-star-cube', 'xinglun-star-2x2', 'zoneden-octic', 'lanlan-3x3-diamond', 'lanlan-rhombic-dodecahedron', 'lanlan-2x2-dodecahedron', 'qj-skewb-megaminx'] },
      { name: 'Barrels, Balls & Round Shapes', puzzles: ['diansheng-galaxy-barrel-2x2', 'z-barrel-cube', 'z-3x3-cylinder', 'lefun-3x3x2-pie', 'diansheng-ufo-cube', 'lefun-deformed-3x3-centrosphere', 'hunter-pillowed-2x4x6-cuboid', 'z-wave-3x3', 'lanlan-cane-ball', 'lanlan-scopperil', 'lanlan-wolf-tooth-cube', 'armadillo-cube', 'zepuzzles-devil-fruit-2x2-v1', 'zepuzzles-devil-fruit-2x2-v2'] },
      { name: 'Houses & Buildings', puzzles: ['diansheng-2x2-house-circus', 'zepuzzles-levinstone-2x2', 'fangcun-house-cube-i', 'fangcun-house-cube-ii', 'fangcun-house-cube-iii', 'calvins-inverted-house-cube', 'calvins-monster-house-cube', 'calvins-4x4-glassy-house-cube-i', 'calvins-4x4-inverted-glassy-house-cube-i', 'calvins-4x4-inverted-glassy-house-cube-v3', 'calvins-4x4-inverted-glassy-house-cube-v4', 'calvins-sydney-opera-house-3x3-v1', 'calvins-sydney-opera-house-3x3-v2', 'calvins-sydney-opera-house-4x4-i'] },
      { name: 'Two Cubes Combined & Pieces Left Out', puzzles: ['chester-4x4-megamorphix-in-cube', 'tony-ufo-cube-5x5', 'tony-pineapple-cube', 'mfjs-geo-cube-a', 'mfjs-geo-cube-b', 'mfjs-geo-cube-c'] },
    ],
  },
  {
    id: 'bandaged',
    label: 'Bandaged & Constrained',
    turns: 'Cubes with pieces joined together, or with stops, so that some turns are blocked.',
    sections: [
      { name: 'Bandaged Cubes, 2×2×2 to 6×6×6', puzzles: ['calvins-bandaged-2x2-symmetric', 'calvins-bandaged-2x2-asymmetric', 'calvins-bandaged-2x2-latch', 'cubetwist-bandaged-kit', 'z-bandaged-cube-a', 'z-bandaged-cube-b', 'z-bandaged-cube-c', 'calvins-padlock-cube', 'calvins-maze-300-cube', 'evgeniy-spiral-3x3', 'calvins-4x4-challenger', 'evgeniy-bricks-4x4', 'evgeniy-fence-4x4', 'evgeniy-spiral-4x4', 'cubetwist-4x4-wall-cube', 'cubetwist-4x4-b234', 'cubetwist-4x4-b334', 'cubetwist-4x4-b443a', 'cubetwist-4x4-b244', 'cubetwist-bandaged-revenge-3', 'calvins-dia-cube-4x4', 'calvins-burr-cube-5', 'witeden-ai-bandaged-cube', 'evgeniy-spiral-5x5', 'chimera-5x5-asymmetric', 'harley-jammed-512', 'justin-pocket-change', 'calvins-master-6x6-ai-bandage'] },
      { name: 'Constrained & One-Way Turns', puzzles: ['tomz-constrained-cube-90', 'okamoto-quarter-turn-cube', 'okamoto-latch-cube', 'evgeniy-cross-road-cube', 'tim-button-cube', 'cubestyle-constrained-3x3x2'] },
      { name: 'Puppet Cubes', puzzles: ['moyu-puppet-cube-1', 'moyu-puppet-cube-2'] },
    ],
  },
  {
    id: 'skewbs',
    label: 'Skewbs',
    turns: 'Four axes through the corners. Halves of the puzzle turn by a third.',
    sections: [
      { name: 'Skewb Cubes', puzzles: ['qiyi-skewb', 'mefferts-skewb-xtreme', 'mfjs-maple-leaf-skewb', 'mfjs-double-skewb', 'lanlan-phoenix-eyes'] },
      { name: 'Master, Elite & 7×7 Skewbs', puzzles: ['lanlan-master-skewb', 'yuxin-multi-skewb-cube', 'dayan-dino-skewb', 'dayan-master-f-skewb', 'mf8-elite-skewb-cube', 'dayan-7x7-skewb'] },
      { name: 'Skewbs in Other Shapes', puzzles: ['qj-skewb-diamond', 'qj-tetrakaidecahedron', 'qj-skewb-ultimate', 'qj-skewb-dodecahedron', 'manqube-icosahedron-skewb', 'qiyi-corner-mastermorphix', 'lee-pyraminx-2', 'lee-pyramid-pentahedron-tower-3x3', 'lee-pyramid-pentahedron-tower-fisher', 'mfjs-container-cube', 'lanlan-curvy-rhombohedron', 'lanlan-squished-skewb', 'lanlan-nested-cube', 'lanlan-x-skewb', 'lanlan-grid-skewb', 'moyu-fisher-skewb', 'qiyi-twisty-skewb', 'mf8-skewskewb'] },
      { name: 'Mixup Skewbs', puzzles: ['mfjs-meilong-polaris', 'mfjs-meilong-skewb-mixup-1', 'mfjs-meilong-skewb-mixup-2', 'mfjs-meilong-skewb-mixup-3', 'ze-domino-skewb', 'limcube-mixup-skewb-prism'] },
    ],
  },
  {
    id: 'corners',
    label: 'Dino, Redi, Rex & Ivy Cubes',
    turns: 'Single corners of a cube turn by a third. The cuts stay clear of the middle.',
    sections: [
      { name: 'Dino Cubes', puzzles: ['mf8-dino-cube', 'mf8-dino-cylinder', 'traiphums-dinomorphix', 'witeden-rainbow-cube', 'dayan-hydrangea', 'limcube-hollow-xo-cube'] },
      { name: 'Redi & Compy Cubes', puzzles: ['moyu-redi-cube', 'lanlan-honey-copter', 'mfjs-barrel-redi', 'yuxin-8-petals', 'evgeniy-curvy-dino', 'ze-circle-compy'] },
      { name: 'Several Layers at Each Corner', puzzles: ['okamoto-lattice-cube', 'aj-red-cotton', 'lanlan-mosaic-cube', 'carls-bubbloid-4x4x5', 'carls-bubbloid-5x5x4', 'kanyon-kaleidoscope-cuboctahedron'] },
      { name: 'Rex Cubes (Eight Round Corners)', puzzles: ['lanlan-rex-cube', 'qiyi-super-ivy', 'limcube-rexo-cube'] },
      { name: 'Ivy Cubes (Four Round Corners)', puzzles: ['qiyi-dimension-ivy', 'qiyi-six-spot-cube', 'aj-bubble-skewb', 'qiyi-ivy-mastermorphix'] },
    ],
  },
  {
    id: 'pyraminxes',
    label: 'Pyraminxes & Tetrahedra',
    turns: 'Tetrahedra whose corners or faces turn by a third.',
    sections: [
      { name: 'Pyraminxes, 2 to 6 Layers', puzzles: ['mefferts-tetraminx-mod', 'pyraminx', 'master-pyraminx', 'mefferts-vulcano', 'yuxin-5x5-pyraminx', 'shengshou-6x6-pyraminx'] },
      { name: 'Pyraminx Mods', puzzles: ['yuxin-penrose-pyraminx', 'cubetwist-bandaged-pyraminx', 'fanxin-pyraminx-v1', 'fanxin-pyraminx-v2', 'fanxin-pyraminx-v3', 'pyramonx', 'conaminx', 'slim-pyraminx'] },
      { name: 'Round Cuts & Discs', puzzles: ['moyu-pyraminx-duo', 'moyu-corner-twist-pyraminx', 'moyu-bead-pyraminx', 'moyu-boomerang-pyraminx', 'moyu-windmill-pyraminx', 'moyu-triangle-pyraminx', 'moyu-maple-leaf-pyraminx', 'qiyi-duomo-cube', 'qiyi-coin-pyraminx', 'calvins-crazy-pyraminx'] },
      { name: 'Turning Faces: Jing’s Pyraminx & Towers', puzzles: ['mefferts-flat-jing-pyraminx', 'shengshou-void-pyraminx', 'qiyi-tori-pyraminx', 'shengshou-4-layer-pyramid-tower', 'shengshou-5-layer-pyramid-tower', 'shengshou-6-layer-pyramid-tower', 'shengshou-7-layer-pyramid-tower'] },
      { name: 'Truncated Tetrahedra (War Drums & Hanoiminxes)', puzzles: ['sengso-war-drum-2', 'sengso-war-drum-4', 'sengso-war-drum-5', 'hanoiminx', 'void-hanoiminx'] },
      { name: 'Corners With Halves or Sixth Turns', puzzles: ['limcube-trefoil-1', 'limcube-circle-pyramorphix-i', 'limcube-circle-pyramorphix-ii', 'shengshou-q-platypus-3', 'diansheng-carnation-tetrahedron'] },
      { name: 'Jumbling Tetrahedra & Dipyramids', puzzles: ['dayan-shuangfeiyan', 'dayan-biyiniao', 'lanlan-star-pyraminx', 'mf8-oskar-more-madness-pyraminx'] },
    ],
  },
  {
    id: 'megaminxes',
    label: 'Megaminxes & Kilominxes',
    turns: 'Twelve axes through the faces of a dodecahedron. One turn is a fifth.',
    sections: [
      { name: 'Megaminxes, 1 to 17 Layers', puzzles: ['1x1-megaminx', 'megaminx', 'gigaminx', 'teraminx', 'petaminx', 'shengshou-examinx', 'shengshou-zettaminx', 'shengshou-yottaminx', 'shengshou-ronnaminx'] },
      { name: 'Kilominxes', puzzles: ['kilominx', 'master-kilominx', 'elite-kilominx', 'kilominx-8x8', 'manqube-rhombic-kilominx', 'megaminx-barrel-v1'] },
      { name: 'Curved, Split & Constrained Megaminxes', puzzles: ['evgeniy-curvy-megaminx', 'evgeniy-bubbleminx', 'aj-split-megaminx', 'mf8-constrained-megaminx'] },
      { name: 'Megaminxes in Other Shapes', puzzles: ['pillowed-hexaminx', 'galaxy-icosaminx', 'ahsoka-megaminx-ball', 'verypuzzle-megaminx-ball-c1', 'calvins-bai-niao', 'manqube-curvy-octahedron-megaminx'] },
      { name: 'Deep Cuts: Crystal, Starminx, Pentultimate', puzzles: ['pyraminx-crystal', 'mf8-starminx-2', 'mf8-curvy-starminx', 'mf8-void-megaminx-pentultimate', 'mf8-void-master-pentultimate', 'mf8-multi-dodecahedron', 'mf8-skewby-multi-dodecahedron', 'mf8-crystal-dreidel'] },
      { name: 'Sun Puzzles (Tenths of a Turn)', puzzles: ['mf8-sunminx', 'mf8-heavens-eyes', 'mf8-big-dipper', 'mf8-cullinan-cube'] },
    ],
  },
  {
    id: 'octahedra',
    label: 'Octahedra & Gem Cubes',
    turns: 'Octahedra whose faces, corners or edges turn, and DaYan’s Gem Cubes cut from them.',
    sections: [
      { name: 'Face-Turning Octahedra', puzzles: ['fto', 'master-fto'] },
      { name: 'Corner-Turning Octahedra', puzzles: ['cto', 'master-cto', 'mefferts-pyraminx-diamond', 'fanxin-3x3-octahedron', 'lanlan-4x4-octahedron', 'ji-dia-in-dia-octahedron'] },
      { name: 'Edge-Turning Octahedra', puzzles: ['lanlan-edge-turning-octahedron', 'verypuzzle-clover-octahedron', 'clover-octahedron-fragmentation', 'lanlan-clover-octahedron-cube'] },
      { name: 'DaYan Gem Cubes', puzzles: ['dayan-gem-1', 'dayan-gem-2', 'dayan-gem-3', 'super-gem-iii-cube-tetradecaminx', 'dayan-gem-4', 'dayan-gem-5', 'dayan-gem-6', 'dayan-gem-7', 'dayan-gem-8', 'dayan-gem-9', 'dayan-gem-10'] },
    ],
  },
  {
    id: 'solids',
    label: 'Dodecahedra & Icosahedra',
    turns: 'Dodecahedra whose corners or edges turn, and icosahedra with turning corners, faces or edges.',
    sections: [
      { name: 'Corner-Turning Dodecahedra', puzzles: ['mf8-starminx-1', 'meilong-rediminx', 'mf8-bauhinia-rex-dodecahedron', 'mf8-bauhinia-ball', 'aj-bauhinia-dodecahedron-ii', 'aj-4x4-curvy-dinominx', 'mf8-vergo-pentagram', 'fangshi-limcube-void-star-wheel'] },
      { name: 'Edge-Turning Dodecahedra', puzzles: ['mf8-helicopter-dodecahedron', 'yuxin-petal-dodecahedron', 'verypuzzle-clover-dodecahedron'] },
      { name: 'Corner-Turning Icosahedra', puzzles: ['mf8-icosaminx', 'mf8-icosamate', 'mf8-regular-astrominx', 'evgeniy-icosahedron-standard'] },
      { name: 'Face-Turning Icosahedra', puzzles: ['mf8-radiolarian', 'mf8-eitans-star', 'mf8-oskars-icosaix', 'aj-clover-icosahedron-12-color', 'verypuzzle-icosahedron-chaotic'] },
      { name: 'Edge-Turning Icosahedra', puzzles: ['yuxin-petal-icosahedron', 'yuxin-petal-icosahedron-ultimate', 'shengshou-3-layer-helicopter-icosahedron', 'shengshou-5-layer-helicopter-icosahedron', 'verypuzzle-clover-icosahedron-d1'] },
    ],
  },
  {
    id: 'balls',
    label: 'Tuttminxes & Puzzle Balls',
    turns: 'Footballs and rounder balls with twenty to sixty-two axes. Hexagons, pentagons and edges turn.',
    sections: [
      { name: 'Tuttminxes & Footballs', puzzles: ['verypuzzle-classical-tuttminx', 'verypuzzle-speed-tuttminx', 'verypuzzle-void-tuttminx', 'verypuzzle-wandering-tuttminx', 'verypuzzle-lovebird', 'zepuzzles-hexecontaminx', 'verypuzzle-tuttminx-f2', 'verypuzzle-gigatuttminx', 'yuxin-20-axis-soccer-cube', 'xj-tutt-starminx'] },
      { name: 'Rhombic Tuttminxes (Pentagons & Edges)', puzzles: ['verypuzzle-rhombic-tuttminx', 'verypuzzle-rhombic-tuttminx-f1', 'verypuzzle-rhombic-tuttminx-f2', 'verypuzzle-rhombic-tuttminx-66', 'verypuzzle-giga-rhombic-tuttminx'] },
      { name: 'Stingrays (Corners or Hexagons & Edges)', puzzles: ['verypuzzle-stingray', 'verypuzzle-big-stingray', 'verypuzzle-big-stingray-f1', 'verypuzzle-big-stingray-f2'] },
      { name: 'Crazy Choppers, CORD & Sixty-Two Axes', puzzles: ['verypuzzle-crazy-chopper', 'verypuzzle-crazy-chopper-f1', 'verypuzzle-cord', 'verypuzzle-icosahedron-77', 'verypuzzle-truncated-icosidodecahedron', 'verypuzzle-void-truncated-icosidodecahedron'] },
    ],
  },
  {
    id: 'edges',
    label: 'Copters & Clover Cubes',
    turns: 'The edges turn by a half, along flat or curved cuts. Most of them jumble.',
    sections: [
      { name: 'Helicopters & Curvy Copters', puzzles: ['z-helicopter-cube', 'z-corner-cut-helicopter-cube', 'curvy-copter', 'curvy-copter-plus', 'mf8-curvy-copter-iii', 'mf8-3x3-curvy-copter', 'mf8-deceth-cube', 'mf8-helicopter-ball', 'smaz-2x2-curvy-chop-cube', 'manish-cubo-copter-plus', 'manish-hexacopter', 'dayan-12-axis-puzzle-ball'] },
      { name: 'Clover Cubes', puzzles: ['qiyi-clover-cube', 'qiyi-clover-cube-plus', 'lee-super-clover-plus', 'lanlan-master-clover-cube', 'lanlan-sunflower-cube', 'aj-clover-mastermorphix-plus'] },
      { name: 'Copters With Turning Corners', puzzles: ['yuxin-corner-helicopter-2x2', 'tangram-cube', 'tangram-cube-extreme', 'lanlan-flower-copter', 'lanlan-butterflower-cube'] },
      { name: 'Copters Crossed With a Skewb', puzzles: ['limcube-fission-skewb', 'mf8-twins-skewb', 'mf8-skewby-copter-plus', 'limcube-skewby-copter-extreme'] },
      { name: 'Morpho & Venom Cubes', puzzles: ['fangshi-limcube-morpho-helenor-octavia', 'fangshi-limcube-morpho-deidamia', 'fangshi-limcube-morpho-helena', 'fangshi-limcube-morpho-marinita', 'fangshi-limcube-venom-cube'] },
      { name: 'Rhombic Bodies (Faces for Edges)', puzzles: ['lanlan-12-axis-dodecahedron', 'rhomdo-plus', 'xj-curvy-face-turning-rhombic-triacontahedron-plus', 'verypuzzle-rhombic-triacontahedron-f1'] },
    ],
  },
  {
    id: 'hybrids',
    label: 'Hybrids',
    turns: 'Two puzzles in one: the layers of a cube turn, and so do its corners or something else.',
    sections: [
      { name: '3×3×3 + Corners', puzzles: ['diansheng-corner-turning-3x3', 'mf8-unicorn-cube', 'shattered-eye-cube', 'mf8-grilles-i', 'mf8-grilles-2', 'limcube-3x3-dreidel', 'fangshi-limcube-3x3-dreidel-v2'] },
      { name: '3×3×3 + Skewb', puzzles: ['limcube-crucis-cube-v1', 'limcube-hexagram-octahedron'] },
      { name: '2×2×2 + Skewb', puzzles: ['limcube-superz', 'limcube-wonderz', 'limcube-hyperv', 'limcube-cakez', 'limcube-2x2-maple-leaf-cube', 'mf8-skewby-2x2-octahedron', 'fangshi-kaleidoscope-hex-prism', 'limcube-2x2-transform-rhombohedron-ii', 'limcube-rhombohedron-iii'] },
      { name: 'With Wheels or Megaminx Corners', puzzles: ['tornado-wheel-cube', 'lantern-wheel-cube', 'multi-star-wheel-cube', 'witeden-rainbow-plus-cube', 'witeden-2x2-megaminx'] },
    ],
  },
  {
    id: 'bermuda',
    label: 'Bermuda Puzzles',
    turns: 'Triangles and other odd pieces in the faces. A face can turn only while they stand right.',
    sections: [
      { name: 'Bermuda Cubes', puzzles: ['dayan-bermuda-cube-mercury', 'dayan-bermuda-cube-venus', 'dayan-bermuda-cube-earth', 'dayan-bermuda-cube-mars', 'dayan-bermuda-cube-jupiter', 'dayan-bermuda-cube-saturn', 'dayan-bermuda-cube-uranus', 'dayan-bermuda-cube-neptune', 'dayan-bermuda-barrel', 'dayan-bermuda-house-i', 'dayan-bermuda-house-ii', 'dayan-bermuda-sunflower'] },
      { name: 'Bermuda Pyraminxes & Flowers', puzzles: ['fenz-bermuda-pyraminx-mercury', 'fenz-bermuda-pyraminx-venus', 'fenz-bermuda-pyraminx-earth', 'fenz-bermuda-flower-mercury', 'fenz-bermuda-flower-venus', 'fenz-bermuda-flower-earth', 'fenz-bermuda-flower-mars'] },
      { name: 'Bermuda Megaminxes', puzzles: ['dayan-bermuda-megaminx-mercury', 'dayan-bermuda-megaminx-venus', 'dayan-bermuda-megaminx-earth', 'dayan-bermuda-megaminx-mars', 'dayan-bermuda-megaminx-jupiter', 'dayan-bermuda-megaminx-saturn', 'dayan-bermuda-megaminx-uranus', 'dayan-bermuda-megaminx-neptune'] },
    ],
  },
  {
    id: 'mixups',
    label: 'Mixup Cubes',
    turns: 'Layers also stop part-way through a quarter turn, so edges and centres trade places.',
    sections: [
      { name: 'Mixup Cubes', puzzles: mixups('3x3-mixup', '3x3-mixup-plus', '3x3-mixup-edge-split', '3x3-mixup-30deg', '3x3x4-mixup', '3x3x4-mixup-plus', '3x3x4-mixup-edge-split', '4x4x3-mixup', '4x4x3-mixup-plus', '4x4x3-mixup-edge-split', '4x4-mixup', '4x4-mixup-plus', '4x4-mixup-edge-split', 'witeden-wormhole-i') },
      { name: 'LimCube Mixups', puzzles: mixups('limcube-3x3-mixup-ultimate', 'limcube-master-mixup-0', 'limcube-master-mixup-i', 'limcube-master-mixup-ii', 'limcube-master-mixup-iii', 'limcube-master-mixup-vii', 'limcube-4x4-mixup-i', 'limcube-4x4-mixup-ii', 'limcube-4x4-mixup-iv') },
      { name: 'Son-Mum Cubes', puzzles: mixups('3x3-son-mum-v1', 'son-mum-v2', '4x4-son-mum-v1', '4x4-son-mum-v2', '4x4-son-mum-v3', 'son-mum-hybrid') },
      { name: 'Octahedral & Icosahedral Mixups', puzzles: mixups('octahedral-mixup-1', 'octahedral-mixup-1-plus', 'octahedral-mixup-2', 'mike-armbrust-octahedral-mixup', 'octahedral-mixup-3', 'octahedral-mixup-4', 'octahedral-mixup-30deg', 'icosahedral-mixup') },
      { name: 'Faces That Stop at 45° (Sun, Bagua, Quantum)', puzzles: ['mf8-sun-cube', 'mf8-sun-cube-bandaged', 'dayan-bagua-cube', 'pitcher-octo-star', 'limcube-crucis-mixup-cube', 'mf8-quantum-cube-v1', 'mf8-quantum-cube-v2', 'mf8-quantum-cube-v3', 'mf8-quantum-cube-v4'] },
    ],
  },
  {
    id: 'tilted',
    label: 'Tilted Axes',
    turns: 'The axes lean away from the faces, edges and corners. Hardly any turn brings the shape back.',
    sections: [
      { name: 'Leaning Cubes', puzzles: ['oskar-sloppy-3x3x3', 'pitcher-insanity-cube', 'pitcher-4-corner', 'lanlan-4-corners'] },
      { name: 'Andromeda (Whirled Axes)', puzzles: ['lanlan-andromeda-cube', 'andromeda-dodecahedron', 'andromeda-dodecahedron-plus'] },
      { name: 'DaYan Hexadecagons', puzzles: ['dayan-12-axis-hexadecagon', 'dayan-16-axis-hexadecagon', 'dayan-30-axis-hexadecagon', 'dayan-30-axis-wheels-of-wisdom'] },
      { name: 'Jumbling Prisms', puzzles: ['galaxy-hexastar-prism', 'jumble-prism-1'] },
    ],
  },
  {
    id: 'gears',
    label: 'Gear Puzzles',
    turns: 'Toothed pieces roll on each other, so one turn drives others.',
    sections: [
      { name: 'Gear Cubes & Balls', puzzles: ['qiyi-speed-gear-cube', 'hellocube-gear-cube-extreme', 'qiyi-crazy-gear-cube', 'timur-gear-cube-extreme', 'lanlan-geary-cube', 'gear3:gear-ball', 'qiyi-gear-ball', 'gear3:gear-barrel', 'gear3:gear-egg', 'qiyi-2x2-gear-cube', 'brams-gear-2x2', 'brams-gear-2x2-plus', 'gear-shift', 'gear-5x5', 'geared-mixup', 'davids-gear-cube', 'maltese-gear-cube', 'timur-gear-skewb', 'lanlan-gear-honey-copter'] },
      { name: 'Gear Orbits', puzzles: ['sam-gear-orbit-cube', 'sam-gear-orbit-city-cube', 'sam-gear-orbit-bandaged-2', 'sam-gear-orbit-bandaged-4'] },
      { name: 'Gears in Other Solids', puzzles: ['gear3:gear-mastermorphix', 'gear3:lanlan-gear-tetra-pyramid', 'heshu-gear-pyraminx', 'gear3:lanlan-gear-octahedron', 'timur-gear-octahedron', 'gear3:lanlan-gear-hexagonal-prism', 'gear3:lanlan-gear-hexagonal-dipyramid', 'gear3:lanlan-gear-rhombic-dodecahedron', 'gear3:lanlan-gear-tetrakaidecahedron', 'gear3:lanlan-gear-hexadecahedron', 'lanlan-gear-megaminx'] },
    ],
  },
  {
    id: 'square1',
    label: 'Square-1 & Cheeses',
    turns: 'Layers of wedges that turn in small steps, and a slice through all of them.',
    sections: [
      { name: 'Square-0 and Square-1', puzzles: ['shengshou-mr-m-square-0', 'square-1', 'mf8-super-square-1', 'kanyon-square-equal', 'kanyon-2x3-square-1', 'kanyon-2x2-constrained-square-1', 'kanyon-bandaged-circle-square-1', 'fanxin-nautilus-cube', 'aj-dino-square-1', 'ji-sq1-time-machine'] },
      { name: 'Square-2 to Square-8', puzzles: ['calvins-square-2', 'lee-square-2-barrel', 'lee-square-2-shift-cube', 'calvins-square-3-plus-v1', 'ylogic-square-4', 'square-5-cube-3-layers', 'ge-square-5-5-layers', 'ge-square-5-plus', 'lam-curvy-square-5', 'ge-square-8-3-layers'] },
      { name: 'With Three to Eight Sides', puzzles: ['kanyon-triangle-1', 'kanyon-curvy-pentagon-1', 'kanyon-hexagon-0', 'kanyon-hexagon-0-tower', 'kanyon-hexagon-1', 'kanyon-heptagon-1', 'kanyon-octagon-1'] },
      { name: 'Crossed With a 2×2×2', puzzles: ['witeden-sq224', 'sq224-plus', 'ji-2x2x6-sq2', 'square-wheel-2x2-ji-mod'] },
      { name: 'Cheeses & the Masterball', puzzles: ['lefun-2-layered-cheese-puzzle', 'ayi-3-layered-cheese-puzzle', 'kanyon-square-honeycomb', 'calvins-x-2x2-v2', 'calvins-x-2x2-v3', 'diansheng-2-layer-super-square-star', 'lee-3-axis-mutabilis-pyraminx', 'masterball'] },
    ],
  },
  {
    id: 'clocks',
    label: 'Clocks',
    turns: 'Nothing changes place: wheels and pins set the hands of many dials.',
    sections: [
      { name: 'Square Clocks, 3×3 to 8×8', puzzles: ['qiyi-magnetic-clock', 'cube4you-3x3-clock-plus', 'cube4you-4x4-clock', 'cube4you-maze-4x4-clock', 'cube4you-5x5-clock', 'cube4you-5x5-clock-plus', 'cube4you-clock-21', 'cube4you-6x6-clock', 'cube4you-7x7-clock', 'cube4you-7x7-plus-clock', 'cube4you-8x8-clock', 'cube4you-8x8-maze-clock'] },
      { name: 'Uni-Wheel Clocks', puzzles: ['cube4you-4x4-uni-wheel-clock', 'cube4you-5x5-uni-wheel-clock', 'cube4you-6x6-uni-wheel-clock', 'cube4you-hexagram-19-uni-wheel-clock'] },
      { name: 'Triangle, Pentagon, Hexagon & Star Clocks', puzzles: ['qiyi-triangle-clock', 'cube4you-triangle-10-clock', 'cube4you-pentagon-clock', 'qiyi-pentagram-clock', 'cube4you-hexagram-13-clock', 'cube4you-hexagram-19-clock', 'cube4you-hexagram-22-clock', 'cube4you-hexagram-37-clock'] },
    ],
  },
  {
    id: 'joined',
    label: 'Siamese Puzzles',
    turns: 'Two or more puzzles grown together, which share some of their pieces.',
    sections: [
      { name: 'Siamese Cubes', puzzles: ['glubicle-double-2x2', 'glubicle-double-3x3', '3x3-double-cube-1', '3x3-double-cube-2', '3x3-double-cube-3', '4x4-double-cube', '5x5-double-cube', 'hybrid-siamese-3x3-2x2', 'hybrid-siamese-4x4-3x3', '3x3-triple-cube-1', '3x3-triple-cube-2', 'conjoined-triple-3x3', 'muscle-man', 'benjy-siamese-octagon', 'siamese-octagon-cube', 'siamese-cube-octagon-cube', 'siamese-octagon-cube-octagon'] },
      { name: 'Cubes Grown Into Each Other', puzzles: ['calvins-evil-twin-4x4', 'devil-twin-5x5', 'tony-overlapping-cube', 'tony-v-dome-cube', 'tony-v-robot-cube', 'tony-trophy-infinity-cube', 'eitans-tricube'] },
      { name: 'Siamese Pyraminxes & Megaminxes', puzzles: ['double-pyraminx-v1', 'double-pyraminx-v2', 'double-megaminx', 'triple-megaminx'] },
    ],
  },
  {
    id: 'circles',
    label: 'Crossing Circles & Rings',
    turns: 'Discs or rings of pieces that cross and swap what lies where they meet.',
    sections: [
      { name: 'Crossing Circles & Rings of Balls', puzzles: ['kanyon-2-circle-puzzle', 'kanyon-wavy-2-circle-puzzle', 'pocket-quatrium', 'pocket-tritium', '9p-ring', 'hungarian-rings', 'bauhinium', 'bauhinium-plus', 'curvystar', 'oskar-screw-enigma', 'verypuzzle-seven-star-ufo', 'verypuzzle-hex-shaper', 'verypuzzle-eliac', 'verypuzzle-snow-mystery', 'verypuzzle-super-star'] },
      { name: 'Geraniums (Crossing Circles That Block)', puzzles: ['verypuzzle-mini-geranium', 'verypuzzle-pocket-geranium', 'verypuzzle-geranium', 'verypuzzle-geranium-plus', 'verypuzzle-geranium-v', 'verypuzzle-geranium-w', 'verypuzzle-olympic-geranium', 'verypuzzle-butterfly-geranium', 'verypuzzle-super-geranium', 'verypuzzle-super-geranium-plus'] },
      { name: 'Arecibo Circles', puzzles: ['arecibo', 'arecibo-plus', 'rainbow-arecibo', 'rainbow-arecibo-plus', 'pyramium', 'verypuzzle-algol'] },
    ],
  },
] as const satisfies readonly PuzzleCategory[];

export type LibraryCategoryId = (typeof CLASSIFICATION)[number]['id'];

export interface Placement {
  readonly category: LibraryCategoryId;
  readonly subGroup: string;
  /** Position in the whole list. */
  readonly rank: number;
}

let rank = 0;
/** Library id -> where it stands. */
export const PLACEMENTS: ReadonlyMap<string, Placement> = new Map(
  CLASSIFICATION.flatMap((c) => c.sections.flatMap((s) => (s.puzzles as readonly string[]).map((id): [string, Placement] => [id, { category: c.id, subGroup: s.name, rank: rank++ }]))),
);
