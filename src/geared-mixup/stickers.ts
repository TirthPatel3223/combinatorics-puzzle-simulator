import { type P2, type PathNode, SketchError, arc, path, rot2 } from './sketch';

/**
 * Fitted sticker outlines of Meffert's Mixup Gear Cube (Geared Mixup).
 *
 * All three face outlines were fitted to a multi-photo D4-rectified consensus of real Meffert's
 * Gear Mixup puzzles (Jim Storer's archive, RubikStore studio photo, and CubeIn close-ups) by
 * `tools/geared-mixup/fit_stickers.py`:
 *  - `CENTRE_MM`: the 4-tooth '+' radial gear sticker (centred at (0, 0), 4-fold D4 symmetric).
 *    Extruding its padded plateau as a cone from the cube centre and slicing by the 45° cube-edge
 *    roof planes also generates the exact 'T'-lobed edge piece and its two roof stickers.
 *  - `PIN_MM`: the corner's inner diagonal teardrop post sticker (in (+u, +v) on u = v), acting as
 *    the conjugate inner bevel-gear tooth meshing directly with the 4-tooth radial gear valleys.
 *  - `CORNER_MM`: the corner's outer V-chevron / butterfly-wing sticker (in (+u, +v), mirror-symmetric
 *    about u = v).
 *
 * Model units: 1 = 30 mm (60 mm cube in [-1, 1]³).
 */

// <generated> by tools/geared-mixup/fit_stickers.py (re-run it to change these numbers)
export const CENTRE_MM = {
  dHub: 1.9481,
  rHub: 0.1120,
  xNk: 3.7601,
  wNk: 0.5387,
  rNk: 1.5688,
  xBlb: 7.7869,
  wBlb: 1.7126,
  rBlb: 1.6411,
  xTip: 10.4037,
  rTip: 0.6183,
} as const;
export const PIN_MM = {
  dIn: 8.8987,
  rIn: 1.1322,
  dOut: 10.9018,
  rOut: 0.6813,
} as const;
export const CORNER_MM = {
  ue: 27.7882,
  rVtx: 1.6006,
  ySh: 18.9965,
  rSh: 1.3721,
  xN: 25.1378,
  yN: 18.3665,
  rN: 1.6664,
  xM: 23.0924,
  yM: 10.4494,
  rM: 3.5872,
  xT: 20.1893,
  yT: 5.7661,
  rT: 1.2909,
  xB: 17.7289,
  yB: 11.9910,
  rB: 3.4262,
  dCr: 17.5564,
  rCr: 0.8651,
} as const;
export const PADDING_MM = 0.92;
export const EDGE_INSET_MM = 0.78;
export const EDGE_BEVEL_YF_MM = 29.25;
// </generated>

const U = 1 / 30;

/** 4-tooth '+' centre gear sticker on z = 1 (model units, CCW). */
export function centreSticker(mm: typeof CENTRE_MM = CENTRE_MM): P2[] {
  const s = Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, v * U])) as Record<keyof typeof CENTRE_MM, number>;
  const sec: readonly PathNode[] = [
    { p: [s.dHub, -s.dHub], r: s.rHub },
    { p: [s.xNk, -s.wNk], r: s.rNk },
    { p: [s.xBlb, -s.wBlb], r: s.rBlb },
    { p: [s.xTip, 0], r: s.rTip },
    { p: [s.xBlb, s.wBlb], r: s.rBlb },
    { p: [s.xNk, s.wNk], r: s.rNk },
  ];
  const nodes: PathNode[] = [];
  for (let k = 0; k < 4; k++) {
    const th = (k * Math.PI) / 2;
    for (const nd of sec) nodes.push({ p: rot2(nd.p, th), r: nd.r });
  }
  return path(nodes);
}

/** Corner inner diagonal teardrop pin sticker on F of UFR (+u, +v, model units, CCW). */
export function pinSticker(mm: typeof PIN_MM = PIN_MM): P2[] {
  const dIn = mm.dIn * U;
  const rIn = mm.rIn * U;
  const dOut = mm.dOut * U;
  const rOut = mm.rOut * U;
  const dist = dOut - dIn;
  if (dist <= Math.abs(rIn - rOut) + 1e-6 || rIn <= 1e-4 || rOut <= 1e-4) {
    throw new SketchError('bad teardrop circles');
  }
  const ca = (rIn - rOut) / dist;
  if (Math.abs(ca) >= 0.999) throw new SketchError('teardrop tangent fails');
  const alpha = Math.acos(ca);
  const cIn: P2 = [dIn, 0];
  const cOut: P2 = [dOut, 0];
  const pIn0: P2 = [cIn[0] + rIn * Math.cos(alpha), rIn * Math.sin(alpha)];
  const pOut0: P2 = [cOut[0] + rOut * Math.cos(-alpha), rOut * Math.sin(-alpha)];
  const local = [pIn0, ...arc(cIn, rIn, alpha, 2 * Math.PI - alpha, true), pOut0, ...arc(cOut, rOut, -alpha, alpha, true)];
  return local.map((p) => rot2(p, Math.PI / 4));
}

/** Corner outer V-chevron sticker on F of UFR (+u, +v, model units, CCW). */
export function cornerSticker(mm: typeof CORNER_MM = CORNER_MM): P2[] {
  const s = Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, v * U])) as Record<keyof typeof CORNER_MM, number>;
  const half: PathNode[] = [
    { p: [s.dCr, s.dCr], r: s.rCr },
    { p: [s.xB, s.yB], r: s.rB },
    { p: [s.xT, s.yT], r: s.rT },
    { p: [s.xM, s.yM], r: s.rM },
    { p: [s.xN, s.yN], r: s.rN },
    { p: [s.ue, s.ySh], r: s.rSh },
    { p: [s.ue, s.ue], r: s.rVtx },
  ];
  const mirrored = half
    .slice(1, 6)
    .reverse()
    .map((nd): PathNode => ({ p: [nd.p[1], nd.p[0]], r: nd.r }));
  return path([...half, ...mirrored]);
}
