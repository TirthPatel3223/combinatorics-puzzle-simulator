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
  { id: 'z-helicopter-cube', title: 'Z Helicopter Cube', subtitle: 'Twelve edges turn, all cuts flat · jumbling', badge: 'Edge turning' },
  { id: 'z-corner-cut-helicopter-cube', title: 'Z Corner-Cut Helicopter Cube', subtitle: 'Helicopter Cube without its corners · eight golden triangles', badge: 'Edge turning' },
  { id: 'yuxin-corner-helicopter-2x2', title: 'YuXin Corner Helicopter 2×2', subtitle: 'Halves by 90°, corners by 120°, edges by 180°', badge: '26 layers' },
  { id: 'mf8-3x3-curvy-copter', title: 'mf8 3×3 Curvy Copter', subtitle: 'Edges and faces turn · small square centres · jumbling', badge: 'Edges + faces' },
  { id: 'mf8-curvy-copter-iii', title: 'mf8 Curvy Copter III', subtitle: 'Deeper arcs that cross in the middle of a face · jumbling', badge: 'Edge turning' },
  { id: 'lanlan-honey-copter', title: 'LanLan Honey Copter', subtitle: 'A Redi Cube with four hearts on every face', badge: 'Hearts' },
  { id: 'lanlan-gear-honey-copter', title: 'LanLan Gear Honey Copter', subtitle: 'A 3×3 with hearts and hidden gears · half turns', badge: 'Hidden gears' },
  { id: 'lanlan-clover-octahedron-cube', title: 'LanLan Clover Octahedron', subtitle: '24 discs, two on every edge · jumbling', badge: '24 axes' },
  { id: 'smaz-2x2-curvy-chop-cube', title: 'WitEden + SMAZ 2×2 Curvy Chop', subtitle: 'The upper half of a Curvy Copter · four edges turn', badge: 'Edge turning' },
  { id: 'manish-cubo-copter-plus', title: 'Manish Cubo-Copter Plus', subtitle: 'Curvy Copter Plus as a cuboctahedron · jumbling', badge: '14 sides' },
  { id: 'manish-hexacopter', title: 'Manish Hexacopter', subtitle: 'Curvy Copter in a hexagonal prism · every turn changes the shape', badge: 'Shape-shifting' },
  { id: 'lanlan-scopperil', title: 'LanLan Scopperil', subtitle: 'A 4×4 cut from a rhombic dodecahedron · one colour for every eighth', badge: '4×4' },
  { id: 'fangshi-limcube-morpho-deidamia', title: 'LimCube Morpho Deidamia', subtitle: 'Skewb + Curvy Copter · jumbling', badge: 'Butterfly' },
  { id: 'fangshi-limcube-morpho-helena', title: 'LimCube Morpho Helena', subtitle: 'The Deidamia with split edges · jumbling', badge: 'Butterfly' },
  { id: 'fangshi-limcube-morpho-helenor-octavia', title: 'LimCube Morpho Helenor Octavia', subtitle: '2×2 + Curvy Copter, two holes in every quarter · jumbling', badge: 'Butterfly' },
  { id: 'fangshi-limcube-morpho-marinita', title: 'LimCube Morpho Marinita', subtitle: 'The Deidamia with 2×2 cuts and round holes · jumbling', badge: 'Butterfly' },
  { id: 'fangshi-limcube-venom-cube', title: 'LimCube Venom Cube', subtitle: 'A hollow 2×2 of 24 frames whose edges turn', badge: 'Hollow' },
  { id: 'limcube-circle-pyramorphix-i', title: 'LimCube Circle Pyramorphix I', subtitle: 'Pyramorphix with a turning circle in every side', badge: 'Shape-shifting' },
  { id: 'limcube-circle-pyramorphix-ii', title: 'LimCube Circle Pyramorphix II', subtitle: 'Eight round layers, about the sides and the tips', badge: 'Shape-shifting' },
] as const satisfies readonly AssortedEntry[];

export type AssortedId = (typeof ASSORTED)[number]['id'];

export const isAssortedId = (id: string | null): id is AssortedId => ASSORTED.some((p) => p.id === id);
