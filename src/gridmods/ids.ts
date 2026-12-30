/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface GridModEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  /** The puzzle's kind, for the panel. */
  readonly kind: string;
  readonly badge: string;
}

const FISHER = { kind: 'Shape mod' } as const;
const MIRROR = { kind: 'Solved by shape' } as const;
const MORPHIX = { kind: 'Domed tetrahedron' } as const;
const BUILD = { kind: 'Two puzzles in one' } as const;
const CUBOID = { kind: 'Shape-shifting cuboid' } as const;
const TETRAHEDRON = { kind: 'Tetrahedron' } as const;
const WALL = { kind: 'Two puzzles in one' } as const;
const HOUSE = { kind: 'House' } as const;
const SAIL = { kind: 'Speedcube' } as const;
const GLASS = { kind: 'See-through cube' } as const;
const DUO = { kind: 'Shape-shifting 3×3×5' } as const;
const BODY = { kind: '3×3 in another body' } as const;

export const GRID_MODS = [
  { id: 'cubestyle-4x4-axis-cube', title: 'CubeStyle 4×4 Axis Cube', subtitle: 'A 4×4 turned 60° about a corner inside its cube · changes shape', ...FISHER, badge: 'Axis' },
  { id: 'calvins-4x4-fisher-cube', title: "Calvin's 4×4 Fisher Cube", subtitle: 'A 4×4 cut at 45° to its sides · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'lefun-4x4-windmill-cube', title: 'CubeStyle 4×4 Windmill Cube', subtitle: 'Lefun · a 4×4 cut at 30° to its sides · changes shape', ...FISHER, badge: 'Windmill' },
  { id: 'chester-4x4-windmill-ultimate-cube', title: 'Chester 4×4 Windmill Ultimate Cube', subtitle: 'Windmill layers that lean left and right by turns · line them up first', ...FISHER, badge: 'Windmill' },
  { id: 'calvins-4x4-windmill-cube-extreme', title: "Calvin's 4×4 Windmill Cube Extreme", subtitle: 'A 4×4 windmill cube with its two middle layers flipped · line them up first', ...FISHER, badge: 'Windmill' },
  { id: 'chester-4x4-halfish-cube', title: 'Chester 4×4 Halfish Cube', subtitle: 'Layers of a plain 4×4 and a Fisher 4×4 by turns, Fisher on top', ...FISHER, badge: 'Halfish' },
  { id: 'chester-4x4-halfish-cube-ii', title: 'Chester 4×4 Halfish Cube II', subtitle: 'Layers of a plain 4×4 and a Fisher 4×4 by turns, plain on top', ...FISHER, badge: 'Halfish' },
  { id: 'lee-5x5x5-fisher-cuboid-tiled', title: 'Lee 5×5 Fisher Cuboid (Tiled)', subtitle: 'A 5×5 cut at 45° to its sides, with thick tiles · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'diansheng-galaxy-squished-4x4', title: 'DianSheng Galaxy Squished 4×4', subtitle: 'A 4×4 whose cube was pressed along a diagonal · changes shape', ...FISHER, badge: 'Squished' },
  { id: 'diansheng-4x4-hexagonal-dipyramid', title: 'DianSheng 4×4 Hexagonal Dipyramid', subtitle: 'A 4×4 with twelve faces: two six-sided pyramids base to base', ...FISHER, badge: '12 sides' },
  { id: 'lee-mirror-4x4x4-cube', title: 'Lee Mirror 4×4 Cube', subtitle: 'One colour, every layer of another thickness · solved by shape', ...MIRROR, badge: 'Mirror' },
  { id: 'lee-mirror-5x5x5-magnetic-cube', title: 'Lee Mirror 5×5 Magnetic Cube', subtitle: 'A 5×5 solved by shape alone', ...MIRROR, badge: 'Mirror' },
  { id: 'lee-mirror-7x7-cube', title: 'Lee Mirror 7×7 Cube', subtitle: 'A 7×7 solved by shape alone', ...MIRROR, badge: 'Mirror' },
  { id: 'lee-ghost-cube-4x4', title: 'Lee Ghost Cube 4×4', subtitle: 'A 4×4 tilted inside a cube, every layer at an odd angle', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-cube-5x5', title: 'Lee Ghost Cube 5×5', subtitle: 'A 5×5 tilted inside a cube, every layer at an odd angle', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-cube-6x6', title: 'Lee Ghost Cube 6×6', subtitle: 'A 6×6 tilted inside a cube, every layer at an odd angle', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-cube-7x7', title: 'Lee Ghost Cube 7×7', subtitle: 'A 7×7 tilted inside a cube, every layer at an odd angle', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-cube-3x3x2', title: 'Lee Ghost Cube 3×3×2', subtitle: 'A 3×3×2 tilted inside a box, its layers at odd angles', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-3x3x2-split-mirror-cube', title: 'Lee 3×3×2 Split Mirror Cube', subtitle: 'Split edges allow quarter turns, which bandage it · one colour', ...MIRROR, badge: 'Mirror' },
  { id: 'bump-meson-cube-6x6-xu-mod', title: 'Bump Meson Cube 6×6 (Xu Mod)', subtitle: 'A bandaged 6×6 with its centre shifted · one colour, solved by shape', ...MIRROR, badge: 'Bandaged' },
  { id: 'lefun-megamorphix', title: 'Lefun Megamorphix', subtitle: 'A 4×4 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '4×4' },
  { id: 'shengshou-gigamorphix', title: 'ShengShou Gigamorphix', subtitle: 'A 5×5 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '5×5' },
  { id: 'shengshou-6x6-mastermorphix', title: 'ShengShou 6×6 Mastermorphix', subtitle: 'A 6×6 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '6×6' },
  { id: 'shengshou-7x7-mastermorphix', title: 'ShengShou 7×7 Mastermorphix', subtitle: 'A 7×7 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '7×7' },
  { id: 'shengshou-8x8-mastermorphix', title: 'ShengShou 8×8 Mastermorphix', subtitle: 'An 8×8 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '8×8' },
  { id: 'shengshou-9x9-mastermorphix', title: 'ShengShou 9×9 Mastermorphix', subtitle: 'A 9×9 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '9×9' },
  { id: 'shengshou-10x10-mastermorphix', title: 'ShengShou 10×10 Mastermorphix', subtitle: 'A 10×10 as a domed tetrahedron · changes shape', ...MORPHIX, badge: '10×10' },
  { id: 'chester-4x4-megamorphix-in-cube', title: 'Chester 4×4 Megamorphix in Cube', subtitle: 'A 4×4 with five centres from a Megamorphix', ...BUILD, badge: '4×4' },
  { id: 'calvins-4x4-glassy-house-cube-i', title: "Calvin's 4×4 Glassy House Cube I", subtitle: 'A see-through 4×4 with a roof of 4×4 Fisher pieces', ...BUILD, badge: 'House' },
  { id: 'calvins-4x4-inverted-glassy-house-cube-i', title: "Calvin's 4×4 Inverted Glassy House Cube I", subtitle: 'A see-through 4×4 on top of 4×4 Fisher pieces', ...BUILD, badge: 'House' },
  { id: 'calvins-sydney-opera-house-4x4-i', title: "Calvin's Sydney Opera House 4×4 I", subtitle: 'Half a 4×4 axis cube on half a plain 4×4', ...BUILD, badge: 'Half axis' },
  { id: 'tony-ufo-cube-5x5', title: 'Tony UFO Cube 5×5', subtitle: 'Parts of a 4×4, a 5×5 and a 5×5 ball · bandaged corners', ...BUILD, badge: 'Bandaged' },
  { id: 'calvins-3x3x5-fisher-barrel-cuboid', title: "Calvin's 3×3×5 Fisher Barrel Cuboid", subtitle: 'A 3×3×5 as a tall eight-sided barrel · changes shape', ...CUBOID, badge: '3×3×5' },
  { id: 'calvins-3x3x5-fisher-rocket-v1', title: "Calvin's 3×3×5 Fisher Rocket V1", subtitle: 'Three layers of the barrel on two layers of the Fisher cuboid', ...CUBOID, badge: '3×3×5' },
  { id: 'calvins-3x3x5-fisher-star-cuboid', title: "Calvin's 3×3×5 Fisher Star Cuboid", subtitle: 'A 3×3×5 as a tall eight-pointed star · changes shape', ...CUBOID, badge: '3×3×5' },
  { id: 'calvins-4x4x5-fisher-cuboid-center-shifted', title: "Calvin's 4×4×5 Fisher Cuboid (Center-Shifted)", subtitle: 'A 4×4×5 cut at 45°, its core one half layer low · shape-shifts', ...CUBOID, badge: '4×4×5' },
  { id: 'crazybad-4x4x6-fisher-cuboid', title: 'CrazyBad 4×4×6 Fisher Cuboid', subtitle: 'A 4×4×6 cut at 45° to its sides · shape-shifts', ...CUBOID, badge: '4×4×6' },
  { id: 'sidgman-2x4x6-fisher-cuboid', title: 'SIDGMAN 2×4×6 Fisher Cuboid', subtitle: 'A 2×4×6 cut at 45° to its sides · shape-shifts', ...CUBOID, badge: '2×4×6' },
  { id: 'sidgman-2x4x6-fisher-brick-wall-cube', title: 'SIDGMAN 2×4×6 Fisher Brick Wall Cube', subtitle: 'Every other layer turned a quarter, like bricks · line them up first', ...CUBOID, badge: '2×4×6' },
  { id: 'sidgman-2x4x6-fisher-spiral-cube', title: 'SIDGMAN 2×4×6 Fisher Spiral Cube', subtitle: 'Its cuts form a spiral on the top · set-up turns come first', ...CUBOID, badge: '2×4×6' },
  { id: 'hunter-pillowed-2x4x6-cuboid', title: 'Hunter Pillowed 2×4×6 Cuboid', subtitle: 'A fully functional 2×4×6 with rounded sides · shape-shifts', ...CUBOID, badge: '2×4×6' },
  { id: 'lefun-3x3x2-pie', title: 'Lefun 3×3×2 Pie', subtitle: 'A 3×3×2 as a round pie', ...CUBOID, badge: '3×3×2' },
  { id: 'zoneden-octic', title: 'Zoneden Octic', subtitle: 'A 3×3×5 Cross Cube with twenty faces · one colour at each tip', ...CUBOID, badge: 'Cross Cube' },
  { id: 'qiyi-sail-4x4', title: 'QiYi Sail 4×4', subtitle: 'A stickered 4×4 on black plastic', ...SAIL, badge: '4×4' },
  { id: 'qiyi-sail-5x5', title: 'QiYi Sail 5×5', subtitle: 'A stickered 5×5 on black plastic', ...SAIL, badge: '5×5' },
  { id: 'qiyi-sail-7x7', title: 'QiYi Sail 7×7', subtitle: 'A stickered 7×7 on black plastic', ...SAIL, badge: '7×7' },
  { id: 'qiyi-2x2-mirror-cube', title: 'QiYi 2×2 Mirror Cube', subtitle: 'One colour, layers of different thickness · solved by shape', ...MIRROR, badge: 'Mirror' },
  { id: 'fangshi-limcube-2x2-ghost-cube-v1', title: 'LimCube 2×2 Ghost Cube V1', subtitle: 'FangShi · a tilted 2×2, its halves turned to either side · line it up first', ...MIRROR, badge: 'Ghost' },
  { id: 'fangshi-limcube-2x2-ghost-cube-v2', title: 'LimCube 2×2 Ghost Cube V2', subtitle: 'FangShi · a tilted 2×2 off the middle of its cube, every layer in line', ...MIRROR, badge: 'Ghost' },
  { id: 'limcube-2x2-ghost-cube', title: 'LimCube 2×2 Ghost Cube', subtitle: 'A tilted 2×2 with one half turned by 22.5° · line it up first', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-fisher-2x2', title: 'Lee Ghost Fisher 2×2', subtitle: 'A 2×2 Fisher cube with its halves turned askew · line it up first', ...MIRROR, badge: 'Ghost' },
  { id: 'lee-ghost-windmill-2x2', title: 'Lee Ghost Windmill 2×2', subtitle: 'A leaning windmill 2×2 with its halves turned askew · line it up first', ...MIRROR, badge: 'Ghost' },
  { id: 'calvins-ghost-heart-2x2', title: "Calvin's Ghost Heart 2×2", subtitle: 'A heart whose front and back are cut askew · line it up first', ...MIRROR, badge: 'Heart' },
  { id: 'lee-2x2-axis-cube-1', title: 'Lee 2×2 Axis Cube', subtitle: 'A 2×2 turned 60° about a corner inside its cube · changes shape', ...FISHER, badge: 'Axis' },
  { id: 'lee-2x2-fisher-cube-1', title: 'Lee 2×2 Fisher Cube', subtitle: 'A 2×2 cut at 45° to its sides · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'lee-dual-fisher-2x2', title: 'Lee Dual Fisher 2×2', subtitle: 'A 2×2 turned like a Fisher cube about two lines · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'lee-2x2-windmill-cube', title: 'Lee 2×2 Windmill Cube', subtitle: 'A 2×2 whose cuts lean like sails on the front · changes shape', ...FISHER, badge: 'Windmill' },
  { id: 'ninja-ghost-cube', title: 'Ninja Ghost Cube', subtitle: 'A clear 3×3 whose three layers stand askew · line them up first · solved by shape', ...MIRROR, badge: 'Ghost' },
  { id: 'mefferts-ghost-hedgehog', title: "Meffert's Ghost Hedgehog", subtitle: 'A round 3×3 whose three layers stand askew · line them up first · one colour', ...MIRROR, badge: 'Ghost' },
  { id: 'tony-pineapple-cube', title: 'Tony Pineapple Cube', subtitle: 'A 5×5 ball with a 3×3 block standing out of every side · shape-shifts', ...BUILD, badge: '5×5' },
  { id: 'z-3x3-mirror-blocks', title: 'Z 3×3 Mirror Blocks', subtitle: 'One colour, nine layers of nine thicknesses · solved by shape', ...MIRROR, badge: 'Mirror' },
  { id: 'yj-fisher-cube', title: 'YJ Fisher Cube', subtitle: 'A 3×3 cut at 45° to its sides · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'z-axis-cube', title: 'Z Axis Cube', subtitle: 'One colour, a 3×3 turned 60° about a corner · solved by shape', ...MIRROR, badge: 'Axis' },
  { id: 'yj-windmill-cube', title: 'YJ Windmill Cube', subtitle: 'A 3×3 whose cuts lean like sails · changes shape', ...FISHER, badge: 'Windmill' },
  { id: 'yj-mastermorphix', title: 'YJ Mastermorphix', subtitle: 'A 3×3 as a tetrahedron with flat sides · changes shape', ...TETRAHEDRON, badge: 'Tetrahedron' },
  { id: 'z-barrel-cube', title: 'Z Barrel Cube', subtitle: 'A stickerless 3×3 as an eight-sided barrel · changes shape', ...FISHER, badge: 'Barrel' },
  { id: 'z-3x3-cylinder', title: 'Z 3×3 Cylinder', subtitle: 'A stickerless 3×3 as a round cylinder · changes shape', ...FISHER, badge: 'Cylinder' },
  { id: 'yj-star-cube', title: 'YJ Star Cube', subtitle: 'One colour, a 3×3 as a five-pointed star · solved by shape', ...MIRROR, badge: 'Star' },
  { id: 'maru-octagonal-prism', title: 'Maru Octagonal Prism', subtitle: 'A 3×3 with its upright edges cut away · ten colours, changes shape', ...FISHER, badge: 'Prism' },
  { id: 'fanxin-3x3-octahedron', title: 'FanXin 3×3 Octahedron', subtitle: 'A 3×3 with eight triangular faces · keeps its shape', kind: 'Octahedron', badge: '8 faces' },
  { id: 'lanlan-3x3-diamond', title: 'LanLan 3×3 Diamond', subtitle: 'A 3×3 as a rhombic dodecahedron in six colours · keeps its shape', kind: 'Rhombic dodecahedron', badge: '12 faces' },
  { id: 'yj-diamond-cube', title: 'YJ Diamond Cube', subtitle: 'A see-through 3×3 set with cut stones', ...SAIL, badge: 'Stones' },
  { id: 'diansheng-ufo-cube', title: 'DianSheng UFO Cube', subtitle: 'A 3×3 as a flying saucer with 14 sides · changes shape', ...FISHER, badge: '14 sides' },
  { id: 'lanlan-rhombic-dodecahedron', title: 'LanLan Rhombic Dodecahedron', subtitle: 'A 4×4 as a rhombic dodecahedron in twelve colours · keeps its shape', kind: 'Rhombic dodecahedron', badge: '4×4' },
  { id: 'lanlan-ddr-pillowed-3x3-rhombohedron', title: 'LanLan DDR Pillowed 3×3 Rhombohedron', subtitle: 'A 3×3 with six bulging sides and two sharp ends · changes shape', ...FISHER, badge: 'Pillowed' },
  { id: 'z-penrose-3x3', title: 'Z Penrose 3×3', subtitle: 'A 3×3 with three rounded edges and three colours · changes shape', ...FISHER, badge: 'Penrose' },
  { id: 'ghost-hand-phoenix-3x3', title: 'Ghost Hand Phoenix 3×3', subtitle: 'A stickered 3×3 speed cube with bowl-shaped stickers', ...SAIL, badge: '3×3' },
  { id: 'fangcun-house-cube-i', title: 'FangCun House Cube I', subtitle: 'A 3×3 under a gable roof, without a chimney · changes shape', ...HOUSE, badge: 'House' },
  { id: 'fangcun-house-cube-ii', title: 'FangCun House Cube II', subtitle: 'A 3×3 under a gable roof with one chimney · changes shape', ...HOUSE, badge: 'House' },
  { id: 'fangcun-house-cube-iii', title: 'FangCun House Cube III', subtitle: 'A 3×3 under a gable roof with two chimneys · changes shape', ...HOUSE, badge: 'House' },
  { id: 'calvins-inverted-house-cube', title: "Calvin's Inverted House Cube", subtitle: 'Roof of a plain 3×3, walls of a Fisher cube, and a chimney', ...HOUSE, badge: 'House' },
  { id: 'calvins-monster-house-cube', title: "Calvin's Monster House Cube", subtitle: 'Plain 3×3 pieces on windmill pieces: something like a house', ...HOUSE, badge: 'House' },
  { id: 'fanxin-hexagonal-prism', title: 'FanXin Hexagonal Prism', subtitle: 'A 3×3 on its corner in a six-sided prism · changes shape', ...FISHER, badge: '6 sides' },
  { id: 'diansheng-3x3-hexagonal-dipyramid', title: 'DianSheng 3×3 Hexagonal Dipyramid', subtitle: 'A 3×3 with twelve faces: two six-sided pyramids base to base', ...FISHER, badge: '12 sides' },
  { id: 'diansheng-3x3-4-corner-hexagonal-dipyramid', title: 'DianSheng 3×3 4-Corner Hexagonal Dipyramid', subtitle: 'A 3×3 with four sharp corners and four cut away · changes shape', ...FISHER, badge: '4 corners' },
  { id: 'calvins-fisher-wall-cube-i', title: "Calvin's Fisher Wall Cube I", subtitle: 'Fisher layers above and below a plain one, like bricks · line it up first', ...WALL, badge: 'Wall' },
  { id: 'calvins-fisher-wall-cube-ii', title: "Calvin's Fisher Wall Cube II", subtitle: 'A plain 3×3 with the middle layer of a Fisher cube · line it up first', ...WALL, badge: 'Wall' },
  { id: 'calvins-fisher-wall-cube-iii', title: "Calvin's Fisher Wall Cube III", subtitle: 'A Fisher cube with the middle layer of a windmill cube · line it up first', ...WALL, badge: 'Wall' },
  { id: 'calvins-windmill-wall-cube-i', title: "Calvin's Windmill Wall Cube I", subtitle: 'Windmill layers above and below a plain one · line it up first', ...WALL, badge: 'Wall' },
  { id: 'calvins-windmill-wall-cube-ii', title: "Calvin's Windmill Wall Cube II", subtitle: 'A plain 3×3 with the middle layer of a windmill cube · line it up first', ...WALL, badge: 'Wall' },
  { id: 'calvins-windmill-wall-cube-iii', title: "Calvin's Windmill Wall Cube III", subtitle: 'A windmill cube with the middle layer of a Fisher cube · line it up first', ...WALL, badge: 'Wall' },
  { id: 'diansheng-blade-cube', title: 'DianSheng Blade Cube', subtitle: 'A 3×3 drawn out to two sharp tips, a rhombus on every side · changes shape', ...FISHER, badge: 'Rhombohedron' },
  { id: 'diansheng-shield-cube', title: 'DianSheng Shield Cube', subtitle: 'A 3×3 on its corner in a flat six-sided prism · changes shape', ...FISHER, badge: '6 sides' },
  { id: 'qiyi-sail-3x3', title: 'QiYi Sail 3×3', subtitle: 'A stickered 3×3 on black plastic', ...SAIL, badge: '3×3' },
  { id: 'z-wave-3x3', title: 'Z-Cube Wave 3×3', subtitle: 'A 3×3 shaped like a cloud, with bulging edges and hollow corners', ...BODY, badge: 'Wave' },
  { id: 'diansheng-spiral-3x3', title: 'DianSheng Spiral 3×3', subtitle: 'A 3×3 of 26 ridged balls', ...BODY, badge: 'Balls' },
  { id: 'diansheng-galaxy-squished-3x3', title: 'DianSheng Galaxy Squished 3×3', subtitle: 'A 3×3 whose cube was pressed along a diagonal · changes shape', ...FISHER, badge: 'Squished' },
  { id: 'mfjs-asymmetric-cube', title: 'MFJS Asymmetric Cube', subtitle: 'Six colours, layers of three thicknesses · changes shape', ...FISHER, badge: 'Asymmetric' },
  { id: 'yj-inequilateral-3x3', title: 'YJ Inequilateral 3×3', subtitle: 'A mirror cube with rainbow bands across its stickers · changes shape', ...FISHER, badge: 'Rainbow' },
  { id: 'calvins-irregular-cube', title: "Calvin's Irregular Cube", subtitle: 'One colour, thin top and thick bottom · solved by shape', ...MIRROR, badge: 'Mirror' },
  { id: 'mfjs-geo-cube-a', title: 'MFJS Geo Cube A', subtitle: 'A see-through 3×3 with only a ring of twelve pieces left', ...GLASS, badge: 'Geo A' },
  { id: 'mfjs-geo-cube-b', title: 'MFJS Geo Cube B', subtitle: 'A see-through 3×3 with a 2×2×3 block left out', ...GLASS, badge: 'Geo B' },
  { id: 'mfjs-geo-cube-c', title: 'MFJS Geo Cube C', subtitle: 'A see-through 3×3 with a 2×2×2 block left out', ...GLASS, badge: 'Geo C' },
  { id: 'ziina-mirror-illusion-3x3', title: 'Ziina Mirror Illusion 3×3', subtitle: 'A silver 2×2×2 grows out of a golden mirror cube · changes shape', ...MIRROR, badge: 'Mirror' },
  { id: 'calvins-horror-mirror-3x3x3-cube', title: "Calvin's Horror Mirror 3×3 Cube", subtitle: 'Mirror cube with two solutions: by shape or by colour', ...MIRROR, badge: 'Mirror' },
  { id: 'super-fisher-3x3-cube', title: 'Super Fisher 3×3', subtitle: 'A 3×3 turned by 45° in its cube, twice over · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'calvins-lite-super-fisher-cube-v1', title: 'Lite-Super Fisher, Type 1', subtitle: 'Fisher cube in supercube stickers on all sides · changes shape', ...FISHER, badge: 'Supercube' },
  { id: 'calvins-lite-super-fisher-cube-v2', title: 'Lite-Super Fisher, Type 2', subtitle: 'Fisher cube with coloured bands on top and bottom · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'calvins-lite-super-star-cube', title: 'Lite-Super Star Cube', subtitle: 'A 3×3 as an eight-pointed star with coloured bands · changes shape', ...FISHER, badge: 'Star' },
  { id: 'wu-duo-axis-cube-ii', title: 'Duo Axis Cube II', subtitle: 'Wu Zhe · an Axis Cube with a 3×3×5 inside · halves turn on their own', ...DUO, badge: 'Duo' },
  { id: 'wu-duo-trapezoid-edge-cube', title: 'Duo Trapezoid Edge Cube', subtitle: 'Wu Zhe · a Fisher Cube with a 3×3×5 inside, its middle layer at 45°', ...DUO, badge: 'Duo' },
  { id: 'wu-duo-slice-cube', title: 'Duo Slice Cube', subtitle: 'Wu Zhe · a leaning 3×3×5 whose half layers start out shut', ...DUO, badge: 'Duo' },
  { id: 'wu-duo-hexagonal-cylinder', title: 'Duo Hexagonal Cylinder', subtitle: 'Wu Zhe · a 3×3×5 on its corner in a cylinder, two colours', ...DUO, badge: 'Duo' },
  { id: 'aj-duo-ghost-cube', title: 'Duo Ghost Cube', subtitle: 'A J Lu · a 3×3×5 caught in mid-turn · one colour, solved by shape', ...DUO, badge: 'Ghost' },
  { id: 'lee-axis-cube-5x5', title: 'Lee Axis Cube 5×5', subtitle: 'A 5×5 turned 60° about a corner inside its cube · changes shape', ...FISHER, badge: 'Axis' },
  { id: 'lee-axis-cube-6x6', title: 'Lee Axis Cube 6×6', subtitle: 'A 6×6 turned 60° about a corner inside its cube · changes shape', ...FISHER, badge: 'Axis' },
  { id: 'lee-dual-fisher-5x5', title: 'Lee Dual Fisher 5×5', subtitle: 'A 5×5 turned like a Fisher cube about two lines · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'lee-dual-fisher-6x6', title: 'Lee Dual Fisher 6×6', subtitle: 'A 6×6 turned like a Fisher cube about two lines · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'lee-6x6-fisher-cuboid', title: 'Lee 6×6 Fisher Cuboid', subtitle: 'A 6×6 cut at 45° to its sides · changes shape', ...FISHER, badge: 'Fisher' },
  { id: 'manqube-4x4-burr-mirror', title: 'Manqube 4×4 Burr Mirror', subtitle: 'A 4×4 mirror cube glued into 28 bricks that block each other', ...MIRROR, badge: 'Burr' },
  { id: 'manqube-5x5-burr-mirror', title: 'Manqube 5×5 Burr Mirror', subtitle: 'A 5×5 mirror cube glued into bricks and bars that block each other', ...MIRROR, badge: 'Burr' },
  { id: 'manqube-4x4-curvy-mirror', title: 'Manqube 4×4 Curvy Mirror', subtitle: 'A 4×4 mirror cube with twisted sides and hollow edges', ...MIRROR, badge: 'Curvy' },
  { id: 'manqube-4x4-penrose-mirror', title: 'Manqube 4×4 Penrose Mirror', subtitle: 'A 4×4 mirror cube whose three colours run over round edges', ...MIRROR, badge: 'Penrose' },
  { id: 'lee-super-mirror-4x4', title: 'Lee Super Mirror 4×4', subtitle: 'JuMo · looks like a 4×4, turns like a 7×7 with hidden cuts', ...MIRROR, badge: 'Super' },
  { id: 'xu-ai-bandaged-mirror-4x4', title: 'Xu AI Bandaged Mirror 4×4', subtitle: 'A 4×4 mirror cube with four corners grown to 2×2×2 blocks', ...MIRROR, badge: 'AI' },
] as const satisfies readonly GridModEntry[];

export type GridModId = (typeof GRID_MODS)[number]['id'];

/** Outsides of pieces so narrow that no sticker with a border fits on them. Tested against the meshes. */
export const BARE: Partial<Record<GridModId, number>> = {
  'calvins-fisher-wall-cube-iii': 4,
  'calvins-windmill-wall-cube-i': 8,
  'calvins-windmill-wall-cube-ii': 4,
  'calvins-windmill-wall-cube-iii': 8,
  'diansheng-4x4-hexagonal-dipyramid': 18,
  'lee-ghost-cube-3x3x2': 2,
  'lee-ghost-cube-4x4': 4,
  'lee-ghost-cube-5x5': 14,
  'lee-ghost-cube-6x6': 12,
  'lee-ghost-cube-7x7': 10,
  'manqube-4x4-curvy-mirror': 6,
  'mefferts-ghost-hedgehog': 3,
  'ninja-ghost-cube': 3,
  'yj-windmill-cube': 12,
  'z-axis-cube': 6,
};

export const isGridModId = (id: string | null): id is GridModId => GRID_MODS.some((p) => p.id === id);
