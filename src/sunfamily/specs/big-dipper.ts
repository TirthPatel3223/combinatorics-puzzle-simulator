/**
 * MF8 Big Dipper: the Sunminx's pieces on a trapezo-rhombic dodecahedron (a rhombic dodecahedron with
 * one half turned 60° about a three-fold axis). It stands on that axis: three rhombi on top (U..),
 * three below (D..) and a band of six upright trapezoids. Colours and their arrangement:
 * docs/mf8-big-dipper.md.
 */

import type { Vec3 } from '../../puzzle/vec';
import type { SunSpec } from '../spec';

/** Upright trapezoid at `azimuth` degrees from the front towards the right. */
const band = (azimuth: number): Vec3 => {
  const a = (azimuth * Math.PI) / 180;
  return [Math.sin(a), 0, Math.cos(a)];
};

/** Rhombus leaning 35.26° from the vertical axis, above (`up` = 1) or below (−1). */
const cap = (azimuth: number, up: 1 | -1): Vec3 => {
  const [x, , z] = band(azimuth);
  return [x, up * Math.SQRT2, z];
};

export const BIG_DIPPER: SunSpec = {
  model: 'big-dipper',
  id: 'mf8-big-dipper',
  name: 'MF8 Big Dipper',
  year: 2018,
  designer: 'Mr. Fok',
  solid: 'trapezo-rhombic dodecahedron',
  size: '145 mm',
  faces: [
    { name: 'UL', normal: cap(-30, 1), color: '#1744b4' }, // blue
    { name: 'UR', normal: cap(90, 1), color: '#ecdfba' }, // cream
    { name: 'UB', normal: cap(210, 1), color: '#f07010' }, // orange
    { name: 'FL', normal: band(-60), color: '#d3261b' }, // red
    { name: 'F', normal: band(0), color: '#f4f4f1' }, // white
    { name: 'FR', normal: band(60), color: '#62b02c' }, // light green
    { name: 'BL', normal: band(240), color: '#62b4ea' }, // light blue
    { name: 'B', normal: band(180), color: '#f2c90f' }, // yellow
    { name: 'BR', normal: band(120), color: '#ef9bdb' }, // pink
    { name: 'DL', normal: cap(-30, -1), color: '#137a50' }, // dark green
    { name: 'DR', normal: cap(90, -1), color: '#7d8084' }, // grey
    { name: 'DB', normal: cap(210, -1), color: '#8470cc' }, // purple
  ],
  topRow: 6,
  clusters: [
    { faces: ['UB', 'UL', 'FL', 'BL'], color: 'B' },
    { faces: ['UL', 'UR', 'FR', 'F'], color: 'FL' },
    { faces: ['UR', 'UB', 'B', 'BR'], color: 'FR' },
    { faces: ['DB', 'DL', 'FL', 'BL'], color: 'F' },
    { faces: ['DL', 'DR', 'FR', 'F'], color: 'BR' },
    { faces: ['DR', 'DB', 'B', 'BR'], color: 'BL' },
  ],
  views: {
    // The three-fold corner of blue, white and red.
    corner: { toward: [-0.471, 0.333, 0.816], up: [0, 1, 0] },
    face: { toward: [0, 0, 1], up: [0, 1, 0] },
    // The edge between the blue rhombus and the white trapezoid.
    edge: { toward: [-0.289, 0.816, 1.5], up: [-0.289, 0.816, -0.5] },
  },
  examples: [
    { name: 'Sexy move', text: "UL F UL' F'" },
    { name: 'Jumble', text: 'UL+ F UL-' },
    { name: 'Block', text: 'UL+ F+' },
  ],
  about:
    "mf8's Big Dipper (2018, designed by Mr. Fok): the pieces of the Sunminx on a trapezo-rhombic " +
    "dodecahedron, which is Heaven's Eyes with one half turned 60°. Six rhombi and six trapezoids turn " +
    'in 36° steps. The angles of the solid are only nearly right for this (109.5° for 108°); the real ' +
    'puzzle takes up the difference in its joints, the model by letting each piece settle into its ' +
    'place. At six corners four pieces make a small hollow pyramid in a colour of its own.',
};
