import { type Colours, FACES, type OctaSpec, caps, inner, octahedron, planes } from '../spec';

/** Distance of the cuts from the centre, where a corner is at 1. TODO: fit to photos. */
const CUT = 0.18;
const COLOURS: Colours = {
  // TODO: from photos, handedness too.
  UFR: 0xf5f5f2, UFL: 0x7a3aa8, UBL: 0xf57414, UBR: 0x11a94f, DFR: 0xd0202c, DFL: 0x9aa3ad, DBL: 0xffd21f, DBR: 0x1557d6,
};

/** DianSheng Galaxy Dual Octahedron: a 3x3x3 in the shape of an octahedron (Trajber's Octahedron). */
export const DUAL: OctaSpec = {
  id: 'diansheng-dual-octahedron', name: 'DianSheng Galaxy Dual Octahedron', maker: 'DianSheng', year: 2025, shape: 'Octahedral 3×3×3', size: 'size unknown', unitMm: 60, borderMm: 1.3, cornerMm: 0.9,
  faces: octahedron(COLOURS), cuts: planes(FACES, CUT), localCuts: [],
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Middle', what: 'middle layer', grips: inner(['U', 'F', 'R'], -CUT, CUT, 4) },
  ],
  modes: [],
  notation: '<code>U</code> = 90° clockwise, <code>\'</code> = anticlockwise, <code>U2</code> = 180°.',
  scrambleNote: 'random turns', turns: 60,
  about: 'TODO',
  example: "U R' F2 2U",
};
