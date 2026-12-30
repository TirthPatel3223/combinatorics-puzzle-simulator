/**
 * Boxes with more layers inside than they show: a 4×4×4, a 5×5×5 or a 4×4×5 whose cells are partly glued together and grown outwards.
 * Every cut of the core stays a cut of the puzzle. Where a glued piece lies across one, that layer is stuck until turns have moved
 * the piece off, so nothing here says which turns are allowed. One is a layer of the core. docs/camouflage-cuboids.md has the sources.
 */

import { BLACK, SILVER } from '../../render/silver';
import { type Vec3, dot, scale } from '../../puzzle/vec';
import { CUT, type Poly, box, clip } from '../geom';
import { CUBE_VIEWS, type FaceId, FACE_NAME, NORMAL, beyond, gridPieces } from '../grids';
import type { Grip, Half, Piece, Tile } from '../spec';
import { type State, move } from '../state';
import { type Draft, STICKERS } from './common';
import { HIDDEN_PLANS } from './hiddenPlans';

const ORDER: readonly FaceId[] = ['R', 'L', 'U', 'D', 'F', 'B'];
const minus = (n: Vec3): Vec3 => [-n[0], -n[1], -n[2]];

const layer = (f: FaceId, d: number, name: string, label: string, group: string, rank: number, to?: number): Grip => ({
  name, label, group, axis: NORMAL[f], degrees: 90, region: to === undefined ? [beyond(f, d)] : [beyond(f, d), [minus(NORMAL[f]), -to] as Half], rank,
});

/** Layers of a 4×4×4 core. */
const four = (): Grip[] => [
  ...ORDER.map((f) => layer(f, 1, f, `outer ${FACE_NAME[f]} layer`, 'Outer layers', 2)),
  ...ORDER.map((f) => layer(f, 0, `2${f}`, `second layer from the ${FACE_NAME[f]}`, 'Inner layers', 1, 1)),
  ...ORDER.map((f) => layer(f, 0, `${f}w`, `${FACE_NAME[f]} half`, 'Halves', 0)),
];

/** Layers of a 5×5×5 core. */
const five = (): Grip[] => [
  ...ORDER.map((f) => layer(f, 1.5, f, `outer ${FACE_NAME[f]} layer`, 'Outer layers', 2)),
  ...ORDER.map((f) => layer(f, 0.5, `2${f}`, `second layer from the ${FACE_NAME[f]}`, 'Inner layers', 1, 1.5)),
  ...([['M', 'L'], ['E', 'D'], ['S', 'F']] as const).map(([name, f]) => layer(f, -0.5, name, 'middle layer', 'Middle layers', 1, 0.5)),
  ...ORDER.map((f) => layer(f, 0.5, `${f}w`, `two ${FACE_NAME[f]} layers`, 'Two layers at once', 0)),
];


const WITEDEN = ['#f4f4f1', '#a2263a', '#1b8a3e', '#e3cf1f', '#f06f1e', '#1f9be8'];
const LOOK = { ...STICKERS, radius: 0.1, border: 0.1, corner: 0.2 };

/** Big layers are two cells thick, thin ones one: 23 and 11.5 mm. */
export function camouflage223i(): Draft {
  return {
    name: 'WitEden Camouflage 2×2×3 I', kind: 'Camouflage cuboid', meta: 'Hidden 4×4×4',
    about: 'Looks like a 2×2×3 with a thin middle layer. Inside is a 4×4×4 turning about a point on the edge of that layer. A quarter turn of a side brings its hidden cuts out and leaves pieces across others. Designed by Guan Yang, made by WitEden in 2013.',
    colors: WITEDEN, look: LOOK, pieces: gridPieces({ at: [[-2, 0, 2], [-3, -1, 0, 2], [-2, 0, 2]] }), grips: four(),
    example: 'D Rw2 Dw', views: CUBE_VIEWS, middle: [0, -0.5, 0],
  };
}

/** From the middle of a side of the ring to the next line between two of its pieces: atan 1/2. */
const STEP = (Math.atan(0.5) * 180) / Math.PI;
const RING_STOPS = [0, 1, 2, 3].flatMap((k) => [90 * k, 90 * k + STEP, 90 * k + 90 - STEP]);

/** The thin layer is a ring of twelve: four corners and eight side pieces that run to the middle like slices of a cake. */
function ringPieces(): Piece[] {
  const slab = box([-2, -1, -2], [2, 0, 2], [1, 4, CUT, CUT, 2, 5]);
  const lines = [0, STEP, 90 - STEP].flatMap((d) => [d, d + 90, d + 180, d + 270]).sort((x, y) => x - y);
  return lines.map((from, i) => {
    const to = i + 1 < lines.length ? lines[i + 1] : lines[0] + 360;
    const at = (d: number): Vec3 => [Math.cos((d * Math.PI) / 180), 0, Math.sin((d * Math.PI) / 180)];
    const [lo, hi, mid] = [at(from), at(to), at((from + to) / 2)];
    // Between two lines through the middle, without the needle point there.
    const cell = [[lo[2], 0, -lo[0]] as Vec3, [-hi[2], 0, hi[0]] as Vec3].reduce<Poly>((q, n) => clip(q, n, 0)!, slab);
    const own = clip(cell, minus(mid), -0.45)!;
    const tiles = own.filter((f) => f.tag >= 0).map((f): Tile => {
      const u: Vec3 = [f.n[2], 0, -f.n[0]];
      const xs = f.pts.map((q) => dot(q, u));
      return { plane: { o: scale(f.n, f.d), u, v: [0, 1, 0] }, outline: [[Math.min(...xs), -1], [Math.max(...xs), -1], [Math.max(...xs), 0], [Math.min(...xs), 0]], color: f.tag };
    });
    return { kind: tiles.length > 1 ? 'edge' : 'centre', cells: [own], tiles };
  });
}

/** The ring only stops where lines between its pieces meet the cuts; anywhere else no side could turn. */
function ringRule(state: State, grip: number, steps: number): string | null {
  const g = state.model.spec.grips[grip];
  if (!g.angles) return null;
  const a = g.axis.findIndex((x) => x !== 0);
  const turn = state.model.motions.get(state.turnMotion({ grip, steps }));
  for (const i of state.members(grip) ?? []) {
    const pts = state.model.hulls[i].map((p) => move(turn, move(state.motion(i), p)));
    for (const k of [(a + 1) % 3, (a + 2) % 3]) if (Math.min(...pts.map((p) => p[k])) < -1e-3 && Math.max(...pts.map((p) => p[k])) > 1e-3) return `${g.name} would stop with a piece across a cut`;
  }
  return null;
}

/**
 * As the first one, but the thin layer is a ring of twelve small pieces that also stops a third of the way. The museum shows it: with
 * the ring at 26.6° the line between its third and fourth tile lies on the middle cut and a side turns (m03847-04), and in the scrambled
 * one the small pieces are mixed (m03847-05), which quarter turns alone could never do.
 */
export function camouflage223ii(): Draft {
  const big = gridPieces({ at: [[-2, 0, 2], [-3, -1, 0, 2], [-2, 0, 2]], without: ([, j]) => j === 1 })
    // Nothing is stuck to the sides that face the ring.
    .map((p) => ({ ...p, kind: 'corner', tiles: p.tiles.filter((t) => Math.hypot(...t.plane.o) > 1.9) }));
  return {
    name: 'WitEden Camouflage 2×2×3 II', kind: 'Camouflage cuboid', meta: 'Hidden 4×4×4',
    about: 'The Camouflage 2×2×3 with its thin middle layer cut into a ring of twelve. The ring also stops at 27°, where other lines between its pieces meet the cuts. Turn a side there and the small pieces change partners. Designed by Guan Yang, made by WitEden in 2013.',
    colors: WITEDEN, look: LOOK, pieces: [...big, ...ringPieces()],
    grips: four().map((g) => (g.name[0] === '2' ? { ...g, angles: RING_STOPS, click: 3 } : g)), rule: ringRule,
    example: "2D Rw2 Fw2 Rw2 2D'", views: CUBE_VIEWS, middle: [0, -0.5, 0],
  };
}

export function camouflage334(): Draft {
  return {
    name: 'WitEden Camouflage 3×3×4', kind: 'Camouflage cuboid', meta: 'Hidden 4×4×4',
    about: 'A 4×4×4 that shows only three layers from the front and from the side. Its axes run along one face of the thin upright layers, not through their middle, so side turns leave steps. Designed by Guan Yang, made by WitEden in 2013.',
    colors: WITEDEN, look: LOOK, pieces: gridPieces({ at: [[-3, -1, 0, 2], [-3, -1, 0, 1, 3], [-2, 0, 1, 3]] }), grips: four(),
    example: 'Uw2 Dw R', views: CUBE_VIEWS, middle: [-0.5, 0, 0.5],
  };
}

/** Thick layers of the Stealth Cubes in layers of the 5×5×5: 2.2 to 2.3 in the photos (tools/camouflage/measure.py), and 68 × 80 × 92 mm. */
export const STEALTH = 2.25;
const STEALTH_LOOK = { ...STICKERS, radius: 0.07, border: 0.085, corner: 0.1 };
/** Smaller stickers on the 4×4×4. */
const STEALTH_444_LOOK = { ...STEALTH_LOOK, border: 0.125 };

export function stealth444(): Draft {
  const near = [-1.5 - STEALTH, -1.5, -0.5, 0.5, 0.5 + STEALTH];
  return {
    name: 'Xu Stealth Cube 4×4×4', kind: 'Stealth cube', meta: 'Hidden 5×5×5',
    about: 'It looks like a 4×4×4, but turns like nothing of the kind: inside is a 5×5×5, and on every axis one of its four cuts is glued. The axes pass through the middle of a thin layer. Handmade by Xu with printed extensions, after Justin Eplett\'s Stealth Cube.',
    colors: ['#6cc3ea', '#d8393c', '#f4f4f1', '#55b51f', '#fb7a22', '#f6e524'], look: STEALTH_444_LOOK,
    pieces: gridPieces({ at: [near, [-0.5 - STEALTH, -0.5, 0.5, 1.5, 1.5 + STEALTH], near] }), grips: five(),
    example: 'E2 Uw Dw2 R', views: CUBE_VIEWS, middle: [-0.5, 0.5, -0.5],
  };
}

export function stealth345(): Draft {
  const b = STEALTH;
  return {
    name: 'Xu Stealth Cube 3×4×5', kind: 'Stealth cube', meta: 'Hidden 5×5×5',
    about: 'A 5×5×5 dressed up as a 3×4×5. All its cuts show along the longest edge, three along the next and two along the shortest; quarter turns bring out the rest. Mohammad Badir\'s design of 2017, handmade by Xu with printed extensions.',
    colors: ['#3dbd8e', '#f4f4f1', '#c51f3c', '#5a9ede', '#f5d90f', '#ff5a3c'], look: STEALTH_LOOK,
    pieces: gridPieces({ at: [[-1.5 - b, -1.5, -0.5, 0.5, 1.5, 1.5 + b], [-0.5 - b, -0.5, 0.5, 0.5 + b], [-1.5 - b, -1.5, -0.5, 0.5, 0.5 + b]] }), grips: five(),
    example: 'E Uw Dw F', views: CUBE_VIEWS, middle: [0, 0, -0.5],
  };
}

const MIRROR_LOOK = { ...STICKERS, plastic: BLACK, radius: 0.04, border: 0.09, corner: 0.02, silver: true } as const;
const LEE_LOOK = { ...MIRROR_LOOK, border: 0.11 };

/** Outer layers as measured in the photos (tools/camouflage/joint.py), in layers of the core. */
export const XU_234 = { R: 2.68, L: 2.3, F: 1.6, B: 2.38, U: 1.21, D: 1.77 };
export function mirror234(): Draft {
  const e = XU_234;
  return {
    name: 'Xu Mirror Camouflage 2×3×4', kind: 'Mirror cuboid', meta: 'Hidden 4×4×4',
    about: 'A cube in silver whose cuts all lie off centre: two layers one way, three the next, four the last. Inside is the 4×4×4 of the Camouflage 2×3×4, so the thick layers hide more cuts. Shape is the only guide. Handmade by Xu.',
    colors: [SILVER], look: MIRROR_LOOK,
    pieces: gridPieces({ at: [[-e.L, 0, e.R], [-1 - e.D, -1, 0, 1, 1 + e.U], [-e.B, 0, 1, 1 + e.F]], color: () => 0 }), grips: four(),
    example: 'Fw Bw R', views: CUBE_VIEWS, middle: [(e.R - e.L) / 2, (e.U - e.D) / 2, (1 + e.F - e.B) / 2],
  };
}

export const LEE_444 = { R: 1.64, L: 1.39, F: 1.1, B: 1.93, U: 1.25, D: 1.78 };
/** The layer in front of the 4×4×4 is held by the one behind it, so it only turns, or stays behind, when all of it is there. */
const CAP = 2;
const OUTSIDE = 'c';
const UNDER = 'i';
export function leeMirror444(): Draft {
  const e = LEE_444;
  const caps = ORDER.map((f) => layer(f, CAP, `${f}${OUTSIDE}`, `cap on the ${FACE_NAME[f]}`, 'Caps', 3));
  const under = ORDER.map((f) => layer(f, 1, `${f}${UNDER}`, `${FACE_NAME[f]} layer without its cap`, 'Outer layers without cap', 2.5, CAP));
  return {
    name: 'Lee Camouflage Mirror 4×4×4', kind: 'Mirror cube', meta: 'Hidden 4×4×5',
    about: 'A silver mirror 4×4×4 on the core of a centre-shifted 4×4×5: four layers turn about their middle, and a fifth one sits on the front as a cap. The thick layer at the back is two in one. Handmade by Lee.',
    colors: [SILVER], look: LEE_LOOK,
    pieces: gridPieces({ at: [[-1 - e.L, -1, 0, 1, 1 + e.R], [-1 - e.D, -1, 0, 1, 1 + e.U], [-e.B, 0, 1, CAP, CAP + e.F]], color: () => 0 }),
    grips: [...four(), ...caps, ...under],
    rule: capRule,
    example: "Fc D Fw D'", views: CUBE_VIEWS, middle: [(e.R - e.L) / 2, (e.U - e.D) / 2, (CAP + e.F - e.B) / 2],
  };
}

/** Points just above the 16 cells of a side of the core; a cap covers them all. */
function capRule(state: State, grip: number): string | null {
  const g = state.model.spec.grips[grip];
  if (!g.name.endsWith(OUTSIDE) && !g.name.endsWith(UNDER)) return null;
  const a = g.axis.findIndex((x) => x !== 0);
  const covered = new Set<number>();
  state.model.hulls.forEach((hull, i) => {
    const m = state.motion(i);
    const pts = hull.map((p) => move(m, p));
    const span = [0, 1, 2].map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]);
    const top = g.axis[a] > 0 ? span[a][1] : -span[a][0];
    if (top < CAP + 0.1) return;
    const [u, v] = [span[(a + 1) % 3], span[(a + 2) % 3]];
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
      const [x, y] = [j - 1.5, k - 1.5];
      if (u[0] < x && x < u[1] && v[0] < y && y < v[1]) covered.add(4 * j + k);
    }
  });
  return covered.size === 16 ? null : `The cap at ${g.name[0]} is not whole`;
}

const planned = (id: string, make: () => Draft) => (): Draft => ({ ...make(), scramble: HIDDEN_PLANS[id] });
export const HIDDEN_MAKE = {
  'witeden-camouflage-2x2x3-1': planned('witeden-camouflage-2x2x3-1', camouflage223i),
  'witeden-camouflage-2x2x3-2': planned('witeden-camouflage-2x2x3-2', camouflage223ii),
  'witeden-camouflage-3x3x4': planned('witeden-camouflage-3x3x4', camouflage334),
  'xu-mirror-camouflage-2x3x4': planned('xu-mirror-camouflage-2x3x4', mirror234),
  'xu-stealth-4x4x4': planned('xu-stealth-4x4x4', stealth444),
  'xu-stealth-3x4x5': planned('xu-stealth-3x4x5', stealth345),
  'lee-camouflage-mirror-4x4x4': planned('lee-camouflage-mirror-4x4x4', leeMirror444),
} as const;
