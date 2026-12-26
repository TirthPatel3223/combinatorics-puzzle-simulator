import { type Colours, FACES, type OctaSpec, CORNERS, TETRA, caps, inner, octahedron, planes } from '../spec';

/**
 * Distance of the 3x3x3 cuts from the centre, where a corner is at 1. 1/6 makes the lines on a face a
 * regular hexagram. Five studio photos
 * fitted it at 0.165 to 0.167 (tools/octahedra/refit.py), with the border at 1.47 mm.
 */
const CUT = 1 / 6;
/**
 * Sticker colours from LimCube's puzzle as photographed by TheCubicle and ZiiCube. Every pair of
 * neighbouring faces is seen on some photo: white and yellow are opposite, as are red and orange, blue and
 * green, purple and pink. Round white, seen from outside: blue, orange, purple clockwise.
 */
const COLOURS: Colours = {
  UFR: 0xf4f4f1, UBR: 0x2a59c4, DFR: 0xf7731a, UFL: 0x7c5cc4,
  DBL: 0xf9cf2c, DFL: 0x25a05a, UBL: 0xc81a18, DBR: 0xea8ac4,
};

/** LimCube Hexagram Octahedron: an octahedral 3x3x3 (Trajber's Octahedron) that also turns as a skewb. */
export const HEXAGRAM: OctaSpec = {
  id: 'limcube-hexagram-octahedron', name: 'LimCube Hexagram Octahedron', maker: 'LimCube', year: 2021,
  shape: 'Octahedral 3×3×3 + Skewb',
  // ZiiCube lists 96 x 96 x 79 mm: a 96 mm edge, so a corner is 96 / sqrt 2 = 68 mm from the centre.
  size: '96 mm edge', unitMm: 68, borderMm: 1.47, cornerMm: 1.1,
  coreBall: 0.97,
  faces: octahedron(COLOURS), cuts: [...planes(FACES, CUT), ...planes(TETRA, 0)], localCuts: [],
  rows: [
    { label: 'Corners', what: 'corner layer', grips: caps(FACES, CUT, 4) },
    { label: 'Middle', what: 'middle layer', grips: inner(['U', 'F', 'R'], -CUT, CUT, 4) },
    { label: 'Halves', what: 'half of the puzzle, 120° a step', grips: caps(CORNERS, 0, 3) },
  ],
  modes: [
    { id: 'outer', label: 'Corners', title: 'Clicks turn the corner layers (J)', offers: FACES },
    { id: 'half', label: 'Halves', title: 'Clicks turn the half on the clicked face by 120° (J)', offers: CORNERS },
  ],
  notation:
    '<code>U</code> = the U corner 90° clockwise, <code>2U</code> = the middle layer under it, <code>UFR</code> = the half on that face 120° clockwise; <code>\'</code> = anticlockwise, <code>U2</code> = 180°. <code>UFR</code> and <code>DBL</code> differ only by a turn of the whole puzzle.',
  scrambleNote: 'random turns', turns: 50,
  about:
    'Designed by Guan Yang and made by LimCube in 2021. It joins two puzzles on one octahedron: its six corners turn like those of a 3×3×3 (Trajber’s Octahedron), and it splits into halves that turn like a skewb. ' +
    'The cuts draw a six-pointed star on every face. There are 6 corners with four colours, 24 edge wings with two, 8 face centres and two kinds of 24 small triangles. ' +
    'Every turn is free in every position: it never blocks and never changes shape.',
  example: "U UFR R' UFL'",
};
