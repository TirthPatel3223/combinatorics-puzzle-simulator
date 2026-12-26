/**
 * MF8 Heaven's Eyes: the Sunminx's pieces on a rhombic dodecahedron. Colours and their arrangement:
 * docs/mf8-heavens-eyes.md.
 */

import type { SunSpec } from '../spec';

export const HEAVENS_EYES: SunSpec = {
  model: 'heavens-eyes',
  id: 'mf8-heavens-eyes',
  name: "MF8 Heaven's Eyes",
  year: 2018,
  designer: 'Mr. Fok',
  solid: 'rhombic dodecahedron',
  size: '120–145 mm',
  // Named like the edges of a cube standing with a four-fold corner on top.
  faces: [
    { name: 'UF', normal: [0, 1, 1], color: '#f4f4f1' }, // white
    { name: 'UR', normal: [1, 1, 0], color: '#d3261b' }, // red
    { name: 'UB', normal: [0, 1, -1], color: '#f2c90f' }, // yellow
    { name: 'UL', normal: [-1, 1, 0], color: '#8470cc' }, // purple
    { name: 'FR', normal: [1, 0, 1], color: '#62b02c' }, // light green
    { name: 'FL', normal: [-1, 0, 1], color: '#62b4ea' }, // light blue
    { name: 'BR', normal: [1, 0, -1], color: '#1744b4' }, // blue
    { name: 'BL', normal: [-1, 0, -1], color: '#137a50' }, // dark green
    { name: 'DF', normal: [0, -1, 1], color: '#ecdfba' }, // cream
    { name: 'DR', normal: [1, -1, 0], color: '#ef9bdb' }, // pink
    { name: 'DB', normal: [0, -1, -1], color: '#7d8084' }, // grey
    { name: 'DL', normal: [-1, -1, 0], color: '#f07010' }, // orange
  ],
  topRow: 6,
  clusters: [
    { faces: ['UF', 'UR', 'UB', 'UL'], color: 'FL' },
    { faces: ['UF', 'FR', 'DF', 'FL'], color: 'DL' },
    { faces: ['UR', 'BR', 'DR', 'FR'], color: 'UF' },
    { faces: ['UB', 'BL', 'DB', 'BR'], color: 'DR' },
    { faces: ['UL', 'FL', 'DL', 'BL'], color: 'UB' },
    { faces: ['DF', 'DR', 'DB', 'DL'], color: 'FR' },
  ],
  views: {
    // The three-fold corner of white, red and light green, as on the shop's photo.
    corner: { toward: [1, 1, 1], up: [0, 1, 0] },
    face: { toward: [0, 1, 1], up: [0, 1, -1] },
    edge: { toward: [1, 1, 2], up: [0, 1, 0] },
  },
  examples: [
    { name: 'Sexy move', text: "UR UF UR' UF'" },
    { name: 'Jumble', text: 'UR+ UF UR-' },
    { name: 'Block', text: 'UR+ UF+' },
  ],
  about:
    "mf8's Heaven's Eyes (2018, designed by Mr. Fok): the pieces of the Sunminx on another core, so " +
    'twelve rhombic faces turn in 36° steps. The angles of a rhombic dodecahedron are only nearly ' +
    'right for this (109.5° for 108°); the real puzzle takes up the difference in its joints, the ' +
    'model by letting each piece settle into its place. At six corners four pieces make a small ' +
    'hollow pyramid in a colour of its own.',
};
