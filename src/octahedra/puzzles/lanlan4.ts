import { type Colours, FACES, type OctaSpec, caps, inner, octahedron, planes } from '../spec';

/**
 * Distance of the outer cuts from the centre, where a corner is at 1; the middle cut is at 0. Fitted to the
 * black and the white puzzle of the shop photo separately (tools/octahedra/refit.py and lanlan4_fit.py): 0.2843
 * to 0.2860. The later fit with the rounding, on the black one, gives 0.2856.
 * Below 1/3, so the three cuts of a face leave a small upright triangle there: the 4x4x4's corner piece.
 */
const CUT = 0.285;
/**
 * The stickered LanLan. UFR grey, DFR yellow, DFL red, UFL green (black puzzle, round one corner), DBR
 * orange and DBL purple (white puzzle), UBL white and UBR blue (the mid-turn and stickerless photos).
 */
const COLOURS: Colours = {
  UFR: 0x9aa3ad, DFR: 0xffd21f, DFL: 0xd0202c, UFL: 0x11a94f, DBR: 0xf57414, DBL: 0x7a3aa8, UBL: 0xf5f5f2, UBR: 0x1557d6,
};

/** LanLan 4x4 Octahedron (Trajber's 4x4x4): a 4x4x4 in the shape of an octahedron, turning about its corners. */
export const LANLAN4: OctaSpec = {
  id: 'lanlan-4x4-octahedron', name: 'LanLan 4×4 Octahedron', maker: 'LanLan', year: 2010, shape: 'Octahedral 4×4×4',
  // Edge 74 mm (Twisty Puzzles museum), so a corner is 74 / sqrt 2 mm from the centre.
  size: '74 mm edges', unitMm: 52.33,
  // Rounding and both borders fitted together on the black puzzle only (tools/octahedra/lanlan4_round.py); the
  // white one is held out. The borders are measured from the flat of a face. The small triangles have a narrower
  // one: with the large stickers' border they would all but vanish.
  borderMm: 1.4, cornerMm: 1.8, small: { below: 100, borderMm: 0.95, cornerMm: 1.2 },
  faces: octahedron(COLOURS), cuts: [...planes(FACES, CUT), ...planes(['U', 'F', 'R'], 0)], localCuts: [],
  // The middle cuts go right through the puzzle; without this one sees through them edge-on. The ball is inside
  // the pieces at any radius short of the faces, and shows only in the gaps.
  coreBall: 0.95,
  // The plastic is rounded along the octahedron's edges and at its six points; less than on the real one, whose stickers sit off centre for it.
  roundMm: 0.9,
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Inner', what: 'inner layer', grips: inner(FACES, 0, CUT, 4) },
  ],
  modes: [
    { id: 'outer', label: 'Corners', title: 'Clicks turn the corner layers (J)' },
    { id: 'inner', label: 'Inner', title: 'Clicks turn the inner layers (J)' },
  ],
  notation: '<code>U D F B R L</code> name the six corners. <code>U</code> turns that corner layer 90° clockwise, <code>2U</code> the layer behind it; <code>\'</code> = anticlockwise, <code>U2</code> = 180°.',
  scrambleNote: 'random turns of corner and inner layers', turns: 45,
  about:
    "A 4×4×4 cut into an octahedron, after Jürgen Brandt's Trajber's 4×4×4 (2001); LanLan made it from 2010. The six " +
    'corners are the six sides of the cube. Every one of the 56 pieces has a single sticker: 8 small triangles (the ' +
    "4×4×4's corners, which only move among themselves), 24 wings and 24 centres, three of each colour. The triangles " +
    'show no twist, but no two of them are alike.',
  example: "U 2R' F2 2D",
};
