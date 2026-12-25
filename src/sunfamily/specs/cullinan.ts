/**
 * MF8 Cullinan Cube: the Sunminx's pieces on a five-sided double pyramid without its tips. Where the
 * numbers and colours come from: docs/mf8-cullinan-cube.md.
 */

import type { FaceSpec, SunSpec } from '../spec';

/**
 * How far the ten side faces lean away from vertical, degrees. Fitted to the grooves of five shop
 * photos at once: 29.4, each photo alone 28.9-29.7 (tools/sunfamily/cullinan/fit_arcs.py). It makes
 * all neighbouring axes 59-61.6° apart; a regular dodecahedron's cap would need 26.6°.
 */
const LEAN = 29.5;
/**
 * Distance of the side faces and of the two pentagons from the centre. The same fit gives their ratio,
 * 1.022, and the grooves' distance from a face's centre sets the scale (0.315, as on the Sunminx).
 */
const SIDE = 1.051;
const POLE = 1.074;

const rad = Math.PI / 180;
/** A side face, `k` fifths of a turn from the front towards the right, leaning up or down. */
const side = (name: string, k: number, up: 1 | -1, color: string): FaceSpec => ({
  name,
  normal: [
    Math.sin(k * 72 * rad) * Math.cos(LEAN * rad),
    up * Math.sin(LEAN * rad),
    Math.cos(k * 72 * rad) * Math.cos(LEAN * rad),
  ],
  distance: SIDE,
  color,
});

export const CULLINAN: SunSpec = {
  model: 'cullinan',
  id: 'mf8-cullinan-cube',
  name: 'MF8 Cullinan Cube',
  year: 2020,
  designer: 'Mr. Fok',
  solid: 'pentagonal dipyramid without tips',
  size: '145 mm',
  // Named like the Megaminx from above; the face below F is DF, and so on around.
  faces: [
    { name: 'U', normal: [0, 1, 0], distance: POLE, color: '#f4f4f1' }, // white
    side('F', 0, 1, '#6cb320'), // light green
    side('R', 1, 1, '#ff8538'), // orange
    side('BR', 2, 1, '#64b2ea'), // light blue
    side('BL', 3, 1, '#efdcaa'), // cream
    side('L', 4, 1, '#f09cc6'), // pink
    side('DF', 0, -1, '#1a5cbc'), // blue
    side('DR', 1, -1, '#8f9593'), // grey
    side('DBR', 2, -1, '#74459c'), // purple
    side('DBL', 3, -1, '#0c9447'), // dark green
    side('DL', 4, -1, '#d3303a'), // red
    { name: 'D', normal: [0, -1, 0], distance: POLE, color: '#fac40a' }, // yellow
  ],
  topRow: 6,
  // Each sunken square has the colour of the upper face on the far side of the puzzle.
  clusters: [
    { faces: ['F', 'R', 'DR', 'DF'], color: 'L' },
    { faces: ['R', 'BR', 'DBR', 'DR'], color: 'F' },
    { faces: ['BR', 'BL', 'DBL', 'DBR'], color: 'R' },
    { faces: ['BL', 'L', 'DL', 'DBL'], color: 'BR' },
    { faces: ['L', 'F', 'DF', 'DL'], color: 'BL' },
  ],
  views: {
    // The three-fold corner of white, green and orange, with a sunken square below it.
    corner: { toward: [0.75, 1, 1.03], up: [0, 1, 0] },
    face: { toward: [0, Math.sin(LEAN * rad), Math.cos(LEAN * rad)], up: [0, 1, 0] },
    // Straight at the sunken square between F, R, DF and DR.
    edge: { toward: [Math.sin(36 * rad), 0, Math.cos(36 * rad)], up: [0, 1, 0] },
  },
  examples: [
    { name: 'Sexy move', text: "R U R' U'" },
    { name: 'Jumble', text: 'R+ U R-' },
    { name: 'Block', text: 'R+ U+' },
  ],
  about:
    "mf8's Cullinan Cube (2020, designed by Mr. Fok, first shown as the Sun Jumblix): the pieces of " +
    'the Sunminx on a five-sided double pyramid with its tips cut off, twelve faces that turn in 36° ' +
    'steps. Top and bottom look like Sunminx faces. Where four of the ten side faces meet, four ' +
    "pieces make a small sunken square in a colour of its own. The angles are only nearly the Sunminx's; " +
    'the real puzzle takes up the difference in its joints, the model by letting each piece settle into its place.',
};
