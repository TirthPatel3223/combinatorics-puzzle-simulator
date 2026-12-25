import { type Colours, FACES, type OctaSpec, caps, inner, octahedron, planes } from '../spec';

/**
 * Distance of the cuts from the centre, where a corner is at 1. Fitted to the seams of three of the maker's
 * pictures (tools/octahedra/dual_fit.py, docs/diansheng-dual-octahedron.md).
 */
const CUT = 0.22;

/**
 * Plastic colours from the maker's pictures. Opposite faces: white and yellow, red and orange, blue and green,
 * purple and grey. Seen from outside round the white face, clockwise: blue, red, purple.
 */
const COLOURS: Colours = {
  UFR: 0xff8426, UFL: 0x7d35c4, DFL: 0xf1f1ee, DFR: 0x2763c9,
  DBL: 0xd3121c, UBL: 0x27ab45, UBR: 0xf8d71c, DBR: 0x8b8d91,
};

/** DianSheng Galaxy Dual Octahedron: a 3x3x3 in the shape of an octahedron (Trajber's Octahedron), stickerless. */
export const DUAL: OctaSpec = {
  id: 'diansheng-dual-octahedron', name: 'DianSheng Galaxy Dual Octahedron', maker: 'DianSheng', year: 2026, shape: 'Octahedral 3×3×3',
  // The maker prints 85 × 78 × 60 mm, which shops give as the box. The edge of about 68 mm is an estimate.
  size: 'edge about 68 mm', unitMm: 48, borderMm: 0, cornerMm: 1.4,
  stickerless: { depthMm: 2, bevelMm: 0.35, coreColor: 0xd9d3c1 },
  faces: octahedron(COLOURS), cuts: planes(FACES, CUT), localCuts: [],
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Middle', what: 'middle layer', grips: inner(['U', 'F', 'R'], -CUT, CUT, 4) },
  ],
  modes: [
    { id: 'outer', label: 'Corners', title: 'Clicks turn the corner layers (J)' },
    { id: 'inner', label: 'Middle', title: 'Clicks turn the middle layers (J)' },
  ],
  notation:
    '<code>U</code> = the U corner 90° clockwise, <code>\'</code> = anticlockwise, <code>U2</code> = 180°. ' +
    '<code>2U</code>, <code>2F</code>, <code>2R</code> = the middle layer, turned like U, F or R.',
  scrambleNote: 'random turns', turns: 25,
  about:
    'DianSheng’s 2026 octahedron (双子八面体, “dual octahedron”) is a 3×3×3 cut into the shape of an octahedron, the design known as Trajber’s Octahedron from the early 1980s. ' +
    'The six corners are the cube’s centres: they turn by 90°, carry four colours each and so show how they are turned. Twelve edges have two colours and eight face triangles one. ' +
    'A face triangle can end up twisted without showing it, so two positions that look alike can differ inside.',
  example: "U R' F2 2U",
};
