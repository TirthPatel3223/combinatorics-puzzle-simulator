import type { BigminxId } from './ids';

/**
 * The many-layered Megaminxes of ShengShou, and the 1x1. Change constants here only; docs/big-minxes.md says where each
 * number comes from. The inscribed sphere of the dodecahedron has radius 1: a face lies at n.x = 1, a cut at n.x = depth.
 */
export interface BigminxSpec {
  readonly id: BigminxId;
  readonly name: string;
  readonly maker: string;
  readonly year: string;
  readonly layers: number;
  /** Edge in millimetres, and whether it was only estimated. */
  readonly edgeMm: number;
  readonly edgeNote?: string;
  /** Depths of the cuts, outermost first. */
  readonly cuts: readonly number[];
  /** How far the middle of a face stands out: the faces are domed, their edges straight. */
  readonly bulge: number;
  readonly colours: readonly string[];
  readonly about: string;
}

/** Evenly spaced cuts after a wider first row, from the first depth to the last. */
const rows = (n: number, first: number, last: number): number[] => Array.from({ length: n }, (_, i) => first + ((last - first) * i) / Math.max(1, n - 1));

/**
 * U F R BR BL L D DR DBR B DBL DL. Around the blue face, clockwise from outside: white, yellow, light green, pink, red;
 * opposite pairs blue and light blue, white and grey, red and orange, pink and purple, light green and dark green,
 * yellow and apricot. The store's photos of all four agree.
 */
const SHENGSHOU = ['#1257c9', '#f3f1ea', '#e3202c', '#f56fa6', '#8bd12a', '#ffd21a', '#27b5d6', '#0f8f4c', '#f3d9a0', '#a7a9ab', '#ff7a1c', '#8f3fae'];
/** The FangShi LimCube set: white, green, red, dark blue, yellow, purple, grey, cream, pink, light green, orange, light blue. */
const FANGSHI = ['#f3f3f1', '#0f8f56', '#b8242f', '#2b2a80', '#f7cf0c', '#5e4694', '#8b8f8d', '#f3eab4', '#f29ac4', '#8cc63f', '#f58220', '#5fb9e6'];

const list: BigminxSpec[] = [
  {
    id: '1x1-megaminx', name: '1×1 Megaminx', maker: 'TheCubicle', year: '2015', layers: 1, edgeMm: 14, cuts: [], bulge: 0, colours: FANGSHI,
    about: 'The Megaminx for a rest day: one solid piece with twelve stickers, about as big as the centre of a real Megaminx. It is solved however you hold it.',
  },
  {
    id: 'shengshou-examinx', name: 'Examinx', maker: 'ShengShou', year: '2019', layers: 11, edgeMm: 62, cuts: rows(5, 0.8655, 0.6258), bulge: 0.0073, colours: SHENGSHOU,
    about: 'The 11-layer Megaminx: five cuts parallel to every face, 151 tiles on each. It never blocks; the face and slice turns are all its moves.',
  },
  {
    id: 'shengshou-zettaminx', name: 'Zettaminx', maker: 'ShengShou', year: '2022', layers: 13, edgeMm: 68, edgeNote: 'about', cuts: rows(6, 0.8965, 0.627), bulge: 0.075, colours: SHENGSHOU,
    about: 'The 13-layer Megaminx: six cuts parallel to every face, 211 tiles on each. Its faces are slightly domed, which bends the rows near the edges.',
  },
  {
    id: 'shengshou-yottaminx', name: 'Yottaminx', maker: 'ShengShou', year: '2024', layers: 15, edgeMm: 75, cuts: rows(7, 0.902, 0.627), bulge: 0.08, colours: SHENGSHOU,
    about: 'The 15-layer Megaminx, first built by Matthew Bahner in 2011 and mass-produced by ShengShou: seven cuts parallel to every face, 281 tiles on each, on slightly domed faces.',
  },
  {
    id: 'shengshou-ronnaminx', name: 'Ronnaminx', maker: 'ShengShou', year: '2025', layers: 17, edgeMm: 85, edgeNote: 'about', cuts: rows(8, 0.904, 0.635), bulge: 0.125, colours: SHENGSHOU,
    about: 'The 17-layer Megaminx: eight cuts parallel to every face, 361 tiles on each, on domed faces. The largest one ever mass-produced.',
  },
];
export const BIGMINX_SPECS = Object.fromEntries(list.map((s) => [s.id, s])) as Readonly<Record<BigminxId, BigminxSpec>>;

/**
 * Profile of the domes: the power mean, with this power negated, of the distances from the five sides. Such a mean is concave,
 * so a dome is hollow nowhere, not even towards the corners. A smaller power would make it rise so steeply along the puzzle's
 * edges that two faces meet in a groove there; a larger one would leave ridges on it.
 */
export const DOME_POWER = 2.5;

/** Lengths as shares of the inradius, so the seams look alike on all of them. */
export const LOOK = {
  body: '#19191b',
  /** Half the space between two tiles, the rounding along the seams, and along the puzzle's own edges. */
  gap: 0.0014,
  bevel: 0.0045,
  rim: 0.009,
  /** The puzzle's edges are this much blunted: two tiles meet there without a gap. */
  edge: 0.0008,
  /** Height down to which a tile's sides are coloured. */
  skirt: 0.975,
  /** The 1x1: rounding of its edges, border of black beside them, rounding of the sticker's corners. */
  one: { round: 0.14, border: 0.075, corner: 0.025, lift: 0.006 },
} as const;
export const SCENE_SCALE = 1.2;
export const TIMING = { turnMs: 320, scrambleMoveMs: 18 } as const;
