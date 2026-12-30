/**
 * Little mechanisms that solve into the wrong-looking place: the Square Honeycomb's twelve wedges with one half of them set a quarter
 * turn round (X-2x2 V2 and V3), and a 2x2x2 whose corners are caps with the wedges of a 16-part ring under them (SQ224 Plus),
 * or of a 12-part ring in a taller box (SQ224).
 */

import { axisAngleMat3, normalize } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, BLUE, CUBE, CUBE_GROUP, D, FACES, GREEN, HALVES, ORANGE, RED, STICKERS, WHITE, X, Y, YELLOW, Z, aim, cubeBody, grip, groupOf, keptBy, neg } from '../kit';
import type { Cut, Grip, Side } from '../spec';
import { type Surf, plane } from '../surface';

/** Top, bottom, front, back, right, left: the V3 has blue on top, as on the photographs, and white in front. */
const X_COLORS = [BLUE, GREEN, WHITE, YELLOW, RED, ORANGE];
const X_LOOK = { ...STICKERS, border: 0.062, corner: 0.045, round: 0.036 };

/** The direction `a` degrees round from the top, clockwise seen from the front. */
const clock = (a: number) => normalize([Math.sin(a * D), Math.cos(a * D), 0]);
const MID = 'Layers';

function xThree(): Draft {
  const front = plane(Z, 0);
  const on = (side: Side) => (a: number): Cut => ({ s: plane(clock(a), 0), within: [[0, side]] });
  const layer = (name: string, label: string, side: Side): Grip => ({ ...grip(name, label, MID, side > 0 ? Z : neg(Z), [[front, side]], 30, 2), cycle: 12 });
  return {
    name: 'X-2×2 V3', kind: 'Cheese', meta: 'Lee · Calvin’s',
    legend: "<code>F</code>, <code>B</code> = 30° clockwise. <code>U</code>, <code>UUR</code>, <code>URR</code>, <code>R</code>, <code>DRR</code>, <code>DDR</code> = 180°. <code>'</code> = anticlockwise.",
    about: 'Two layers of six wedges, one behind the other. Three cuts, 60° apart, part each layer, but those behind stand a quarter turn round from those in front: no cut goes right through the solved cube, and only the two layers turn. Once their cuts line up, half the cube turns over along any of them and swaps wedges between the layers.',
    body: cubeBody, colors: X_COLORS,
    cuts: [{ s: front }, ...[0, 60, 120].map(on(1)), ...[30, 90, 150].map(on(-1))],
    grips: [
      layer('F', 'front layer', 1),
      layer('B', 'back layer', -1),
      ...([['U', 'top half', 0], ['UUR', 'half to the right of the top', 30], ['URR', 'half above the right', 60], ['R', 'right half', 90], ['DRR', 'half below the right', 120], ['DDR', 'half to the right of the bottom', 150]] as const).map(([name, label, a]) => grip(name, label, 'Halves', clock(a), [[plane(clock(a), 0), 1]], 180, 1)),
    ],
    group: groupOf([axisAngleMat3(Z, 180 * D), axisAngleMat3(normalize([1, 1, 0]), 180 * D)]),
    views: CUBE.views, look: X_LOOK,
    shifts: true, bandaged: true, wheels: MID, scramble: 12, example: "F UUR DDR B' F URR",
  };
}

function xTwo(): Draft {
  const level = plane(Y, 0);
  /** Halfway between straight up and one side: 60° from the top. */
  const slant = (side: typeof X) => normalize([Math.sin(60 * D) * side[0], Math.cos(60 * D), Math.sin(60 * D) * side[2]]);
  const fan = (along: typeof X, side: Side): Cut[] => {
    const across = along === Z ? X : Z;
    return [plane(along, 0), plane(slant(across), 0), plane(slant(neg(across)), 0)].map((s) => ({ s, within: [[0, side]] }));
  };
  const layer = ({ name, label, n }: (typeof FACES)[number]) => grip(name, `${label} layer`, MID, n, [[plane(n, 0), 1]], 60, 3);
  const half = (name: string, label: string, n: typeof X) => grip(name, label, 'Slanted halves', n, [[plane(n, 0), 1]], 180, 1);
  return {
    name: 'X-2×2 V2', kind: 'Cheese', meta: 'Lee · Calvin’s',
    legend: "<code>F</code>, <code>B</code>, <code>R</code>, <code>L</code> = 60° clockwise. <code>U</code>, <code>D</code> = 90° clockwise. <code>UR</code>, <code>UL</code>, <code>UF</code>, <code>UB</code> = 180°. <code>'</code> = anticlockwise.",
    about: 'The twelve wedges of the Kanyon Square Honeycomb in a cube, with the lower half set a quarter turn round: the wedges on top fan out as seen from the front, those below as seen from the right. Only the top and the bottom half turn when it is solved. After a quarter turn the cuts line up: then two layers turn in sixths, and slanted halves turn over.',
    body: cubeBody, colors: [RED, ORANGE, WHITE, YELLOW, GREEN, BLUE],
    cuts: [{ s: level }, ...fan(Z, 1), ...fan(X, -1)],
    grips: [
      ...FACES.filter(({ n }) => n[1] === 0).map(layer),
      ...HALVES.slice(0, 2).map((g) => ({ ...g, group: 'Level halves' })),
      half('UR', 'half to the upper right', slant(X)),
      half('UL', 'half to the upper left', slant(neg(X))),
      half('UF', 'half to the upper front', slant(Z)),
      half('UB', 'half to the upper back', slant(neg(Z))),
    ],
    group: groupOf([axisAngleMat3(Y, 180 * D), axisAngleMat3(normalize([1, 0, 1]), 180 * D)]),
    views: CUBE.views, look: X_LOOK,
    shifts: true, bandaged: true, wheels: MID, scramble: 14, example: "D' UL F2 UR U' D",
  };
}

/** Half the height of the two rings between the caps. */
export const RING = 0.5;
/** Half the height of the box of the SQ224, whose caps are cubes. */
export const TALL = 1.5;

/** Halves that always turn, and under each side a ring of wedges `step` degrees wide. */
function ringed(step: number): Pick<Draft, 'cuts' | 'grips'> {
  const caps: readonly Surf[] = [plane(Y, RING), plane(neg(Y), RING)];
  const spokes = Array.from({ length: 180 / step }, (_, i) => i * step).filter((a) => a % 90).map((a): Cut => ({ s: plane(aim(a), 0), within: [[3, -1], [4, -1]] }));
  return {
    cuts: [plane(X, 0), plane(Y, 0), plane(Z, 0), ...caps].map((s): Cut => ({ s })).concat(spokes),
    grips: [
      ...HALVES,
      ...FACES.map(({ name, label, n }) => grip(name.toLowerCase(), `ring under the ${label}`, 'Rings', n, [[plane(n, 0), 1], [plane(n, RING), -1]], step, 3)),
    ],
  };
}

function sq224(): Draft {
  const { cuts, grips } = ringed(30);
  return {
    name: 'WitEden SQ224', kind: '2×2×4', meta: 'WitEden',
    about: 'A 2×2×4 crossed with a Square-1. Four cubes lie at either end, and between them two flat rings of twelve wedges, 30° wide each: every corner has a wedge on both its sides and one round its edge. The halves always turn, also out of shape. The ring under a side turns by itself in twelfths, but only while all four cubes of that half are on that side.',
    body: FACES.map(({ n }, i) => ({ s: plane(n, n[1] ? TALL : 1), color: i })), colors: [WHITE, YELLOW, GREEN, BLUE, RED, ORANGE], cuts, grips,
    group: keptBy(groupOf([axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 180 * D)]), cuts), views: CUBE.views,
    look: { plastic: BLACK, border: 0.05, corner: 0.09, round: 0.026, ridge: 0.045 },
    shifts: true, bandaged: true, scramble: 60, example: "u3 R2 d2 F2 U' R",
  };
}

function sq224Plus(): Draft {
  const { cuts, grips } = ringed(22.5);
  return {
    name: 'SQ224 Plus', kind: '2×2 mod', meta: 'Ji',
    about: 'A 2×2×2 crossed with a Square-1. Every corner is a cap with four wedges under it, 22.5° wide each. The halves always turn. The ring of 16 wedges under a side turns by itself in sixteenths, but only while all four caps of that half are on that side.',
    body: cubeBody, colors: [WHITE, YELLOW, ORANGE, RED, GREEN, BLUE], cuts, grips,
    group: keptBy(CUBE_GROUP, cuts), views: CUBE.views,
    look: { plastic: BLACK, border: 0.034, corner: 0.03, round: 0.024, ridge: 0.045 },
    shifts: true, bandaged: true, scramble: 60, example: "u3 R2 d5 F2 U' R",
  };
}

export const NEW_BODIES: Family = { 'calvins-x-2x2-v2': xTwo, 'calvins-x-2x2-v3': xThree, 'witeden-sq224': sq224, 'sq224-plus': sq224Plus };
