/** SengSo War Drums: truncated tetrahedra of 2, 4 and 5 layers. The one of 3 layers is the Hanoiminx (src/dodeca). */

import { HANOI_GROUP, HANOI_HEXAGONS, HANOI_TRIANGLES } from '../../dodeca/frames';
import { type Vec3, dot, scale } from '../../puzzle/vec';
import { BLUE, type Draft, type Family, GREEN, PLAIN, RED, Y, YELLOW, aim, grip } from '../kit';
import type { Face, Grip } from '../spec';
import { type P2, type Surf, ball, gap, lathe, plane } from '../surface';

interface Drum {
  /** 1 / radius of the domed hexagons, which are highest at 1; how high the flat triangles lie. */
  readonly bend: number;
  readonly triangle: number;
  /** The cuts under a hexagon, flat, from the outside in. */
  readonly hexagon: readonly number[];
  /** The cuts under a triangle: profiles turned round its axis. */
  readonly small: ReadonlyArray<readonly P2[]>;
  readonly touching?: boolean;
}

/** Height d at the distance 1 from the axis, rising by `slope`: a wide cone. */
const flare = (d: number, slope: number): P2[] => [[0, d - slope], [2, d + slope]];
/** The same, but no lower than the cone on which the layers of two triangles beside each other touch, right through the middle of an edge between hexagons. */
const TOUCH = Math.SQRT1_2;
const touching = (d: number, slope: number): P2[] => {
  const r = (d - slope) / (TOUCH - slope);
  // The points beside the corner keep `lathe` from cutting it off by more than that.
  const by = 0.04;
  return [[0, d - slope], [r - by, TOUCH * r - slope * by], [r, TOUCH * r], [r + by, TOUCH * (r + by)], [2, 2 * TOUCH]];
};

/** Fitted to crossings and seams in shop photos of the solved puzzles with tools/drums/final.py, the body touched up on all twelve photos of docs/war-drums.md. */
const DRUMS = {
  two: { bend: 0.305, triangle: 1.235, hexagon: [0.53], small: [touching(0.715, 0)], touching: true },
  four: { bend: 0.215, triangle: 1.215, hexagon: [0.676, 0.474], small: [flare(0.959, 0.28), touching(0.727, 0.12)], touching: true },
  five: { bend: 0.275, triangle: 1.165, hexagon: [0.639, 0.44], small: [flare(0.983, 0.355), flare(0.822, 0.448)] },
} satisfies Record<string, Drum>;

const LABELS: Readonly<Record<string, string>> = { F: 'front hexagon', R: 'right hexagon', L: 'left hexagon', D: 'bottom hexagon', B: 'back triangle', DL: 'lower left triangle', DR: 'lower right triangle', U: 'top triangle' };

function drum(name: string, d: Drum, meta: string, about: string, example: string, scramble: number): Draft {
  const hexagon = (n: Vec3, k: number): Surf => plane(n, d.hexagon[k]);
  const small = (n: Vec3, k: number): Surf => lathe(n, d.small[k]);
  const faces = [{ list: HANOI_HEXAGONS, cut: hexagon, what: 'hexagon' }, { list: HANOI_TRIANGLES, cut: small, what: 'triangle' }];
  const outer = faces.flatMap(({ list, cut, what }) => list.map(({ id, n }) => grip(id, LABELS[id], what === 'hexagon' ? 'Hexagons' : 'Triangles', n, [[cut(n, 0), 1]], 120, 2)));
  const second = d.hexagon.length < 2 ? [] : faces.flatMap(({ list, cut, what }) => list.map(({ id, n }): Grip => grip(`2${id}`, `second layer under the ${LABELS[id]}`, `Second layers, ${what}s`, n, [[cut(n, 0), -1], [cut(n, 1), 1]], 120, 1)));
  return {
    name,
    kind: 'Truncated tetrahedron',
    meta,
    about,
    body: [...HANOI_HEXAGONS.map(({ n }, i): Face => ({ s: ball(scale(n, 1 - 1 / d.bend), 1 / d.bend), color: i })), ...HANOI_TRIANGLES.map(({ n }, i): Face => ({ s: plane(n, d.triangle), color: i }))],
    // A triangle has the colour of the hexagon opposite.
    colors: [BLUE, GREEN, YELLOW, RED],
    cuts: faces.flatMap(({ list, cut }) => list.flatMap(({ n }) => d.hexagon.map((_, k) => ({ s: cut(n, k) })))),
    grips: [...outer, ...second],
    group: HANOI_GROUP,
    look: { ...PLAIN, through: true, round: 0.024, ridge: 0.03, inner: 0.016 },
    views: { corner: { dir: aim(32, 32), up: Y }, face: { dir: HANOI_HEXAGONS[0].n, up: Y }, edge: { dir: aim(60, 30), up: Y } },
    // Between two cones that touch there is a slit on either side of the line where they do: no piece reaches into it.
    ...(d.touching ? { empty: (p: Vec3) => HANOI_HEXAGONS.filter(({ n }) => dot(n, p) > d.hexagon[d.hexagon.length - 1]).length > 1 && HANOI_TRIANGLES.every(({ n }) => gap(small(n, d.small.length - 1), p) < 0) } : {}),
    scramble,
    example,
  };
}

export const WAR_DRUMS: Family = {
  'sengso-war-drum-2': () => drum('War Drum 2-Layer', DRUMS.two, 'SengSo · 39 mm edges', 'A Hanoiminx without its edges: the cuts of two neighbouring triangles meet in the middle of the edge between two hexagons.', "F U R' DL", 25),
  'sengso-war-drum-4': () => drum('War Drum 4-Layer', DRUMS.four, 'SengSo', 'Between the 3-layer drum, the Hanoiminx, and the 5-layer one: the edges between the hexagons have two halves.', "F 2U R' 2DL", 40),
  'sengso-war-drum-5': () => drum('War Drum 5-Layer', DRUMS.five, 'SengSo · 57 mm edges', 'The biggest drum: a Hanoiminx with a second layer under each of its eight faces.', "F 2U R' 2DL", 50),
};
