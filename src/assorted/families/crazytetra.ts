/**
 * Crazy tetrahedra: four faces turn by 120°, and every face has a circle cut into its layer. What a circle does when its face
 * turns is what tells these puzzles apart: it is held by the core and stays, it goes along, or it is not cut at all, and the pieces
 * on both sides of it are one. A face whose circle stays is locked while such a whole piece lies across its circle.
 */

import { type Mat3, type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { FACE_NAMES, FACE_NORMALS, TETRA_GROUP, V } from '../../tetra/directions';
import { BLUE, type Draft, type Family, GREEN, ORANGE, PLAIN, STICKERS, WHITE, YELLOW, grip, keptBy } from '../kit';
import type { Cut, Face, Grip, Look, Mark } from '../spec';
import { type P2, type Surf, ball, cylinder } from '../surface';

/** From the centre to the middle of a face: the bodies are as large as the other puzzles of this engine. All sizes below are shares of it. */
export const UNIT = 0.9;

/** Proportions, fitted to photos by tools/crazytetra/fit.py; the table in docs/crazy-tetrahedra.md says how well. */
interface Sizes {
  /** Radius of the ball each face is part of. */
  ball: number;
  /** Height of the cut under a layer over the centre: at a distance r from the axis it is cut + slope r + bend r^2. */
  cut: number;
  slope: number;
  bend: number;
  circles: number[];
  /** The corners of the body are worn off to a ball of this radius round the centre. */
  tips?: number;
  /** The edges of the body are bevelled off this deep, in bare plastic. */
  bevel?: number;
}
export const CRAZY_TETRA = {
  mf8: { ball: 6.29, cut: 0.326, slope: -0.361, bend: 0.0616, circles: [1.023] } as Sizes,
  aj: { ball: 2.77, cut: 0.451, slope: -0.4835, bend: 0, circles: [0.731, 0.935] } as Sizes,
  /** Here a circle goes through the three corners of the triangle in the middle, so no crumbs are left between them. */
  calvin: { ball: 13.7, cut: 0.127, slope: 0, bend: 0, circles: [], tips: 2.33, bevel: 0.06 } as Sizes,
};

/** Distance from the axis to a corner of the triangle that the three cuts leave in the middle of a face, for flat cuts. */
function tipOf({ ball: r, cut }: Sizes): number {
  let t = 1;
  for (let i = 0; i < 40; i++) t = (cut + (1 - r + Math.sqrt(r * r - t * t)) / 3) / (Math.SQRT2 / 3);
  return t;
}

/** What the circles of a face do: how many, from the smallest, stay with the core while it turns; or that it has none. */
type Circles = number | 'none';
const AXES = FACE_NORMALS;
const LABELS: Record<string, string> = { F: 'front', R: 'right', L: 'left', D: 'bottom' };
/** The faces in the order of their buttons. */
const ORDER = ['F', 'R', 'L', 'D'].map((n) => (FACE_NAMES as readonly string[]).indexOf(n));

const layerOf = (a: Vec3, { cut, slope, bend }: Sizes): Surf => {
  const flat = !slope && !bend;
  const line = Array.from({ length: flat ? 2 : 33 }, (_, i): P2 => {
    const r = flat ? 3 * i : (3.2 * i) / 32;
    return [r * UNIT, (cut + slope * r + bend * r * r) * UNIT];
  });
  return { kind: 'lathe', a, line, by: 0 };
};

/** Four balls for faces and, where the real puzzle has its corners and edges worn off, bare balls there. */
function bodyOf({ ball: r, tips, bevel }: Sizes): Face[] {
  const bare = (c: Vec3, by: number): Face => ({ s: ball(scale(c, UNIT), by * UNIT), color: 0, bare: true });
  const body = AXES.map((a, i): Face => ({ s: ball(scale(a, (1 - r) * UNIT), r * UNIT), color: i }));
  if (tips) body.push(bare([0, 0, 0], tips));
  if (bevel) {
    // Two faces meet in a circle round the middle between their balls.
    AXES.forEach((a, i) => AXES.slice(i + 1).forEach((b) => body.push(bare(scale(add(a, b), (1 - r) / 2), Math.sqrt(r * r - (2 * (r - 1) ** 2) / 3) - bevel))));
  }
  return body;
}

function crazy(sizes: Sizes, faces: Record<'F' | 'R' | 'L' | 'D', Circles>, names: (held: Circles) => string, d: Pick<Draft, 'name' | 'meta' | 'about' | 'example' | 'colors' | 'look'> & Partial<Draft>): Draft {
  const radii = sizes.circles.length ? sizes.circles : [tipOf(sizes)];
  const held = (i: number): Circles => faces[FACE_NAMES[i]];
  const layer = AXES.map((a) => layerOf(a, sizes));
  const ring = (i: number, k: number): Surf => cylinder([0, 0, 0], AXES[i], radii[k] * UNIT);
  const cuts: Cut[] = [...layer.map((s): Cut => ({ s })), ...AXES.flatMap((_, i) => (held(i) === 'none' ? [] : radii.map((_r, k): Cut => ({ s: ring(i, k), within: [[i, 1]] }))))];
  const grips: Grip[] = ORDER.map((i) => {
    const stay = held(i);
    return grip(FACE_NAMES[i], `${LABELS[FACE_NAMES[i]]} face`, names(stay), AXES[i], [[layer[i], 1], ...(typeof stay === 'number' && stay > 0 ? [[ring(i, stay - 1), 1] as const] : [])], 120, 1);
  });
  // A piece that is whole across a circle locks the faces whose circle stays.
  const locks = Object.values(faces).includes('none') && Object.values(faces).some((f) => f !== 'none' && f > 0);
  return {
    kind: 'Crazy tetrahedron',
    body: bodyOf(sizes),
    cuts, grips, group: keptBy(TETRA_GROUP as Mat3[], cuts, 1.1),
    // The same three as on the other tetrahedra: the corner of F, R and D, the front face, the edge of F and R.
    views: { corner: { dir: V[2], up: V[0] }, face: { dir: AXES[3], up: V[0] }, edge: { dir: add(AXES[3], AXES[1]), up: V[0] } },
    scramble: 40, crumb: 6e-4, bandaged: locks || undefined, ...d,
  };
}

// --- mf8's eight planets ---

/** White in front, then yellow, blue and orange the way round the photos show them; indices follow D, R, L, F. */
const PLANET_COLORS = [ORANGE, YELLOW, BLUE, WHITE];
/** mf8's numbers for white, yellow, blue, orange: 0 the circle stays, 1 it turns along, 2 there is none. */
export const PLANETS = {
  mercury: { code: '0001', name: 'Mercury' },
  venus: { code: '2210', name: 'Venus' },
  earth: { code: '0222', name: 'Earth' },
  mars: { code: '0011', name: 'Mars' },
  jupiter: { code: '0111', name: 'Jupiter' },
  saturn: { code: '2110', name: 'Saturn' },
  uranus: { code: '0002', name: 'Uranus' },
  neptune: { code: '0022', name: 'Neptune' },
} as const;
const KINDS = { stays: 'Circle stays', along: 'Circle turns along', none: 'No circle' };
const count = (n: number, one: string, many: string) => `${['No', 'One', 'Two', 'Three', 'Four'][n]} ${n === 1 ? one : many}`;

/** On these the other planets' example runs into a locked face. */
const EXAMPLES: Partial<Record<keyof typeof PLANETS, string>> = { venus: "F R F' R'", saturn: "F R F' R'", uranus: "F D' F' D", neptune: "L D L' D'" };

function planet(which: keyof typeof PLANETS): Draft {
  const { code, name } = PLANETS[which];
  const [F, R, L, D] = [...code].map((c): Circles => (c === '0' ? 1 : c === '1' ? 0 : 'none'));
  const n = (c: string) => [...code].filter((x) => x === c).length;
  const parts = [
    ...(n('0') ? [`${count(n('0'), 'face leaves its', 'faces leave their')} circle behind when ${n('0') === 1 ? 'it turns' : 'they turn'}`] : []),
    ...(n('1') ? [`${count(n('1'), 'takes it', 'take them').toLowerCase()} along`] : []),
    ...(n('2') ? [`${count(n('2'), 'has none', 'have none').toLowerCase()}`] : []),
  ];
  const locks = n('0') && n('2');
  return crazy(CRAZY_TETRA.mf8, { F, R, L, D }, (h) => (h === 'none' ? KINDS.none : h ? KINDS.stays : KINDS.along), {
    name: `Crazy Tetrahedron Plus - ${name}`, meta: 'mf8', colors: PLANET_COLORS, look: LOOK_MF8, example: EXAMPLES[which] ?? "R L' R D",
    about: `One of mf8's eight planets, told apart by what the circles do. ${parts.join(', ')}.${locks ? ' Where there is no circle the pieces are whole, and one lying across a circle that stays locks that face.' : ''}`,
  });
}
const LOOK_MF8: Look = { ...PLAIN, round: 0.024, ridge: 0.035, inner: 0.016 };

// --- Calvin's and AJ's ---

/** A padlock on the middle of a face, upright towards corner U or whichever is up: a square body, a shackle and a keyhole. */
function padlock(i: number, up: Vec3): Mark[] {
  const n = AXES[i];
  const y = normalize(sub(up, scale(n, dot(up, n))));
  const x = cross(y, n);
  const s = 0.2 * UNIT;
  const at = (a: number, b: number): Vec3 => [0, 1, 2].map((k) => n[k] * UNIT + s * (a * x[k] + b * y[k])) as unknown as Vec3;
  const bar = (a: number, b: number, dir: Vec3, half: number, r: number, color = -1, level = 0): Mark => ({ at: at(a, b), dir, half: half * s, r: r * s, color, level });
  const arc = Array.from({ length: 7 }, (_, k) => {
    const t = (Math.PI * (k + 0.5)) / 7;
    const dir = [0, 1, 2].map((q) => -Math.sin(t) * x[q] + Math.cos(t) * y[q]) as unknown as Vec3;
    return bar(0.42 * Math.cos(t), 0.5 + 0.42 * Math.sin(t), dir, 0.1, 0.09);
  });
  return [
    ...[-0.72, -0.53, -0.34, -0.15, 0.02].map((b) => bar(0, b, x, 0.62, 0.12)),
    // The sides, straight.
    ...[-1, 1].map((q) => bar(0.62 * q, -0.35, y, 0.37, 0.12)),
    ...[-1, 1].map((q) => bar(0.42 * q, 0.28, y, 0.24, 0.09)), ...arc,
    bar(0, -0.22, x, 0, 0.13, i, 1), bar(0, -0.42, y, 0.13, 0.06, i, 1),
  ];
}

export const CRAZY_TETRAS: Family = {
  ...(Object.fromEntries((Object.keys(PLANETS) as (keyof typeof PLANETS)[]).map((p) => [`mf8-crazy-tetrahedron-plus-${p}`, () => planet(p)])) as Family),
  'calvins-full-function-crazy-tetrahedron': () =>
    crazy(CRAZY_TETRA.calvin, { F: 1, R: 1, L: 1, D: 1 }, () => 'Faces', {
      name: 'Full-Function Crazy Tetrahedron', meta: 'Calvin’s Puzzle', example: "R L' R D",
      about: 'All four circles are locked to the core, hence the padlocks: a face turns round its circle, and what lies in the circle only moves when another face takes it along.',
      colors: [GREEN, '#c1272d', '#168fe6', '#f7e017'], look: { ...STICKERS, border: 0.062, corner: 0.035, round: 0.025, ridge: 0.09 },
      marks: AXES.flatMap((_, i) => padlock(i, i === 0 ? V[3] : V[0])),
    }),
  'aj-double-crazy-pyramid': () =>
    crazy(CRAZY_TETRA.aj, { F: 0, R: 0, L: 1, D: 2 }, (h) => (h === 2 ? 'Both circles stay' : h === 1 ? 'Inner circle stays' : 'Circles turn along'), {
      name: 'Double Crazy Pyramid', meta: 'AJ', example: "R L' R D",
      about: 'Two circles on every face. The yellow and the green face take both along, the red one leaves the inner circle behind, and the blue one leaves both.',
      colors: ['#1560b8', '#17a51c', '#f3301f', '#dcf20c'], look: { ...STICKERS, plastic: '#d8366f', border: 0.032, corner: 0.02, round: 0.018, ridge: 0.05 },
    }),
};
