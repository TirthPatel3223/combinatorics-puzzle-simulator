/** The puzzles of this engine as the library lists them. Kept apart from the specs, which only load with a puzzle. */

export interface BandagedEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'bandaged' | 'corner' | 'hybrid' | 'cuboids' | 'shape' | 'joined' | 'face';
  readonly subGroup: string;
  readonly badge: string;
}

const RULES = 'Constrained 3×3s';
const TILED = 'Bandaged Cubes';
const FUSED = 'Fused Cubes';
const DOUBLE = 'Two of a Kind';
const TRIPLE = 'Three of a Kind';
const MIXED = 'Mixed Pairs and Rows';

export const BANDAGED = [
  { id: 'tomz-constrained-cube-90', title: 'TomZ Constrained Cube 90', subtitle: 'TomZ · every face turns a quarter turn and back, no further', category: 'bandaged', subGroup: RULES, badge: '90° limit' },
  { id: 'tomz-constrained-cube-180', title: 'TomZ Constrained Cube 180', subtitle: 'TomZ · every face turns up to half a turn and back', category: 'bandaged', subGroup: RULES, badge: '180° limit' },
  { id: 'tomz-constrained-cube-270', title: 'TomZ Constrained Cube 270', subtitle: 'TomZ · every face turns up to three quarters and back', category: 'bandaged', subGroup: RULES, badge: '270° limit' },
  { id: 'tomz-constrained-cube-ultimate', title: 'TomZ Constrained Cube Ultimate', subtitle: 'TomZ · faces that stop at 0°, 90° or 180°', category: 'bandaged', subGroup: RULES, badge: 'Mixed limits' },
  { id: 'okamoto-quarter-turn-cube', title: 'Okamoto Quarter-Turn Cube', subtitle: 'Katsuhiko Okamoto · each face goes a quarter clockwise, then only back', category: 'bandaged', subGroup: RULES, badge: '90° limit' },
  { id: 'okamoto-latch-cube', title: 'Okamoto Latch Cube', subtitle: 'Katsuhiko Okamoto · the arrows on a face say which way it may turn', category: 'bandaged', subGroup: RULES, badge: 'Latches' },
  { id: 'okamoto-latch-cube-2', title: 'Okamoto Latch Cube II (2 Latch Faces)', subtitle: 'Katsuhiko Okamoto · four one-way arrows, on two opposite faces', category: 'bandaged', subGroup: RULES, badge: 'Latches' },
  { id: 'evgeniy-cross-road-cube', title: 'Evgeniy Cross-Road Bandage Cube', subtitle: 'Evgeniy Grigoriev · a face that shows a no-entry sign cannot turn', category: 'bandaged', subGroup: RULES, badge: 'Stop signs' },
  { id: 'tim-button-cube', title: 'Tim Button Cube (1 Hole, 1/2)', subtitle: 'Tim Selkirk · split buttons lie across the cuts and turn by themselves', category: 'bandaged', subGroup: RULES, badge: 'Buttons' },
  { id: 'cubestyle-constrained-3x3x2', title: 'CubeStyle Constrained 3×3×2', subtitle: 'CubeStyle · its two big layers never turn', category: 'cuboids', subGroup: 'Constrained', badge: 'Half turns' },
  { id: 'verypuzzle-slip-3x3', title: 'VeryPuzzle Slip 3×3', subtitle: 'VeryPuzzle · every piece also spins in its place', category: 'bandaged', subGroup: 'Odd 3×3×3s', badge: 'Free spins' },
  { id: 'david-tricky-cube', title: 'David Tricky Cube V1', subtitle: 'David · red, blue and yellow circles and ribbons on a black 3×3×3', category: 'bandaged', subGroup: 'Odd 3×3×3s', badge: 'Picture' },
  { id: 'calvins-padlock-cube', title: "Calvin's Padlock Bandaged 3×3", subtitle: 'A steel shackle locks two edges together', category: 'bandaged', subGroup: TILED, badge: 'Shackle' },
  { id: 'calvins-bandaged-2x2-asymmetric', title: "Calvin's Bandaged 2×2 (AI Asymmetric)", subtitle: 'Two 1×1×2 bars that do not run the same way', category: 'bandaged', subGroup: TILED, badge: '2×2×2' },
  { id: 'calvins-bandaged-2x2-latch', title: "Calvin's Bandaged 2×2 (AI Latch)", subtitle: 'Two 1×1×2 bars side by side in the bottom layer', category: 'bandaged', subGroup: TILED, badge: '2×2×2' },
  { id: 'calvins-bandaged-2x2-symmetric', title: "Calvin's Bandaged 2×2 (AI Symmetric)", subtitle: 'Two 1×1×2 bars across from each other', category: 'bandaged', subGroup: TILED, badge: '2×2×2' },
  { id: 'calvins-maze-300-cube', title: "Calvin's Maze-300 Cube", subtitle: 'Bandaged 3×3×3 with only a turn or two to choose from', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'evgeniy-spiral-3x3', title: 'Evgeniy Spiral Cube 3×3', subtitle: 'Evgeniy Grigoriev · bars wind round a corner, one face turns at first', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'cubetwist-bandaged-kit', title: 'CubeTwist Bandaged 3×3 DIY Kit', subtitle: 'CubeTwist · clip-on tiles for any pattern, with ready ones to choose from', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'z-bandaged-cube-a', title: 'Z Bandaged Cube 3×3 A', subtitle: 'Z-Cube · one 2×2×2 block', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'z-bandaged-cube-b', title: 'Z Bandaged Cube 3×3 B', subtitle: 'Z-Cube · twelve 1×1×2 blocks and one free corner', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'z-bandaged-cube-c', title: 'Z Bandaged Cube 3×3 C', subtitle: 'Z-Cube · three 2×2×1 blocks', category: 'bandaged', subGroup: TILED, badge: '3×3×3' },
  { id: 'calvins-4x4-challenger', title: "Calvin's Bandaged 4×4 Challenger", subtitle: 'Four 2×2×2 blocks on two free layers', category: 'bandaged', subGroup: TILED, badge: '4×4×4' },
  { id: 'evgeniy-bricks-4x4', title: 'Evgeniy Bricks Cube 4×4', subtitle: 'Evgeniy Grigoriev · big bricks, one turn free at first', category: 'bandaged', subGroup: TILED, badge: '4×4×4' },
  { id: 'evgeniy-fence-4x4', title: 'Evgeniy Fence Cube 4×4', subtitle: 'Evgeniy Grigoriev · rows of 1×1×3 bars, two layers free at first', category: 'bandaged', subGroup: TILED, badge: '4×4×4' },
  { id: 'evgeniy-spiral-4x4', title: 'Evgeniy Spiral Cube 4×4', subtitle: 'Evgeniy Grigoriev · 1×1×2 bars wind round a corner', category: 'bandaged', subGroup: TILED, badge: '4×4×4' },
  { id: 'witeden-ai-bandaged-cube', title: 'WitEden AI Bandaged Cube', subtitle: 'WitEden · 4×4×4 with four of its corners grown to 2×2×2 blocks', category: 'bandaged', subGroup: TILED, badge: '4×4×4' },
  { id: 'evgeniy-spiral-5x5', title: 'Evgeniy Spiral Cube 5×5', subtitle: 'Evgeniy Grigoriev · 1×1×2 bars wind round a corner, one face turns at first', category: 'bandaged', subGroup: TILED, badge: '5×5×5' },
  { id: 'chimera-5x5-asymmetric', title: 'Chimera Bandaged 5×5 (Asymmetric)', subtitle: 'Four blocks of four different sizes', category: 'bandaged', subGroup: TILED, badge: '5×5×5' },
  { id: 'harley-jammed-512', title: 'Harley Jammed 512 Cube', subtitle: 'Harley · bars and blocks round a cross on every face', category: 'bandaged', subGroup: TILED, badge: '5×5×5' },
  { id: 'justin-pocket-change', title: 'Justin Pocket Change 5×5', subtitle: 'Justin · red 2×2 tiles, gold small change', category: 'bandaged', subGroup: TILED, badge: '5×5×5' },
  { id: 'cubetwist-bandaged-pyraminx', title: 'CubeTwist Bandaged Pyraminx', subtitle: 'CubeTwist · an edge held to an axial piece', category: 'bandaged', subGroup: 'Bandaged Pyraminx', badge: 'Tetrahedron' },
  { id: 'okamoto-lattice-cube', title: 'Okamoto & Greg Lattice Cube', subtitle: 'Katsuhiko Okamoto and Grégoire Pfennig · eight corners, each turning at two depths', category: 'corner', subGroup: 'Dino Cubes', badge: 'Third turns' },
  { id: 'eitans-tricube', title: "Eitan's TriCube", subtitle: 'Eitan Cher · three cubes in one, turning about faces and edges', category: 'hybrid', subGroup: 'Faces + Edges', badge: 'Compound' },
  { id: 'calvins-evil-twin-4x4', title: "Calvin's Evil Twin 4×4", subtitle: 'Two 3×3×3 cubes that share a 2×2×2, dressed up as a 4×4×4', category: 'shape', subGroup: FUSED, badge: '3×3 + 3×3' },
  { id: 'devil-twin-5x5', title: 'Devil Twin 5×5', subtitle: 'Calvin Fan · a 4×4×4 and a 3×3×3 grown into each other, dressed up as a 5×5×5', category: 'shape', subGroup: FUSED, badge: '4×4 + 3×3' },
  { id: 'muscle-man', title: 'Muscle Man 3×3-4×4-3×3', subtitle: 'A 4×4×4 with a 3×3×3 on each shoulder, joined at one cubie', category: 'shape', subGroup: FUSED, badge: '3×3 + 4×4 + 3×3' },
  { id: 'x-cube-master', title: 'X-Cube Master', subtitle: 'Dane Christianson · a 3×3×3 grown by two layers on four sides', category: 'cuboids', subGroup: 'Extended', badge: 'Shape shift' },
  { id: 'witeden-camouflage-3x3x3', title: 'WitEden Camouflage 3×3×3', subtitle: 'WitEden · looks like a 3×3×3 with a thin middle, turns about a hidden centre', category: 'cuboids', subGroup: 'Off-Centre', badge: 'Shape shift' },
  { id: 'witeden-roadblock-1', title: 'WitEden Roadblock I', subtitle: 'WitEden · thin slices on all three axes that block each other', category: 'cuboids', subGroup: 'Roadblock', badge: '5 layers' },
  { id: 'witeden-roadblock-2', title: 'WitEden Roadblock II', subtitle: 'WitEden · six thin layers under a thick one with upright strips', category: 'cuboids', subGroup: 'Roadblock', badge: '7 layers' },
  { id: 'troy-3d-star', title: 'Troy 3D-Star', subtitle: 'Troy Robinson · 3×3×3 as a star of two tetrahedra', category: 'shape', subGroup: 'Shape Mods', badge: 'Star' },
  { id: 'troy-truncated-3d-star', title: 'Troy Truncated 3D-Star', subtitle: 'Troy Robinson · the star with its eight tips cut off', category: 'shape', subGroup: 'Shape Mods', badge: 'Star' },
  { id: '3x3-double-cube-1', title: '3×3 Double Cube I', subtitle: 'CubeTwist · two 3×3×3s that share a column of three cubies', category: 'joined', subGroup: DOUBLE, badge: '2 × 3×3' },
  { id: '3x3-double-cube-2', title: '3×3 Double Cube II', subtitle: 'CubeTwist · two 3×3×3s that share a 1×2×3 block', category: 'joined', subGroup: DOUBLE, badge: '2 × 3×3' },
  { id: '3x3-double-cube-3', title: '3×3 Double Cube III (Fused)', subtitle: "Calvin's · two 3×3×3s that share a 2×2×2 block", category: 'joined', subGroup: DOUBLE, badge: '2 × 3×3' },
  { id: '3x3-triple-cube-1', title: '3×3 Triple Cube I', subtitle: 'CubeTwist · three 3×3×3s in a row, a shared column between them', category: 'joined', subGroup: TRIPLE, badge: '3 × 3×3' },
  { id: '3x3-triple-cube-2', title: '3×3 Triple Cube II', subtitle: 'CubeTwist · three 3×3×3s in a row, a shared 1×2×3 between them', category: 'joined', subGroup: TRIPLE, badge: '3 × 3×3' },
  { id: 'conjoined-triple-3x3', title: 'Conjoined Triple 3×3', subtitle: 'CubeTwist · one 3×3×3 standing on two others', category: 'joined', subGroup: TRIPLE, badge: '3 × 3×3' },
  { id: '4x4-double-cube', title: '4×4 Double Cube', subtitle: "Calvin's · two 4×4×4s joined along a shared edge", category: 'joined', subGroup: DOUBLE, badge: '2 × 4×4' },
  { id: '5x5-double-cube', title: '5×5 Double Cube', subtitle: "Calvin's · two 5×5×5s joined along a shared edge", category: 'joined', subGroup: DOUBLE, badge: '2 × 5×5' },
  { id: 'glubicle-double-2x2', title: 'Glubicle Double 2×2', subtitle: 'TheCubicle · two MeiLong 2×2×2s glued together at one corner', category: 'joined', subGroup: DOUBLE, badge: '2 × 2×2' },
  { id: 'glubicle-double-3x3', title: 'Glubicle Double 3×3', subtitle: 'TheCubicle · two MeiLong 3×3×3s glued together at one corner', category: 'joined', subGroup: DOUBLE, badge: '2 × 3×3' },
  { id: 'hybrid-siamese-3x3-2x2', title: 'Hybrid Siamese 3×3-2×2', subtitle: "Calvin's · a 3×3×3 and a 2×2×2 that share a corner", category: 'joined', subGroup: MIXED, badge: '3×3 + 2×2' },
  { id: 'hybrid-siamese-4x4-3x3', title: 'Hybrid Siamese 4×4 + 3×3', subtitle: "Calvin's · a 4×4×4 and a 3×3×3 that share a 2×2×2 block", category: 'joined', subGroup: MIXED, badge: '4×4 + 3×3' },
  { id: 'double-megaminx', title: 'Double Megaminx', subtitle: "Calvin's · two Megaminxes attached where a face layer was taken off", category: 'joined', subGroup: DOUBLE, badge: '2 × Megaminx' },
  { id: 'triple-megaminx', title: 'Triple Megaminx', subtitle: "Calvin's · three Megaminxes, two faces of the middle one still turn", category: 'joined', subGroup: TRIPLE, badge: '3 × Megaminx' },
  { id: 'double-pyraminx-v1', title: 'Double Pyraminx V1', subtitle: "Calvin's · two Pyraminxes that share a tip", category: 'joined', subGroup: DOUBLE, badge: '2 × Pyraminx' },
  { id: 'double-pyraminx-v2', title: 'Double Pyraminx V2', subtitle: "Calvin's · a tip of one Pyraminx is an edge of the other", category: 'joined', subGroup: DOUBLE, badge: '2 × Pyraminx' },
  { id: 'benjy-siamese-octagon', title: 'Benjy Siamese Octagon I', subtitle: 'Benjy · two octagonal 3×3×3 barrels side by side', category: 'joined', subGroup: DOUBLE, badge: '2 × Octagon' },
  { id: 'siamese-octagon-cube', title: 'Siamese Octagon-Cube', subtitle: "Calvin's · an octagonal 3×3×3 joined to a 3×3×3", category: 'joined', subGroup: MIXED, badge: 'Octagon + 3×3' },
  { id: 'siamese-cube-octagon-cube', title: 'Siamese Cube-Octagon-Cube', subtitle: "Calvin's · an octagonal 3×3×3 between two 3×3×3s", category: 'joined', subGroup: MIXED, badge: '3 in a row' },
  { id: 'siamese-octagon-cube-octagon', title: 'Siamese Octagon-Cube-Octagon', subtitle: "Calvin's · a 3×3×3 between two octagonal ones", category: 'joined', subGroup: MIXED, badge: '3 in a row' },
  { id: 'siamese-mirror-cube-1', title: 'CubeTwist Siamese Mirror Cube I', subtitle: 'CubeTwist · two mirror cubes grown together in a thin layer', category: 'joined', subGroup: DOUBLE, badge: '2 × Mirror' },
  { id: 'siamese-mirror-cube-2', title: 'CubeTwist Siamese Mirror Cube II', subtitle: 'CubeTwist · two mirror cubes grown together in a thick layer', category: 'joined', subGroup: DOUBLE, badge: '2 × Mirror' },
  { id: 'tony-overlapping-cube', title: 'Tony Overlapping Cube', subtitle: 'Tony Fisher · the edges of a 4×4×4 round the centres of a 3×3×3', category: 'joined', subGroup: MIXED, badge: '4×4 + 3×3' },
] as const satisfies readonly BandagedEntry[];

export type BandagedId = (typeof BANDAGED)[number]['id'];

export const isBandagedId = (id: string | null): id is BandagedId => BANDAGED.some((p) => p.id === id);
