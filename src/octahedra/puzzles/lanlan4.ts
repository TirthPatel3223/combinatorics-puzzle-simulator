import { type Colours, FACES, type OctaSpec, caps, inner, octahedron, planes } from '../spec';

/** Distance of the outer cuts from the centre, where a corner is at 1; the middle cut is at 0. TODO: fit to photos. */
const CUT = 0.3;
const COLOURS: Colours = {
  // TODO: from photos, handedness too.
  UFR: 0xf5f5f2, UFL: 0x7a3aa8, UBL: 0xf57414, UBR: 0x11a94f, DFR: 0xd0202c, DFL: 0x9aa3ad, DBL: 0xffd21f, DBR: 0x1557d6,
};

/** LanLan 4x4 Octahedron: a 4x4x4 in the shape of an octahedron. */
export const LANLAN4: OctaSpec = {
  id: 'lanlan-4x4-octahedron', name: 'LanLan 4×4 Octahedron', maker: 'LanLan', year: 2011, shape: 'Octahedral 4×4×4', size: 'size unknown', unitMm: 60, borderMm: 1.3, cornerMm: 0.9,
  faces: octahedron(COLOURS), cuts: [...planes(FACES, CUT), ...planes(['U', 'F', 'R'], 0)], localCuts: [],
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Inner', what: 'inner layer', grips: inner(FACES, 0, CUT, 4) },
  ],
  modes: [
    { id: 'outer', label: 'Corners', title: 'Clicks turn the corner layers (J)' },
    { id: 'inner', label: 'Inner', title: 'Clicks turn the inner layers (J)' },
  ],
  notation: '<code>U</code> = 90° clockwise, <code>\'</code> = anticlockwise, <code>U2</code> = 180°.',
  scrambleNote: 'random turns', turns: 60,
  about: 'TODO',
  example: "U 2R' F2 2D",
};
