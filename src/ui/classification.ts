/**
 * Where every puzzle stands in the library. This is the only place that says so.
 *
 * A puzzle is filed under its mechanism: the axes it turns about and how far one turn goes. What it looks like does not
 * count, so a 3×3×3 inside a star stands with the cube shape mods and a Megaminx inside an icosahedron with the Megaminxes.
 * Each category says in `turns` what all its puzzles have in common, each group what sets it apart.
 *
 * To add a puzzle, put its library id (`cuboid:3x3x3`, `mixup:3x3-mixup`, `gear3:gear-ball`, or the id of its address)
 * into one group. tests/classification.test.ts fails for a puzzle that stands nowhere or twice.
 */
export interface PuzzleSection {
  readonly name: string;
  readonly puzzles: readonly string[];
}

export interface PuzzleCategory {
  readonly id: string;
  readonly label: string;
  /** What turns, in one short sentence: shown under the category's name. */
  readonly turns: string;
  readonly sections: readonly PuzzleSection[];
}

const cuboids = (...ids: string[]) => ids.map((id) => `cuboid:${id}`);
const mixups = (...ids: string[]) => ids.map((id) => `mixup:${id}`);
const cube = (n: number) => `cuboid:${n}x${n}x${n}`;
const cubes = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => cube(from + i));

export const CLASSIFICATION = [
  {
    id: 'cubes',
    label: 'N×N×N Cubes',
    turns: 'Cubes cut into equal layers. Every layer takes quarter turns.',
    sections: [
      { name: '2×2×2 to 7×7×7', puzzles: cubes(2, 7) },
      { name: '8×8×8 to 13×13×13', puzzles: cubes(8, 13) },
      { name: '14×14×14 to 21×21×21', puzzles: cubes(14, 21) },
      { name: 'Special Builds', puzzles: ['qiyi-sail-3x3', 'qiyi-sail-2x2', 'qiyi-sail-4x4', 'qiyi-sail-5x5', 'qiyi-sail-7x7', 'meilong-clover-3x3', 'david-tricky-cube', 'yj-diamond-cube', 'ghost-hand-phoenix-3x3'] },
      { name: '3×3×3 With Special Stickers or Cuts', puzzles: ['super-triangle-cube-3x3', 'vk-3x3-sloping-frame-cube-2-solutions', 'grey-matter-3x3-bastinazo-cube', 'mfjs-pandora-cube', 'mefferts-venus-cube'] },
      { name: 'Cubes With Extra Turning Parts', puzzles: ['time-machine', 'os-cube', 'qiyi-pentacle', 'verypuzzle-slip-3x3', 'moyu-wheel-of-time', 'moyu-axis-time-wheel', 'moyu-fisher-time-wheel', 'diansheng-galaxy-2x2-magic-wheel', 'square-wheel-2x2-ji-mod', 'sq224-plus', 'dayan-wheels-of-wisdom', 'mf8-double-crazy-cube'] },
      { name: 'Crazy Cubes (Circles That Stay): 2×2×2 and 3×3×3', puzzles: ['mf8-crazy-2x2-plus-type-000', 'mf8-crazy-2x2-plus-type-001', 'mf8-crazy-2x2-plus-type-011', 'shengshou-crazy-2x2', 'shengshou-full-function-crazy-2x2', 'super-crazy-2x2', 'dayan-mf8-crazy-3x3-2-faces', 'dayan-mf8-crazy-3x3-4-faces', 'shengshou-crazy-3x3', 'calvins-full-function-crazy-3x3-center-locking'] },
      { name: 'Crazy 3×3×3 Plus: the Eight Planets', puzzles: ['dayan-mf8-crazy-3x3-plus-mercury', 'dayan-mf8-crazy-3x3-plus-venus', 'dayan-mf8-crazy-3x3-plus-earth', 'dayan-mf8-crazy-3x3-plus-mars', 'dayan-mf8-crazy-3x3-plus-jupiter', 'dayan-mf8-crazy-3x3-plus-saturn', 'dayan-mf8-crazy-3x3-plus-uranus', 'dayan-mf8-crazy-3x3-plus-neptune'] },
      { name: 'Crazy Cubes: 4×4×4 and 5×5×5', puzzles: ['shengshou-crazy-4x4', 'shengshou-crazy-4x4-v2', 'shengshou-crazy-4x4-v3', 'shengshou-crazy-5x5-v1', 'shengshou-crazy-5x5-v2', 'shengshou-crazy-5x5-v3', 'shengshou-crazy-5x5-v4'] },
    ],
  },
  {
    id: 'cuboids',
    label: 'Cuboids & Prisms',
    turns: 'Boxes and prisms with unequal sides. Some layers take only half turns.',
    sections: [
      { name: 'Floppies (1×N×M)', puzzles: cuboids('1x1x2', '1x1x3', '1x1x4', '1x2x3', '2x2x1', '1x3x3', '1x3x3-super', '1x4x4', '1x5x5', '1x6x6', '1x7x7') },
      { name: 'Dominoes & Flats', puzzles: [...cuboids('3x3x2', '4x4x2', '4x4x3', '5x5x3', '5x5x4'), 'diansheng-crazy-3x3x2', 'z-christmas-tree-3x2x1'] },
      { name: '2×2×N Towers', puzzles: cuboids('2x2x3', '2x2x4', '2x2x5', '2x2x6', '2x2x7') },
      {
        name: '3×3×N Towers',
        puzzles: cuboids('3x3x4', '3x3x4-cubic', '3x3x5', '3x3x5-cubic', '3x3x6', '3x3x7', '3x3x7-cubic', '3x3x8', '3x3x9', '3x3x9-cubic', '3x3x9-ii', '3x3x10-i', '3x3x10-ii', '3x3x11-i', '3x3x11-ii', '3x3x13-i', '3x3x13-ii', '3x3x15-i', '3x3x15-ii', '3x3x17-i', '3x3x17-ii'),
      },
      { name: '4×4×N Towers', puzzles: cuboids('4x4x5', '4x4x6') },
      { name: 'Bricks With Three Different Sides', puzzles: cuboids('2x3x4', '2x3x5', '2x4x6', '3x4x5', '4x5x6', '3x5x7-extended') },
      { name: 'Centre-Shifted (i-Cubes)', puzzles: [...cuboids('2x2x3-shifted', '2x2x5-shifted', '2x2x6-shifted', '2x2x7-shifted', '3x3x4-icube', '3x3x5-shifted', '3x3x6-shifted'), 'crazybad-4x4x5'] },
      { name: 'Roadblock & Camouflage', puzzles: [...cuboids('3x3x5-roadblock-v1', '3x3x5-roadblock-v2', '3x3x7-roadblock-v1', '3x3x7-roadblock-v2'), 'witeden-roadblock-1', 'witeden-roadblock-2', ...cuboids('3x3x2-camouflage', '4x4x2-camouflage'), 'witeden-camouflage-3x3x3'] },
      { name: 'Hidden Layers', puzzles: ['witeden-camouflage-2x2x3-1', 'witeden-camouflage-2x2x3-2', 'witeden-camouflage-3x3x4', 'xu-mirror-camouflage-2x3x4', 'lee-camouflage-mirror-4x4x4', 'xu-stealth-3x4x5', 'xu-stealth-4x4x4'] },
      { name: 'Crosses & Capped 3×3×5s', puzzles: ['x-cube-master', ...cuboids('3x3x5-l-cube', '3x3x5-t-cube', '3x3x5-trio', '3x3x5-crossoid', '3x3x5-temple', '3x3x5-cross')] },
      {
        name: 'Super Cuboids (Turning Circles)',
        puzzles: cuboids('2x2x4-super', '3x3x3-super', '3x3x4-super', '3x3x4-super-01', '3x3x4-super-icube', '3x3x5-super-i', '3x3x5-super-ii', '3x3x5-super-00', '3x3x5-super-01', '3x3x5-super-cuboid', '3x3x5-super-semi', '3x3x5-super-l-cube', '3x3x5-super-t-cube', '3x3x5-super-trio', '3x3x5-super-crossoid', '3x3x5-super-temple', '3x3x6-super', '4x4x6-super'),
      },
      { name: 'Triangular Prisms', puzzles: ['j2-triangular-prism', 'shengshou-2-layer-pentahedron', 'shengshou-3-layer-pentahedron', 'shengshou-4-layer-pentahedron', 'mf8-pentahedron', 'mf8-5-layer-pentahedron'] },
      { name: 'Crazy Pentahedra (Prisms With Circles)', puzzles: ['mf8-crazy-pentahedron-mercury', 'mf8-crazy-pentahedron-venus', 'mf8-crazy-pentahedron-earth', 'mf8-crazy-pentahedron-mars', 'mf8-crazy-pentahedron-jupiter', 'mf8-crazy-pentahedron-saturn', 'mf8-crazy-pentahedron-uranus', 'mf8-crazy-pentahedron-neptune', 'mf8-crazy-5-layer-pentahedron'] },
      { name: 'Pentagonal Prisms & Stars', puzzles: ['yj-star-barrel', 'shengshou-7-axis-3x3-cube', 'lanlan-five-star'] },
    ],
  },
  {
    id: 'shapemods',
    label: 'Cube Shape Mods',
    turns: 'The turns of a cube or cuboid inside another body.',
    sections: [
      { name: 'Mirror Cubes', puzzles: ['manqube-3x5x7-mirror-cube', 'manqube-3x5x7-curvy-mirror-cube', 'calvins-horror-mirror-2x2', 'qiyi-2x2-mirror-cube', 'calvins-irregular-cube', 'yj-inequilateral-3x3', 'mfjs-asymmetric-cube', 'z-3x3-mirror-blocks', 'lee-mirror-4x4x4-cube', 'lee-mirror-5x5x5-magnetic-cube', 'lee-mirror-7x7-cube', 'lee-super-mirror-4x4', 'xu-ai-bandaged-mirror-4x4', 'manqube-4x4-burr-mirror', 'manqube-5x5-burr-mirror', 'manqube-4x4-penrose-mirror', 'manqube-4x4-curvy-mirror', 'lee-mirror-crazy-3x3x2', 'lee-3x3x2-split-mirror-cube', 'bump-meson-cube-6x6-xu-mod', 'lee-crazy-mirror-2x2', 'shengshou-crazy-mirror-3x3', 'ziina-mirror-illusion-3x3', 'calvins-horror-mirror-3x3x3-cube'] },
      { name: 'Ghost Cubes', puzzles: ['fangshi-limcube-2x2-ghost-cube-v1', 'fangshi-limcube-2x2-ghost-cube-v2', 'limcube-2x2-ghost-cube', 'lee-ghost-fisher-2x2', 'lee-ghost-windmill-2x2', 'calvins-ghost-heart-2x2', 'lee-ghost-cube-3x3x2', 'lee-ghost-crazy-3x3x2', 'lee-ghost-cube-4x4', 'lee-ghost-cube-5x5', 'lee-ghost-cube-6x6', 'lee-ghost-cube-7x7', 'ninja-ghost-cube', 'mefferts-ghost-hedgehog', 'manqube-3x3-hexagonal-ghost', 'manqube-3x3-hexagonal-bipyramid-ghost', 'manqube-4x4-hexagonal-bipyramid-ghost', 'manqube-3x3-octahedron-ghost', 'manqube-4x4-octahedron-ghost', 'manqube-4x4-dodecahedron-ghost', 'manqube-4x4-icosahedron-ghost'] },
      { name: 'Fisher Cubes', puzzles: ['manqube-3x5x7-fisher-cube', 'lee-2x2-fisher-cube-1', 'lee-dual-fisher-2x2', 'yj-fisher-cube', 'calvins-lite-super-fisher-cube-v1', 'calvins-lite-super-fisher-cube-v2', 'super-fisher-3x3-cube', 'calvins-4x4-fisher-cube', 'lee-5x5x5-fisher-cuboid-tiled', 'lee-6x6-fisher-cuboid', 'lee-dual-fisher-5x5', 'lee-dual-fisher-6x6', 'chester-4x4-halfish-cube', 'chester-4x4-halfish-cube-ii', 'calvins-bao-niao-chao-feng-fisher-cube', 'moyu-crazy-fisher-cube', 'lee-crazy-fisher-2x2', 'zepuzzles-crazy-fisher-2x3x3-tiled', 'shengshou-phoenix-cube'] },
      { name: 'Windmill Cubes', puzzles: ['lee-2x2-windmill-cube', 'yj-windmill-cube', 'lefun-4x4-windmill-cube', 'chester-4x4-windmill-ultimate-cube', 'calvins-4x4-windmill-cube-extreme', 'moyu-crazy-windmill-cube', 'lee-crazy-windmill-2x2', 'lanlan-curvy-windmill-cube'] },
      { name: 'Wall Cubes (Layers of Two Puzzles)', puzzles: ['calvins-fisher-wall-cube-i', 'calvins-fisher-wall-cube-ii', 'calvins-fisher-wall-cube-iii', 'calvins-windmill-wall-cube-i', 'calvins-windmill-wall-cube-ii', 'calvins-windmill-wall-cube-iii'] },
      { name: 'Axis Cubes', puzzles: ['manqube-3x5x7-axis-cube', 'lee-2x2-axis-cube-1', 'z-axis-cube', 'cubestyle-4x4-axis-cube', 'lee-axis-cube-5x5', 'lee-axis-cube-6x6', 'diansheng-galaxy-squished-3x3', 'diansheng-x2-cube', 'diansheng-galaxy-squished-2x2', 'diansheng-galaxy-squished-4x4', 'diansheng-blade-cube', 'diansheng-ufo-cube', 'lanlan-ddr-pillowed-3x3-rhombohedron'] },
      { name: 'Duo Cubes (3×3×5s With Half Layers)', puzzles: ['mf8-duo-axis-cube', 'wu-duo-axis-cube-ii', 'wu-duo-trapezoid-edge-cube', 'wu-duo-slice-cube', 'wu-duo-hexagonal-cylinder', 'aj-duo-ghost-cube'] },
      { name: 'Hexagonal Mods', puzzles: ['fanxin-hexagonal-prism', 'diansheng-shield-cube', 'diansheng-3x3-hexagonal-dipyramid', 'diansheng-3x3-4-corner-hexagonal-dipyramid', 'diansheng-4x4-hexagonal-dipyramid', 'aj-master-hexagonal-prism', 'aj-master-hexagonal-prism-iii'] },
      { name: 'Mastermorphixes', puzzles: ['yj-mastermorphix', 'lefun-megamorphix', 'shengshou-gigamorphix', 'shengshou-6x6-mastermorphix', 'shengshou-7x7-mastermorphix', 'shengshou-8x8-mastermorphix', 'shengshou-9x9-mastermorphix', 'shengshou-10x10-mastermorphix'] },
      { name: 'Cubes Inside a Tetrahedron', puzzles: ['limcube-discrete-pyraminx', 'zepuzzles-tricky-pyraminx', 'qiyi-clover-pyraminx', 'lefun-gemini-pyraminx', 'qiyi-pyramorphix', 'mozhi-pyramorphinx', 'fangshi-limcube-2x2-transform-pyraminx', 'fangshi-limcube-2x2-frame-pyraminx', 'aj-pyramid'] },
      { name: 'Cubes Inside an Octahedron', puzzles: ['cto', 'master-cto', 'fanxin-3x3-octahedron', 'diansheng-dual-octahedron', 'lanlan-4x4-octahedron', 'ji-dia-in-dia-octahedron', 'mefferts-pyraminx-diamond'] },
      { name: 'Cubes Inside a Prism or Rhombic Dodecahedron', puzzles: ['maru-octagonal-prism', 'lanlan-3x3-diamond', 'lanlan-rhombic-dodecahedron', 'aj-triangular-prism', 'aj-master-triangular-prism'] },
      { name: 'Cubes Inside a Star or Dodecahedron', puzzles: ['calvins-pyraminx-star-2x2', 'mefferts-pyrastar', 'troy-3d-star', 'troy-truncated-3d-star', 'mefferts-4d8', 'qj-skewb-megaminx', 'xinglun-star-2x2', 'lanlan-2x2-dodecahedron'] },
      { name: 'Barrels, Cylinders & Stars', puzzles: ['z-barrel-cube', 'z-3x3-cylinder', 'yj-star-cube', 'calvins-lite-super-star-cube'] },
      { name: '2×2×2s in a House or a Block', puzzles: ['diansheng-2x2-house-circus', 'zepuzzles-levinstone-2x2'] },
      { name: 'Round, Spiky & Twisted Cubes', puzzles: ['z-wave-3x3', 'diansheng-spiral-3x3', 'lanlan-cane-ball', 'lanlan-scopperil', 'lanlan-wolf-tooth-cube', 'armadillo-cube', 'ziina-twisty-3x3', 'lefun-deformed-3x3-centrosphere', 'z-penrose-3x3', 'eitans-twist-cube', 'eitans-fishertwist-cube', 'mfjs-dna-3x3', 'mfjs-fisher-dna-cube', 'mfjs-windmill-dna-cube', 'calvins-twisted-2x2', 'diansheng-galaxy-barrel-2x2', 'diansheng-galaxy-penrose-2x2', 'zepuzzles-devil-fruit-2x2-v1', 'zepuzzles-devil-fruit-2x2-v2'] },
      { name: 'Cubes With Pieces Left Out', puzzles: ['mfjs-geo-cube-a', 'mfjs-geo-cube-b', 'mfjs-geo-cube-c'] },
      { name: 'Houses', puzzles: ['fangcun-house-cube-i', 'fangcun-house-cube-ii', 'fangcun-house-cube-iii', 'calvins-inverted-house-cube', 'calvins-monster-house-cube'] },
      { name: 'Two Cubes Combined', puzzles: ['chester-4x4-megamorphix-in-cube', 'calvins-4x4-glassy-house-cube-i', 'calvins-4x4-inverted-glassy-house-cube-i', 'calvins-sydney-opera-house-4x4-i', 'calvins-4x4-inverted-glassy-house-cube-v3', 'calvins-4x4-inverted-glassy-house-cube-v4', 'calvins-noah-ark-4x4', 'calvins-sydney-opera-house-3x3-v1', 'calvins-sydney-opera-house-3x3-v2', 'tony-ufo-cube-5x5', 'tony-pineapple-cube'] },
      { name: 'Cuboids in Other Shapes', puzzles: ['lefun-3x3x2-pie', 'calvins-3x3x5-fisher-barrel-cuboid', 'calvins-3x3x5-fisher-rocket-v1', 'calvins-3x3x5-fisher-star-cuboid', 'zoneden-octic', 'calvins-4x4x5-fisher-cuboid-center-shifted', 'crazybad-4x4x6-fisher-cuboid', 'sidgman-2x4x6-fisher-cuboid', 'sidgman-2x4x6-fisher-brick-wall-cube', 'sidgman-2x4x6-fisher-spiral-cube', 'hunter-pillowed-2x4x6-cuboid', 'aj-tower-triangle-prism', 'aj-triangle-domino', 'aj-domino-pyramid'] },
    ],
  },
  {
    id: 'bandaged',
    label: 'Bandaged & Constrained',
    turns: 'Cubes with pieces joined together, or with stops, so that some turns are blocked.',
    sections: [
      { name: 'Bandaged 2×2×2 and 3×3×3', puzzles: ['cubetwist-bandaged-kit', 'z-bandaged-cube-a', 'z-bandaged-cube-b', 'z-bandaged-cube-c', 'calvins-padlock-cube', 'calvins-maze-300-cube', 'evgeniy-spiral-3x3', 'calvins-bandaged-2x2-symmetric', 'calvins-bandaged-2x2-asymmetric', 'calvins-bandaged-2x2-latch'] },
      { name: 'Bandaged 4×4×4 to 6×6×6', puzzles: ['calvins-4x4-challenger', 'evgeniy-bricks-4x4', 'evgeniy-fence-4x4', 'evgeniy-spiral-4x4', 'witeden-ai-bandaged-cube', 'evgeniy-spiral-5x5', 'chimera-5x5-asymmetric', 'harley-jammed-512', 'justin-pocket-change', 'cubetwist-4x4-wall-cube', 'cubetwist-4x4-b234', 'cubetwist-4x4-b334', 'cubetwist-4x4-b443a', 'cubetwist-4x4-b244', 'cubetwist-bandaged-revenge-3', 'calvins-dia-cube-4x4', 'calvins-burr-cube-5', 'calvins-master-6x6-ai-bandage'] },
      { name: 'Constrained Turns', puzzles: ['tomz-constrained-cube-90', 'tomz-constrained-cube-180', 'tomz-constrained-cube-270', 'tomz-constrained-cube-ultimate', 'tomz-constrained-cube-mix-1', 'tomz-constrained-cube-mix-2', 'tomz-constrained-cube-mix-3', 'tomz-constrained-180-hybrid', 'okamoto-quarter-turn-cube', 'okamoto-latch-cube', 'okamoto-latch-cube-2', 'okamoto-latch-cube-3', 'evgeniy-cross-road-cube', 'evgeniy-edge-road-cube', 'evgeniy-corner-road-cube', 'evgeniy-belt-road-cube', 'tim-button-cube', 'cubestyle-constrained-3x3x2'] },
      { name: 'Puppet Cubes', puzzles: ['moyu-puppet-cube-1', 'moyu-puppet-cube-2'] },
    ],
  },
  {
    id: 'skewbs',
    label: 'Skewbs',
    turns: 'Four axes through the corners. Halves of the puzzle turn by a third.',
    sections: [
      { name: 'Skewb Cubes', puzzles: ['qiyi-skewb', 'qiyi-sail-skewb', 'qiyi-dimension-skewb', 'z-pillowed-skewb', 'mefferts-skewb-xtreme', 'mfjs-maple-leaf-skewb', 'mfjs-double-skewb', 'lanlan-phoenix-eyes'] },
      { name: 'Master, Elite & 7×7 Skewbs', puzzles: ['lanlan-master-skewb', 'ji-ghost-fto', 'yuxin-multi-skewb-cube', 'dayan-dino-skewb', 'dayan-master-f-skewb', 'mf8-elite-skewb-cube', 'dayan-7x7-skewb'] },
      { name: 'Skewbs Inside Another Body', puzzles: ['qj-skewb-diamond', 'qj-tetrakaidecahedron', 'qiyi-2x2-fto', 'qj-skewb-ultimate', 'qj-skewb-dodecahedron', 'golden-dodecahedron', 'qiyi-corner-mastermorphix', 'lee-pyraminx-2', 'lanlan-curvy-rhombohedron', 'mfjs-container-cube', 'lee-pyramid-pentahedron-tower-3x3', 'lee-pyramid-pentahedron-tower-fisher', 'manqube-icosahedron-skewb'] },
      { name: 'Skewb Cubes That Change Shape', puzzles: ['moyu-fisher-skewb', 'qiyi-twisty-skewb', 'mf8-skewskewb', 'lee-mirror-skewb', 'fangcun-ghost-skewb', 'manish-rhomdo-ghost-skewb', 'lanlan-squished-skewb', 'lanlan-x-skewb', 'lanlan-grid-skewb', 'lanlan-nested-cube'] },
      { name: 'Mixup Skewbs', puzzles: ['mfjs-meilong-polaris', 'mfjs-meilong-skewb-mixup-1', 'mfjs-meilong-skewb-mixup-2', 'mfjs-meilong-skewb-mixup-3', 'ze-domino-skewb', 'limcube-mixup-skewb-prism'] },
      { name: 'Face-Turning Octahedra', puzzles: ['fto', 'master-fto', 'dayan-gem-4', 'dayan-gem-5'] },
      { name: 'Crazy Octahedra (With Circles)', puzzles: ['mf8-crazy-octahedron-i', 'mf8-crazy-octahedron-ii', 'mf8-crazy-octahedron-iii', 'dayan-mf8-crazy-octahedron-plus-mercury', 'dayan-mf8-crazy-octahedron-plus-venus', 'dayan-mf8-crazy-octahedron-plus-mars', 'dayan-mf8-crazy-octahedron-plus-jupiter', 'dayan-mf8-crazy-octahedron-plus-saturn'] },
    ],
  },
  {
    id: 'corners',
    label: 'Corner-Turning Cubes',
    turns: 'Single corners of a cube turn by a third. The cuts stay clear of the middle.',
    sections: [
      { name: 'Dino Cubes', puzzles: ['mf8-dino-cube', 'calvins-flat-dino', 'evgeniy-pillow-dino', 'evgeniy-void-dino', 'mf8-dino-cylinder', 'traiphums-dinomorphix', 'witeden-rainbow-cube', 'dayan-hydrangea', 'limcube-hollow-xo-cube'] },
      { name: 'Redi & Compy Cubes', puzzles: ['moyu-redi-cube', 'lanlan-honey-copter', 'mfjs-barrel-redi', 'yuxin-8-petals', 'evgeniy-curvy-dino', 'ze-circle-compy'] },
      { name: 'Several Layers at Each Corner', puzzles: ['okamoto-lattice-cube', 'aj-red-cotton', 'lanlan-mosaic-cube', 'carls-bubbloid-5x5x4', 'carls-bubbloid-4x4x5', 'kanyon-kaleidoscope-cuboctahedron'] },
      { name: 'Rex Cubes (Eight Round Corners)', puzzles: ['lanlan-rex-cube', 'qiyi-super-ivy', 'limcube-rexo-cube'] },
      { name: 'Ivy Cubes (Four Round Corners)', puzzles: ['qiyi-dimension-ivy', 'z-hawkeye-cube', 'aj-bubble-skewb', 'qiyi-six-spot-cube', 'shengshou-eye-cube', 'qiyi-ivy-mastermorphix'] },
    ],
  },
  {
    id: 'pyraminxes',
    label: 'Pyraminxes',
    turns: 'Tetrahedra whose corners or faces turn by a third.',
    sections: [
      { name: 'Two to Six Layers', puzzles: ['mefferts-tetraminx-mod', 'pyraminx', 'master-pyraminx', 'mefferts-vulcano', 'yuxin-5x5-pyraminx', 'shengshou-6x6-pyraminx'] },
      { name: 'Pyraminxes in Other Clothes', puzzles: ['qiyi-volcano-pyraminx', 'yuxin-penrose-pyraminx', 'mefferts-pillowed-pyraminx', 'fanxin-pyraminx-v1', 'fanxin-pyraminx-v2', 'fanxin-pyraminx-v3', 'cubetwist-bandaged-pyraminx'] },
      { name: 'Pyraminxes That Change Shape', puzzles: ['lefun-ghost-pyraminx', 'shengshou-mirror-pyraminx', 'pyramonx', 'conaminx', 'slim-pyraminx'] },
      { name: 'Turning Faces (Halpern-Meier)', puzzles: ['mefferts-flat-jing-pyraminx', 'shengshou-void-pyraminx', 'qiyi-tori-pyraminx', 'kanyon-fot-face-obstructed-tetrahedron', 'shengshou-4-layer-pyramid-tower', 'shengshou-5-layer-pyramid-tower', 'shengshou-6-layer-pyramid-tower', 'shengshou-7-layer-pyramid-tower'] },
      { name: 'Round Cuts & Discs', puzzles: ['moyu-pyraminx-duo', 'moyu-corner-twist-pyraminx', 'moyu-bead-pyraminx', 'moyu-boomerang-pyraminx', 'moyu-windmill-pyraminx', 'moyu-triangle-pyraminx', 'moyu-maple-leaf-pyraminx', 'qiyi-duomo-cube', 'qiyi-coin-pyraminx', 'yj-petal-pyraminx', 'calvins-crazy-pyraminx', 'calvins-time-wheel-pyraminx'] },
      { name: 'Crazy Tetrahedra (Turning Faces With Circles)', puzzles: ['mf8-crazy-tetrahedron-plus-mercury', 'mf8-crazy-tetrahedron-plus-venus', 'mf8-crazy-tetrahedron-plus-earth', 'mf8-crazy-tetrahedron-plus-mars', 'mf8-crazy-tetrahedron-plus-jupiter', 'mf8-crazy-tetrahedron-plus-saturn', 'mf8-crazy-tetrahedron-plus-uranus', 'mf8-crazy-tetrahedron-plus-neptune', 'calvins-full-function-crazy-tetrahedron', 'aj-double-crazy-pyramid'] },
      { name: 'Crazy Towers (Turning Faces With Circles)', puzzles: ['shengshou-crazy-magic-tower', 'shengshou-crazy-tower'] },
      { name: 'Corners by a Sixth, Faces by a Third', puzzles: ['shengshou-q-platypus-3', 'diansheng-carnation-tetrahedron'] },
      { name: 'Truncated Tetrahedra', puzzles: ['sengso-war-drum-2', 'hanoiminx', 'void-hanoiminx', 'sengso-war-drum-4', 'sengso-war-drum-5', 'dayan-gem-8'] },
    ],
  },
  {
    id: 'megaminxes',
    label: 'Megaminxes',
    turns: 'Twelve axes. The faces of a dodecahedron, or the corners of an icosahedron, turn by a fifth.',
    sections: [
      { name: 'Megaminxes, 3 to 17 Layers', puzzles: ['megaminx', 'gigaminx', 'teraminx', 'petaminx', 'shengshou-examinx', 'shengshou-zettaminx', 'shengshou-yottaminx', 'shengshou-ronnaminx', '1x1-megaminx'] },
      { name: 'Kilominxes', puzzles: ['kilominx', 'master-kilominx', 'elite-kilominx', 'kilominx-8x8', 'lee-mirror-kilominx', 'manqube-rhombic-kilominx', 'manish-kilohexaminx-mirror', 'megaminx-barrel-v1', 'megaminx-barrel-v2'] },
      { name: 'Curved, Split & Constrained', puzzles: ['evgeniy-curvy-megaminx', 'evgeniy-bubbleminx', 'aj-split-megaminx', 'mf8-constrained-megaminx'] },
      { name: 'Crazy Megaminxes (Circles)', puzzles: ['dayan-crazy-megaminx-mercury', 'shengshou-crazy-megaminx', 'calvins-crazy-megaminx', 'aj-double-crazy-megaminx', 'mf8-triple-crazy-megaminx', 'mf8-crazy-curvy-megaminx'] },
      { name: 'Bermuda Megaminxes (Turned Pentagons, Rhombi, Trapezoids)', puzzles: ['dayan-bermuda-megaminx-mercury', 'dayan-bermuda-megaminx-venus', 'dayan-bermuda-megaminx-earth', 'dayan-bermuda-megaminx-mars', 'dayan-bermuda-megaminx-jupiter', 'dayan-bermuda-megaminx-saturn', 'dayan-bermuda-megaminx-uranus', 'dayan-bermuda-megaminx-neptune'] },
      { name: 'Megaminxes in Other Shapes', puzzles: ['pillowed-hexaminx', 'galaxy-icosaminx', 'ahsoka-megaminx-ball', 'verypuzzle-megaminx-ball-c1', 'ghost-megaminx', 'ghost-gigaminx', 'manish-megaminx-mirror', 'manish-hexaminx-ghost', 'calvins-bai-niao', 'manqube-curvy-octahedron-megaminx'] },
      { name: 'Deep Cuts: Crystal, Starminx, Pentultimate', puzzles: ['pyraminx-crystal', 'mf8-starminx-2', 'mf8-curvy-starminx', 'mf8-void-megaminx-pentultimate', 'mf8-void-master-pentultimate', 'mf8-multi-dodecahedron', 'mf8-skewby-multi-dodecahedron', 'mf8-crystal-dreidel'] },
      { name: 'Crazy Crystals (With Circles)', puzzles: ['mf8-crazy-pyraminx-crystal', 'mf8-multi-crazy-pyraminx-crystal'] },
      { name: 'Corner-Turning Icosahedra', puzzles: ['mf8-icosaminx', 'mf8-icosamate', 'mf8-regular-astrominx', 'evgeniy-icosahedron-standard', 'evgeniy-icosahedron-dogix', 'evgeniy-icosahedron-carousel'] },
      { name: 'Sun Puzzles (Tenths of a Turn)', puzzles: ['mf8-sunminx', 'mf8-heavens-eyes', 'mf8-big-dipper', 'mf8-cullinan-cube'] },
    ],
  },
  {
    id: 'icosahedra',
    label: 'Icosahedra & Footballs',
    turns: 'Twenty axes with thirds of a turn. The footballs add twelve axes with fifths.',
    sections: [
      { name: 'Corner-Turning Dodecahedra', puzzles: ['mf8-starminx-1', 'meilong-rediminx', 'mf8-bauhinia-rex-dodecahedron', 'mf8-bauhinia-ball', 'aj-bauhinia-dodecahedron-ii', 'aj-4x4-curvy-dinominx', 'mf8-vergo-pentagram', 'fangshi-limcube-void-star-wheel'] },
      { name: 'Face-Turning Icosahedra', puzzles: ['mf8-radiolarian', 'mf8-eitans-star', 'mf8-oskars-icosaix', 'aj-clover-icosahedron-12-color', 'verypuzzle-icosahedron-chaotic'] },
      { name: 'Footballs With Turning Hexagons', puzzles: ['yuxin-20-axis-soccer-cube', 'xj-tutt-starminx'] },
      { name: 'Tuttminxes (Hexagons & Pentagons)', puzzles: ['verypuzzle-classical-tuttminx', 'verypuzzle-speed-tuttminx', 'verypuzzle-void-tuttminx', 'verypuzzle-wandering-tuttminx', 'verypuzzle-lovebird', 'zepuzzles-hexecontaminx', 'verypuzzle-tuttminx-f2', 'verypuzzle-gigatuttminx'] },
      { name: 'Sixty-Two Axes', puzzles: ['verypuzzle-truncated-icosidodecahedron', 'verypuzzle-void-truncated-icosidodecahedron'] },
    ],
  },
  {
    id: 'edges',
    label: 'Edge Turners',
    turns: 'Helicopters and Curvy Copters: the edges turn by a half, and most of them jumble.',
    sections: [
      { name: 'Curvy Copters & Helicopters', puzzles: ['curvy-copter', 'curvy-copter-plus', 'mf8-deceth-cube', 'mf8-helicopter-ball', 'z-helicopter-cube', 'z-corner-cut-helicopter-cube', 'mf8-curvy-copter-iii', 'smaz-2x2-curvy-chop-cube', 'manish-cubo-copter-plus', 'manish-hexacopter', 'manish-curvy-copter-mirror', 'manish-curvy-copter-ghost', 'dayan-12-axis-puzzle-ball'] },
      { name: 'Clover Cubes', puzzles: ['qiyi-clover-cube', 'lanlan-master-clover-cube', 'lanlan-sunflower-cube', 'aj-clover-mastermorphix-plus'] },
      { name: 'Edge-Turning Octahedra', puzzles: ['dayan-gem-1', 'dayan-gem-9', 'lanlan-edge-turning-octahedron', 'verypuzzle-clover-octahedron', 'clover-octahedron-fragmentation', 'lanlan-clover-octahedron-cube'] },
      { name: 'Edge-Turning Dodecahedra', puzzles: ['mf8-helicopter-dodecahedron', 'yuxin-petal-dodecahedron', 'verypuzzle-clover-dodecahedron'] },
      { name: 'Edge-Turning Icosahedra', puzzles: ['yuxin-petal-icosahedron', 'yuxin-petal-icosahedron-ultimate', 'shengshou-3-layer-helicopter-icosahedron', 'shengshou-5-layer-helicopter-icosahedron', 'verypuzzle-clover-icosahedron-d1'] },
      { name: 'Rhombic Bodies (Faces for Edges)', puzzles: ['lanlan-12-axis-dodecahedron', 'rhomdo-plus', 'xj-curvy-face-turning-rhombic-triacontahedron-plus', 'verypuzzle-rhombic-triacontahedron-f1', 'mf8-crazy-rhomdo-plus'] },
    ],
  },
  {
    id: 'hybrids',
    label: 'Hybrids',
    turns: 'Two kinds of parts turn on one puzzle: faces, corners or edges.',
    sections: [
      { name: 'Rhombic Tuttminxes (Pentagons & Edges)', puzzles: ['verypuzzle-rhombic-tuttminx', 'verypuzzle-rhombic-tuttminx-f1', 'verypuzzle-rhombic-tuttminx-f2', 'verypuzzle-rhombic-tuttminx-66', 'verypuzzle-giga-rhombic-tuttminx'] },
      { name: 'Big Stingrays (Hexagons & Edges)', puzzles: ['verypuzzle-big-stingray', 'verypuzzle-big-stingray-f1', 'verypuzzle-big-stingray-f2'] },
      { name: 'Icosahedra Cut in Seven (Heptagons & Hexagons)', puzzles: ['verypuzzle-icosahedron-77'] },
      { name: '3×3×3 + Corners', puzzles: ['diansheng-corner-turning-3x3', 'mf8-unicorn-cube', 'shattered-eye-cube', 'mf8-grilles-2', 'limcube-3x3-dreidel', 'mf8-grilles-i', 'fangshi-limcube-3x3-dreidel-v2', 'mf8-crazy-unicorn-cube', 'mf8-crazy-grilles-i'] },
      { name: '3×3×3 + Skewb', puzzles: ['limcube-crucis-cube-v1', 'limcube-crucis-cube-v2', 'limcube-crucis-cube-v3', 'limcube-crucis-cube-v4', 'limcube-hexagram-octahedron', 'dayan-gem-3', 'super-gem-iii-cube-tetradecaminx'] },
      { name: '2×2×2 + Skewb', puzzles: ['limcube-superz', 'limcube-wonderz', 'limcube-hyperv', 'limcube-cakez', 'limcube-ghostz-cube', 'limcube-2x2-maple-leaf-cube', 'mf8-skewby-2x2-octahedron', 'fangshi-kaleidoscope-hex-prism'] },
      { name: '2×2×2 + Megaminx', puzzles: ['witeden-2x2-megaminx'] },
      { name: 'Corners + Wheels or Halves', puzzles: ['tornado-wheel-cube', 'lantern-wheel-cube', 'multi-star-wheel-cube', 'witeden-rainbow-plus-cube'] },
      { name: 'Faces + Edges', puzzles: ['qiyi-clover-cube-plus', 'four-leaf-clover-plus-6-color', 'lee-super-clover-plus', 'dayan-gem-2', 'dayan-gem-7', 'dayan-gem-10', 'mf8-3x3-curvy-copter', 'fangshi-limcube-morpho-helenor-octavia', 'fangshi-limcube-venom-cube', 'verypuzzle-crazy-chopper', 'verypuzzle-crazy-chopper-f1'] },
      { name: 'Corners + Edges', puzzles: ['tangram-cube', 'tangram-cube-extreme', 'lanlan-flower-copter', 'lanlan-butterflower-cube', 'yuxin-corner-helicopter-2x2', 'verypuzzle-stingray'] },
      { name: 'Faces + Corners + Edges', puzzles: ['verypuzzle-cord'] },
      { name: 'Skewb + Edges', puzzles: ['limcube-fission-skewb', 'mf8-twins-skewb', 'mf8-skewby-copter-plus', 'limcube-skewby-copter-extreme', 'fangshi-limcube-morpho-deidamia', 'fangshi-limcube-morpho-helena', 'fangshi-limcube-morpho-marinita'] },
      { name: 'Tetrahedra & Rhombohedra (Corners + Halves)', puzzles: ['limcube-trefoil-1', 'limcube-trefoil-2', 'limcube-trefoil-3', 'limcube-circle-pyramorphix-i', 'limcube-circle-pyramorphix-ii', 'limcube-2x2-transform-rhombohedron-ii', 'limcube-rhombohedron-iii'] },
    ],
  },
  {
    id: 'mixups',
    label: 'Mixup Cubes',
    turns: 'Layers also stop part-way through a quarter turn, so edges and centres trade places.',
    sections: [
      { name: 'Mixup Cubes', puzzles: mixups('3x3-mixup', '3x3x4-mixup', '4x4x3-mixup', '4x4-mixup', '3x3-mixup-30deg') },
      { name: 'Mixup Plus', puzzles: mixups('3x3-mixup-plus', '3x3x4-mixup-plus', '4x4x3-mixup-plus', '4x4-mixup-plus', 'witeden-wormhole-i') },
      { name: 'Mixup With Split Edges', puzzles: mixups('3x3-mixup-edge-split', '3x3x4-mixup-edge-split', '4x4x3-mixup-edge-split', '4x4-mixup-edge-split') },
      { name: 'LimCube Mixups', puzzles: mixups('limcube-3x3-mixup-ultimate', 'limcube-master-mixup-0', 'limcube-master-mixup-i', 'limcube-master-mixup-ii', 'limcube-master-mixup-iii', 'limcube-master-mixup-vii', 'limcube-4x4-mixup-i', 'limcube-4x4-mixup-ii', 'limcube-4x4-mixup-iv') },
      { name: 'Son-Mum Cubes', puzzles: mixups('3x3-son-mum-v1', 'son-mum-v2', '4x4-son-mum-v1', '4x4-son-mum-v2', '4x4-son-mum-v3', 'son-mum-hybrid') },
      { name: 'Octahedral & Icosahedral Mixups', puzzles: mixups('octahedral-mixup-1', 'octahedral-mixup-1-plus', 'octahedral-mixup-2', 'mike-armbrust-octahedral-mixup', 'octahedral-mixup-3', 'octahedral-mixup-4', 'octahedral-mixup-30deg', 'icosahedral-mixup') },
      { name: 'Faces That Stop at 45°', puzzles: ['mf8-sun-cube', 'mf8-sun-cube-bandaged', 'dayan-bagua-cube', 'dayan-gem-6', 'pitcher-octo-star', 'limcube-crucis-mixup-cube'] },
      { name: 'Bermuda Cubes (3×3×3 With Triangles)', puzzles: ['dayan-bermuda-cube-mercury', 'dayan-bermuda-cube-venus', 'dayan-bermuda-cube-earth', 'dayan-bermuda-cube-mars', 'dayan-bermuda-cube-jupiter', 'dayan-bermuda-cube-saturn', 'dayan-bermuda-cube-uranus', 'dayan-bermuda-cube-neptune', 'dayan-bermuda-barrel', 'dayan-bermuda-house-i', 'dayan-bermuda-house-ii', 'dayan-bermuda-sunflower'] },
      { name: 'Bermuda Pyraminx & Flower', puzzles: ['fenz-bermuda-pyraminx-mercury', 'fenz-bermuda-pyraminx-venus', 'fenz-bermuda-pyraminx-earth', 'fenz-bermuda-flower-mercury', 'fenz-bermuda-flower-venus', 'fenz-bermuda-flower-earth', 'fenz-bermuda-flower-mars'] },
      { name: 'Quantum Cubes (45° + Edges)', puzzles: ['mf8-quantum-cube-v1', 'mf8-quantum-cube-v2', 'mf8-quantum-cube-v3', 'mf8-quantum-cube-v4'] },
    ],
  },
  {
    id: 'tilted',
    label: 'Tilted-Axis Jumblers',
    turns: 'The axes lean away from the faces, edges and corners. Hardly any turn brings the shape back.',
    sections: [
      { name: 'Leaning Cubes', puzzles: ['oskar-sloppy-3x3x3', 'pitcher-insanity-cube', 'lanlan-4-corners', 'pitcher-4-corner'] },
      { name: 'Andromeda (Whirled Axes)', puzzles: ['lanlan-andromeda-cube', 'andromeda-dodecahedron', 'andromeda-dodecahedron-plus'] },
      { name: 'DaYan Hexadecagons', puzzles: ['dayan-12-axis-hexadecagon', 'dayan-16-axis-hexadecagon', 'dayan-30-axis-hexadecagon', 'dayan-30-axis-wheels-of-wisdom'] },
      { name: 'Many-Axis Tetrahedra', puzzles: ['dayan-shuangfeiyan', 'dayan-biyiniao', 'lanlan-star-pyraminx'] },
      { name: 'Jumbling Prisms & Dipyramids', puzzles: ['galaxy-hexastar-prism', 'jumble-prism-1', 'jumble-prism-2', 'mf8-oskar-more-madness-pyraminx'] },
    ],
  },
  {
    id: 'gears',
    label: 'Gear Puzzles',
    turns: 'Toothed pieces roll on each other, so one turn drives others.',
    sections: [
      { name: '3×3×3 Gear Mods', puzzles: ['gear3:gear-ball', 'gear3:gear-barrel', 'gear3:gear-egg', 'gear3:gear-mastermorphix', 'qiyi-speed-gear-cube', 'hellocube-gear-cube-extreme', 'qiyi-crazy-gear-cube', 'lanlan-geary-cube', 'gear3:lanlan-gear-octahedron', 'gear3:lanlan-gear-rhombic-dodecahedron', 'gear3:lanlan-gear-hexadecahedron', 'gear3:lanlan-gear-tetrakaidecahedron', 'gear3:lanlan-gear-hexagonal-prism', 'gear3:lanlan-gear-hexagonal-dipyramid', 'gear3:lanlan-gear-tetra-pyramid'] },
      { name: 'Gear Cubes', puzzles: ['maltese-gear-cube', 'davids-gear-cube', 'gear-shift', 'gear-5x5', 'geared-mixup', 'brams-gear-2x2', 'brams-gear-2x2-plus', 'timur-gear-skewb', 'lanlan-gear-honey-copter', 'timur-gear-cube-extreme', 'qiyi-2x2-gear-cube', 'qiyi-gear-ball'] },
      { name: 'Gear Orbits', puzzles: ['sam-gear-orbit-cube', 'sam-gear-orbit-city-cube', 'sam-gear-orbit-bandaged-2', 'sam-gear-orbit-bandaged-4'] },
      { name: 'Gears on Other Bodies', puzzles: ['heshu-gear-pyraminx', 'timur-gear-octahedron', 'lanlan-gear-megaminx'] },
    ],
  },
  {
    id: 'square1',
    label: 'Square-1 Family',
    turns: 'Layers of wedges that turn in small steps, and a slice through all of them.',
    sections: [
      { name: 'Square-0 and Square-1', puzzles: ['square-1', 'kanyon-square-equal', 'kanyon-2x3-square-1', 'fanxin-nautilus-cube', 'kanyon-2x2-constrained-square-1', 'kanyon-bandaged-circle-square-1', 'calvins-mirror-square-1', 'kanyon-ghost-square-1', 'mf8-super-square-1', 'calvins-mirror-2-layer-super-square-1', 'shengshou-mr-m-square-0', 'zepuzzles-ghost-square-0', 'aj-dino-square-1', 'ji-sq1-time-machine', 'ji-ghost-square-golden-egg'] },
      { name: 'With Three to Eight Sides', puzzles: ['kanyon-triangle-1', 'kanyon-curvy-pentagon-1', 'kanyon-hexagon-0', 'kanyon-hexagon-0-tower', 'kanyon-hexagon-1', 'kanyon-heptagon-1', 'kanyon-octagon-1'] },
      { name: 'Square-2', puzzles: ['calvins-square-2', 'lee-mirror-square-2', 'lee-square-2-barrel', 'lee-square-2-shift-cube', 'ji-2x2x6-sq2'] },
      { name: 'Square-3 to Square-8', puzzles: ['calvins-square-3-plus-v1', 'calvins-square-3-plus-v2', 'ylogic-square-4', 'square-5-cube-3-layers', 'ge-square-5-5-layers', 'lam-curvy-square-5', 'ge-square-5-plus', 'ge-ghost-square-5-plus', 'ge-square-8-3-layers'] },
      { name: 'Cheeses', puzzles: ['lefun-2-layered-cheese-puzzle', 'ayi-3-layered-cheese-puzzle', 'calvins-mirror-2-layer-cheese', 'kanyon-square-honeycomb', 'calvins-x-2x2-v2', 'calvins-x-2x2-v3', 'diansheng-2-layer-super-square-star', 'lefun-2x2-dart', 'lee-3-axis-mutabilis-pyraminx'] },
      { name: 'Balls With Eight Segments', puzzles: ['masterball'] },
    ],
  },
  {
    id: 'clocks',
    label: 'Clocks',
    turns: 'Nothing changes place: wheels and pins set the hands of many dials.',
    sections: [
      { name: 'Square Clocks', puzzles: ['qiyi-magnetic-clock', 'cube4you-4x4-clock', 'cube4you-5x5-clock', 'cube4you-6x6-clock', 'cube4you-7x7-clock', 'cube4you-8x8-clock', 'cube4you-clock-21'] },
      { name: 'Plus Clocks', puzzles: ['cube4you-3x3-clock-plus', 'cube4you-5x5-clock-plus', 'cube4you-7x7-plus-clock'] },
      { name: 'Maze Clocks', puzzles: ['cube4you-maze-4x4-clock', 'cube4you-8x8-maze-clock'] },
      { name: 'Uni-Wheel Clocks', puzzles: ['cube4you-4x4-uni-wheel-clock', 'cube4you-5x5-uni-wheel-clock', 'cube4you-6x6-uni-wheel-clock', 'cube4you-hexagram-19-uni-wheel-clock'] },
      { name: 'Hexagon & Star Clocks', puzzles: ['cube4you-hexagram-13-clock', 'cube4you-hexagram-19-clock', 'cube4you-hexagram-22-clock', 'cube4you-hexagram-37-clock', 'qiyi-pentagram-clock'] },
      { name: 'Triangle & Pentagon Clocks', puzzles: ['qiyi-triangle-clock', 'cube4you-triangle-10-clock', 'cube4you-pentagon-clock'] },
    ],
  },
  {
    id: 'joined',
    label: 'Siamese & Fused',
    turns: 'Several puzzles or circles that share some of their pieces or swap them.',
    sections: [
      { name: 'Double Cubes', puzzles: ['3x3-double-cube-1', '3x3-double-cube-2', '3x3-double-cube-3', '4x4-double-cube', '5x5-double-cube', 'glubicle-double-2x2', 'glubicle-double-3x3', 'hybrid-siamese-3x3-2x2', 'hybrid-siamese-4x4-3x3', 'siamese-mirror-cube-1', 'siamese-mirror-cube-2'] },
      { name: 'Triple Cubes', puzzles: ['3x3-triple-cube-1', '3x3-triple-cube-2', 'conjoined-triple-3x3', 'muscle-man'] },
      { name: 'With Octagon Barrels', puzzles: ['benjy-siamese-octagon', 'siamese-octagon-cube', 'siamese-cube-octagon-cube', 'siamese-octagon-cube-octagon'] },
      { name: 'Cubes Grown Into Each Other', puzzles: ['calvins-evil-twin-4x4', 'devil-twin-5x5', 'tony-overlapping-cube', 'tony-ball-in-cube', 'tony-v-dome-cube', 'tony-v-robot-cube', 'tony-trophy-infinity-cube', 'eitans-tricube'] },
      { name: 'Crossing Circles & Rings of Balls', puzzles: ['kanyon-2-circle-puzzle', 'kanyon-wavy-2-circle-puzzle', 'verypuzzle-seven-star-ufo', 'verypuzzle-hex-shaper', 'verypuzzle-eliac', 'verypuzzle-snow-mystery', 'verypuzzle-super-star', 'pocket-quatrium', 'pocket-tritium', '9p-ring', 'bauhinium', 'bauhinium-plus', 'curvystar', 'oskar-screw-enigma', 'hungarian-rings'] },
      { name: 'Geraniums (Crossing Circles That Block)', puzzles: ['verypuzzle-mini-geranium', 'verypuzzle-pocket-geranium', 'verypuzzle-geranium', 'verypuzzle-geranium-plus', 'verypuzzle-geranium-v', 'verypuzzle-geranium-w', 'verypuzzle-olympic-geranium', 'verypuzzle-butterfly-geranium', 'verypuzzle-super-geranium', 'verypuzzle-super-geranium-plus'] },
      { name: 'Arecibo Circles', puzzles: ['arecibo', 'arecibo-plus', 'rainbow-arecibo', 'rainbow-arecibo-plus', 'pyramium', 'verypuzzle-algol'] },
      { name: 'Joined Megaminxes & Pyraminxes', puzzles: ['double-megaminx', 'triple-megaminx', 'double-pyraminx-v1', 'double-pyraminx-v2'] },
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
