/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface AssortedEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export const ASSORTED = [
  { id: 'dayan-bermuda-cube-mercury', title: 'DaYan Bermuda Cube - Mercury', subtitle: 'One triangle opposite a Fisher face · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-venus', title: 'DaYan Bermuda Cube - Venus', subtitle: 'Two triangles on opposite faces · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-earth', title: 'DaYan Bermuda Cube - Earth', subtitle: 'Two triangles and a Fisher face · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-mars', title: 'DaYan Bermuda Cube - Mars', subtitle: 'Three triangles · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-jupiter', title: 'DaYan Bermuda Cube - Jupiter', subtitle: 'Three triangles, one along an edge · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-saturn', title: 'DaYan Bermuda Cube - Saturn', subtitle: 'Four triangles, two along edges · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-uranus', title: 'DaYan Bermuda Cube - Uranus', subtitle: 'Four triangles · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-cube-neptune', title: 'DaYan Bermuda Cube - Neptune', subtitle: 'Three triangles · layers lock at 45°', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-barrel', title: 'DaYan Bermuda Barrel', subtitle: 'Eight-sided 3×3×3 with one triangle', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-house-i', title: 'DaYan Bermuda House I', subtitle: 'Gabled 3×3×3 with a chimney, triangle along the eaves', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-house-ii', title: 'DaYan Bermuda House II', subtitle: 'Gabled 3×3×3 with a chimney, triangle towards a corner', badge: 'Shape-shifting' },
  { id: 'dayan-bermuda-sunflower', title: 'DaYan Bermuda Sunflower', subtitle: 'Eight-pointed star 3×3×3 with one triangle', badge: 'Shape-shifting' },
  { id: 'tornado-wheel-cube', title: 'Tornado Wheel Cube', subtitle: 'Calvin’s Puzzle · wheels that hold the corners until they line up', badge: 'Wheels' },
  { id: 'lantern-wheel-cube', title: 'Lantern Wheel Cube', subtitle: 'Calvin’s Puzzle · four wheels with two whole leaves', badge: 'Wheels' },
  { id: 'multi-star-wheel-cube', title: 'Multi-Star Wheel Cube', subtitle: 'Calvin’s Puzzle · eight corners and a wheel on every face', badge: 'Wheels' },
  { id: 'moyu-wheel-of-time', title: 'MoYu Wheel of Time', subtitle: 'A 3×3 with a wheel standing out of every face', badge: 'Wheels' },
  { id: 'moyu-axis-time-wheel', title: 'MoYu Axis Time Wheel', subtitle: 'The Time Wheel turned 60° in its cube · changes shape', badge: 'Axis' },
  { id: 'moyu-fisher-time-wheel', title: 'MoYu Fisher Time Wheel', subtitle: 'The Time Wheel turned 45° in its cube · changes shape', badge: 'Fisher' },
  { id: 'lanlan-cane-ball', title: 'LanLan Cane Ball', subtitle: 'A 4×4 cut to a ball of 26 faces · one colour for every eighth', badge: '4×4' },
  { id: 'lanlan-wolf-tooth-cube', title: 'LanLan Wolf Tooth Cube', subtitle: 'A cube and an octahedron through each other · turns as a 2×2', badge: '2×2' },
  { id: 'witeden-rainbow-cube', title: 'WitEden Rainbow Cube', subtitle: 'Cuboctahedron in 14 colours · eight triangles turn', badge: '14 sides' },
  { id: 'witeden-rainbow-plus-cube', title: 'WitEden Rainbow Plus Cube', subtitle: 'The Rainbow Cube that also turns as a 2×2', badge: '14 sides' },
  { id: 'armadillo-cube', title: 'Armadillo Cube', subtitle: 'A 3×3 with a ridge along each of its twelve edges · twelve colours', badge: '3×3' },
  { id: 'ziina-twisty-3x3', title: 'Ziina Twisty 3×3', subtitle: 'A 3×3 twisted by a quarter turn · changes shape', badge: '3×3' },
  { id: 'shengshou-7-axis-3x3-cube', title: 'ShengShou 7-Axis 3×3', subtitle: 'Pillowed pentagonal prism, three layers · ends by 72°, sides by 180°', badge: '7 axes' },
  { id: 'lanlan-five-star', title: 'LanLan Pentagram Cube', subtitle: 'A flat pentagon cut along its diagonals · five points flip over', badge: '5 axes' },
  { id: 'dayan-12-axis-hexadecagon', title: 'DaYan 12-Axis Hexadecagon', subtitle: '4 hexagons, 12 pentagons · the pentagons turn · edges joined to centres', badge: '12 axes' },
  { id: 'dayan-16-axis-hexadecagon', title: 'DaYan 16-Axis Hexadecagon', subtitle: '4 hexagons, 12 pentagons · every side turns · jumbling', badge: '16 axes' },
  { id: 'dayan-30-axis-hexadecagon', title: 'DaYan 30-Axis Hexadecagon', subtitle: '6 octagons, 24 pentagons · every side turns · jumbling', badge: '30 axes' },
  { id: 'dayan-wheels-of-wisdom', title: 'DaYan Wheels of Wisdom', subtitle: 'A 3×3 with six large wheels that also turn by themselves', badge: 'Wheels' },
  { id: 'dayan-30-axis-wheels-of-wisdom', title: 'DaYan 30-Axis Wheels of Wisdom', subtitle: 'The 30-Axis Hexadecagon with six wheels · jumbling', badge: '30 axes' },
  { id: 'dayan-12-axis-puzzle-ball', title: 'DaYan 12-Axis Puzzle Ball', subtitle: 'A hollow ball of six bands · twelve caps turn · jumbling', badge: '12 axes' },
  { id: 'dayan-hydrangea', title: 'DaYan Hydrangea', subtitle: 'A hollow Dino Cube of twelve petals', badge: 'Hollow' },
  { id: 'fangshi-limcube-void-star-wheel', title: 'LimCube Void Star Wheel', subtitle: 'A dodecahedron with rings of hearts · rings by 36°, corners by 120°', badge: '32 axes' },
  { id: 'mf8-grilles-i', title: 'MF8 Grilles I', subtitle: 'Faces by 90°, corners by 120° inside large balls', badge: 'Grilles' },
  { id: 'super-gem-iii-cube-tetradecaminx', title: 'ZePuzzles Super Gem III', subtitle: 'Tetradecaminx · truncated octahedron, 14 sides turn', badge: '14 sides' },
  { id: 'fangshi-kaleidoscope-hex-prism', title: 'LimCube Kaleidoscope Hex Prism', subtitle: '2×2 + Skewb as a hexagonal prism · changes shape', badge: 'Shape-shifting' },
  { id: 'kanyon-kaleidoscope-cuboctahedron', title: 'Kanyon Kaleidoscope Cuboctahedron', subtitle: '14 colours · eight triangles turn in two curved layers', badge: '14 sides' },
  { id: 'fangshi-limcube-3x3-dreidel-v2', title: 'LimCube 3×3 Dreidel V2', subtitle: '3×3 with corners in cones, by 60° · whole corners', badge: 'Shape-shifting' },
  { id: 'mf8-crystal-dreidel', title: 'mf8 Crystal Dreidel', subtitle: 'Deep-cut dodecahedron with a Pyraminx Crystal inside', badge: 'Puzzle in puzzle' },
  { id: 'mf8-crazy-tetrahedron-plus-mercury', title: 'mf8 Crazy Tetrahedron Plus - Mercury', subtitle: 'Three circles stay, one turns along', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-venus', title: 'mf8 Crazy Tetrahedron Plus - Venus', subtitle: 'One circle stays, one turns along, two faces have none', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-earth', title: 'mf8 Crazy Tetrahedron Plus - Earth', subtitle: 'One circle stays, three faces have none', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-mars', title: 'mf8 Crazy Tetrahedron Plus - Mars', subtitle: 'Two circles stay, two turn along', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-jupiter', title: 'mf8 Crazy Tetrahedron Plus - Jupiter', subtitle: 'One circle stays, three turn along', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-saturn', title: 'mf8 Crazy Tetrahedron Plus - Saturn', subtitle: 'One circle stays, two turn along, one face has none', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-uranus', title: 'mf8 Crazy Tetrahedron Plus - Uranus', subtitle: 'Three circles stay, one face has none', badge: 'Circles' },
  { id: 'mf8-crazy-tetrahedron-plus-neptune', title: 'mf8 Crazy Tetrahedron Plus - Neptune', subtitle: 'Two circles stay, two faces have none', badge: 'Circles' },
  { id: 'calvins-full-function-crazy-tetrahedron', title: 'Calvin’s Full-Function Crazy Tetrahedron', subtitle: 'Center-Locking · all four circles stay with the core', badge: 'Circles' },
  { id: 'aj-double-crazy-pyramid', title: 'AJ Double Crazy Pyramid', subtitle: 'Two circles on every face · none, one or both stay', badge: 'Circles' },
  { id: 'kanyon-square-honeycomb', title: 'Kanyon Square Honeycomb', subtitle: 'A two-layer cheese in a square box · changes shape', badge: 'Shape-shifting' },
  { id: 'diansheng-2-layer-super-square-star', title: 'DianSheng 2-Layer Super Square Star', subtitle: 'Six-pointed star of two layers round a split disc', badge: 'Star' },
  { id: 'lefun-2-layered-cheese-puzzle', title: 'Lefun 2-Layered Cheese Puzzle', subtitle: 'A drum of 2×6 wedges · layers by 60°, halves by 180°', badge: '2 layers' },
  { id: 'ayi-3-layered-cheese-puzzle', title: 'Ayi 3-Layered Cheese Puzzle', subtitle: 'A drum of 3×6 wedges · layers by 60°, halves by 180°', badge: '3 layers' },
  { id: 'diansheng-galaxy-2x2-magic-wheel', title: 'DianSheng Galaxy 2×2 Magic Wheel 4EQ', subtitle: 'A 2×2 with a wheel of four quarters on every face', badge: 'Wheels' },
] as const satisfies readonly AssortedEntry[];

export type AssortedId = (typeof ASSORTED)[number]['id'];

export const isAssortedId = (id: string | null): id is AssortedId => ASSORTED.some((p) => p.id === id);
