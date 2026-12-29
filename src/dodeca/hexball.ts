import { type Mat3, type Vec3, add, axisAngleMat3, mat3Vec, normalize } from '../puzzle/vec';
import type { Face } from './cells';
import { FIT } from './config';
import { DODECA_FACES } from './frames';
import { type Region, along } from './region';
import type { CapSpec, GripSpec } from './specs';

/**
 * VeryPuzzle's Megaminx Ball C1 (#60): a Megaminx as a ball on which two opposite parts, U and D, are cut in sixths while
 * the five neighbours round them still stand in fifths.
 *
 * The rule for pieces that do not fit: none is needed beyond the cuts themselves. A hexagon can stand in line with one of
 * its neighbours only, so the other four are blocked by what the hexagon holds across their cuts; every 12 degrees another
 * neighbour comes into line. A row of three pieces that has gone from a hexagon into a pentagon, or the other way round,
 * fills its place exactly, but its two inner seams lie elsewhere, so the turns whose cuts should run there are blocked.
 * How far such pieces stand across a cut, and why STRADDLE_TOL tells all of these cases from a fit: docs/megaminx-ball-c1.md.
 */
export const face = (id: string): Vec3 => DODECA_FACES.find((f) => f.id === id)!.n;
const UPPER = ['F', 'R', 'BR', 'BL', 'L'];
const LOWER = ['DR', 'DBR', 'B', 'DBL', 'DL'];
export const PENTAGONS: readonly string[] = [...UPPER, ...LOWER];
export const HEXAGONS = [{ id: 'U', ring: UPPER, lined: 'F' }, { id: 'D', ring: LOWER, lined: 'DR' }] as const;
/** Places in a full turn where a hexagon is in line with a neighbour: thirty, 12 degrees apart. */
export const HEXAGON_STOPS = 30;

const cut: Region = { type: 'half', n: [0, 0, 1], d: Math.cos(FIT.hexball.pentagon) };
const cap: Region = { type: 'half', n: [0, 0, 1], d: Math.cos(FIT.hexball.hexagon) };
/** The cuts in a hexagon that lie in line with no neighbour, named `U~1` to `U~5`; the sixth is the neighbour's own. */
const extra = (id: string, lined: string): CapSpec[] =>
  [1, 2, 3, 4, 5].map((k) => ({ id: `${id}~${k}`, n: mat3Vec(axisAngleMat3(face(id), (k * Math.PI) / 3), face(lined)), cut }));

const caps: readonly CapSpec[] = [...HEXAGONS.map(({ id }) => ({ id, n: face(id), cut: cap })), ...PENTAGONS.map((id) => ({ id, n: face(id), cut })), ...HEXAGONS.flatMap((h) => extra(h.id, h.lined))];
const ignore = (inside: ReadonlySet<string>) => {
  const own = HEXAGONS.find((h) => inside.has(h.id));
  return (name: string): boolean => (name.includes('~') ? !own || !name.startsWith(own.id) : !!own && name !== own.id && name !== own.lined);
};
const grips: readonly GripSpec[] = [
  ...HEXAGONS.map(({ id }) => ({ id, n: face(id), order: 6, stops: HEXAGON_STOPS, group: 'Hexagons' })),
  ...PENTAGONS.map((id) => ({ id, n: face(id), order: 5, group: 'Pentagons' })),
];

/**
 * Colours lie as on Brando's photos. Thin lines from middle to middle share the ball out in triangles. Each hexagon has one
 * colour; the ten others have two triangles each, the one named here and the one beside it at the hexagon, behind the first two names.
 */
const HUES: ReadonlyArray<readonly [string, number]> = [
  ['F R DR', 0x6d2a8f], ['R BR DBR', 0x55bdea], ['BR BL B', 0xe5321c], ['BL L DBL', 0xdfe4e6], ['L F DL', 0x0f9a72],
  ['DR DL F', 0xff8d0a], ['DBR DR R', 0xf9ea0c], ['B DBR BR', 0x96601f], ['DBL B BL', 0x2f4fc0], ['DL DBL L', 0xee62b4],
];
const middle = (names: readonly string[]): Face => ({ n: normalize(names.map(face).reduce((a, b) => add(a, b))), d: 1 });
const zones: readonly Face[] = [
  ...HEXAGONS.map(({ id }) => ({ n: face(id), d: 1, cap: along(cap, face(id)) })),
  ...HUES.flatMap(([names], i) => {
    const [a, b, c] = names.split(' ');
    return [middle([a, b, c]), middle([a, b, i < 5 ? 'U' : 'D'])];
  }),
];
const colours = [0xf6cfdf, 0x35c81e, ...HUES.flatMap(([, hue]) => [hue, hue])];

/** The half turn that swaps the hexagons, each with the pentagon it is in line with. */
const swap = axisAngleMat3(normalize(add(face('F'), face('DR'))), Math.PI);
const group: readonly Mat3[] = [axisAngleMat3([0, 1, 0], 0), swap];

/** Six bays in the edge of the sticker on a hexagon's middle, one towards every edge piece. */
const bays = (inside: ReadonlySet<string>): readonly Vec3[] => {
  const own = inside.size === 1 && HEXAGONS.find((h) => inside.has(h.id));
  return own ? caps.filter((c) => c.id === own.lined || c.id.startsWith(`${own.id}~`)).map((c) => c.n) : [];
};

export const HEXBALL = { caps, ignore, grips, zones, colours, group, cut, bays };
