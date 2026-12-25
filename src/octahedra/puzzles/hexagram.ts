import { type Colours, FACES, type OctaSpec, CORNERS, TETRA, caps, inner, octahedron, planes } from '../spec';

/** Distance of the 3x3x3 cuts from the centre, where a corner is at 1. TODO: fit to photos (1/6 makes a regular hexagram). */
const CUT = 1 / 6;
const COLOURS: Colours = {
  // TODO: from photos, handedness too.
  UFR: 0xf5f5f2, UFL: 0x7a3aa8, UBL: 0xf57414, UBR: 0x11a94f, DFR: 0xd0202c, DFL: 0x9aa3ad, DBL: 0xffd21f, DBR: 0x1557d6,
};

/** LimCube Hexagram Octahedron: an octahedral 3x3x3 that also turns as a Skewb, by halves. */
export const HEXAGRAM: OctaSpec = {
  id: 'limcube-hexagram-octahedron', name: 'LimCube Hexagram Octahedron', maker: 'LimCube', year: 2022, shape: 'Octahedral 3×3×3 + Skewb', size: 'size unknown', unitMm: 60, borderMm: 1.3, cornerMm: 0.9,
  faces: octahedron(COLOURS), cuts: [...planes(FACES, CUT), ...planes(TETRA, 0)], localCuts: [],
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Middle', what: 'middle layer', grips: inner(['U', 'F', 'R'], -CUT, CUT, 4) },
    { label: 'Halves', what: 'half of the puzzle, 120° a step', grips: caps(CORNERS, 0, 3) },
  ],
  modes: [
    { id: 'outer', label: 'Corners', title: 'Clicks turn the corner layers (J)' },
    { id: 'half', label: 'Halves', title: 'Clicks turn halves by 120° (J)' },
  ],
  notation: '<code>U</code> = 90° clockwise, <code>\'</code> = anticlockwise, <code>U2</code> = 180°.',
  scrambleNote: 'random turns', turns: 60,
  about: 'TODO',
  example: "U UFR R' UFL'",
};
