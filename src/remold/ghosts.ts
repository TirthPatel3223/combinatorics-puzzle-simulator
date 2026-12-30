/**
 * Ghosts and mirrors: a known mechanism that was tilted in another body, some with layers turned first (ghost), or moved off its middle
 * (mirror), and only then cut to shape. Measured on photos with tools/ghosts; docs/ghosts-and-mirrors.md tells how, and what is a guess.
 */

import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { BOX_VIEWS, CUBE, D, MINX, MINX_VIEWS, O, X, Y, Z, hidden, look, minx, neg, pre, rotvec, skewb, solid } from './frames';
import type { GhostId } from './ghostIds';
import type { Grip, Side, Spec } from './spec';
import { type Profile, type Surf, lathe, plane } from './surface';

type Rest = Omit<Spec, 'id'>;
type Odd = readonly (readonly [name: string, degrees: number])[];

/**
 * Every measurement, in units of the body's inradius (half the side of a cube). `turn` is the rotation vector of the mechanism in the body,
 * `center` its middle seen from the body's, `curve` a cut's height on its axis over the distance from it. `odd` are the layers that were
 * turned before the body was shaped, in that order, by how many degrees anticlockwise. `border` runs from a groove to the sticker.
 * No photo shows a cut nearer to its axis than about 0.7: there the curves only keep the layers from crossing where they should not.
 */
export const GHOSTS_FIT = {
  megaminx: { center: [-0.0494, 0.1396, -0.0687], curve: [[0.3, 0.36], [0.6, 0.39], [0.72, 0.474], [0.85, 0.617], [1.1, 0.9588]] as Profile, border: 0.018 },
  kilohexaminx: { turn: [0.4244, -0.1526, 0.3654], center: [0.1533, -0.0298, 0.0248], curve: [[0, 0.01], [0.7, 0.43], [1, 0.626], [1.3, 0.8207]] as Profile, border: 0.023, core: 0.55 },
  hexaminx: { turn: [-0.1846, -0.4327, 0.2514], curve: [[0.3, 0.36], [0.6, 0.39], [0.74, 0.475], [0.85, 0.5789], [1.1, 0.899]] as Profile, odd: [['D', -13], ['L', 45]] as Odd, border: 0.036 },
  copterMirror: { center: [0.1056, -0.043, 0.1487], curve: [[0.35, 0.4183], [0.65, 0.5814], [0.95, 0.7567], [1.25, 0.9167]] as Profile, border: 0.028, core: 0.45 },
  copterGhost: { turn: [0, 0, 0], curve: [[0.35, 0.3483], [0.65, 0.574], [0.95, 0.7544], [1.25, 0.9229]] as Profile, odd: [['DL', 29], ['UR', -29]] as Odd, border: 0.024, core: 0.45 },
  rhomdo: { turn: [0.26129, -0.78031, -0.10823], odd: [['DBL', -60]] as Odd, border: 0.018 },
  fto: { turn: [-0.0389, 0.388, -0.1996], cut: 0.1693, odd: [['UFR', 27], ['DBL', -60]] as Odd, border: 0.013 },
};

const BLACK = '#15161a';
const WHITE = '#f1f2f3';
const DARK = '#0c0d0f';
const vec = (v: readonly number[]): Vec3 => [v[0], v[1], v[2]];
const turnOf = (r: readonly number[]): Mat3 | null => (r.some((x) => x) ? rotvec(r) : null);
const said = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** The odd turns of a solved shape: what made them, the grips that undo them, and how that is written, the last one made first. */
function oddTurns(cuts: readonly Surf[], grips: readonly Grip[], list: Odd) {
  const all = list.map(([name, degrees]) => {
    const g = grips.find((q) => q.name === name)!;
    return { turn: pre(g.axis, degrees, g.region.map(([s, side]) => [cuts.indexOf(s), side] as const)), ...hidden(g, name.toLowerCase(), degrees) };
  });
  return { pre: all.map((t) => t.turn), grips: [...grips, ...all.map((t) => t.grip)], lead: all.map((t) => t.lead).reverse() };
}
const tilted = <T extends { cuts: Surf[]; grips: Grip[] }>(base: T, list: Odd) => ({ ...base, ...oddTurns(base.cuts, base.grips, list) });

// ------------------------------------------------------------------------------------------------ Megaminx and Kilominx

const minxNormals = MINX.map((f) => f.n);
const minxRest = { kind: 'Megaminx', lead: [] as string[], scramble: 70, example: "R U R' U'", views: MINX_VIEWS };
/** Twelve layers in a cube, named like those of a Megaminx whose U lies most nearly on top. */
const INSIDE = 'The names are those of the dodecahedron inside: <code>U</code> is the layer nearest the top, <code>D</code> across from it.';
const CUBE_VIEWS: Spec['views'] = { ...BOX_VIEWS, corner: { dir: look(38, 28), up: Y } };
/** A Kilominx has only the pieces three layers share; the star between five of them is open. */
const threeLayers = (sides: readonly Side[]) => sides.filter((s) => s > 0).length < 3;

const megaminxMirror = (): Rest => {
  const { center, curve, border } = GHOSTS_FIT.megaminx;
  const c = vec(center);
  return {
    ...minxRest, ...minx((n) => lathe(n, curve)),
    name: 'Manish Megaminx Mirror',
    kind: 'Megaminx',
    meta: 'Manish Rathod · Manqube · one colour',
    about: 'A Curvy Megaminx whose middle lies off the middle of the dodecahedron, so that no two pieces have the same size. Its cuts are bowls, not planes. All stickers are white: it is solved by shape, and turns exactly like a Megaminx.',
    body: solid(minxNormals, null, c),
    middle: neg(c),
    colors: [WHITE],
    look: { plastic: BLACK, border, corner: 0.022, round: 0.018 },
    fine: true,
  };
};

const kilohexaminxMirror = (): Rest => {
  const { turn, center, curve, border, core } = GHOSTS_FIT.kilohexaminx;
  const c = vec(center);
  return {
    ...minxRest, ...minx((n) => lathe(n, curve), turnOf(turn)),
    name: 'Manish Kilohexaminx Mirror',
    kind: 'Kilominx',
    meta: 'Manish Rathod · Manqube · one colour',
    about: 'A Kilominx, the 2×2×2 among the dodecahedra, tilted in a cube, with its middle off the middle of the cube. Its twenty pieces all differ and wear the same yellow: it is solved by shape. Where five pieces meet a star is open, and one looks in at the black core.',
    body: solid(CUBE, null, c),
    middle: neg(c),
    colors: ['#f7d23e'],
    hollow: threeLayers,
    core: { r: core, color: DARK },
    look: { plastic: BLACK, border, corner: 0.03, round: 0.025 },
    views: CUBE_VIEWS,
    scramble: 40,
    legend: INSIDE,
  };
};

const hexaminxGhost = (): Rest => {
  const { turn, curve, odd, border } = GHOSTS_FIT.hexaminx;
  const base = tilted(minx((n) => lathe(n, curve), turnOf(turn)), odd);
  return {
    ...minxRest, ...base,
    name: 'Manish Hexaminx Ghost',
    kind: 'Megaminx',
    meta: 'Manish Rathod · Manqube · one colour',
    about: `A Curvy Megaminx that was tilted${odd.length ? `, given odd turns on ${odd.length} layers,` : ''} and then cut down to a cube, so that no layer lies along a side.${odd.length ? ` In the solved cube some layers are blocked until ${said(base.lead)} have lined the cuts up.` : ' Every layer can turn at any time.'} All stickers are of glittering gold: it is solved by shape.`,
    body: solid(CUBE),
    colors: ['#c8a83f'],
    look: { plastic: BLACK, border, corner: 0.025, round: 0.02, metal: true },
    views: CUBE_VIEWS,
    example: [...base.lead, 'R', 'U'].join(' '),
    legend: INSIDE,
    fine: true,
  };
};

// ------------------------------------------------------------------------------------------------ Curvy Copters

const FACE_OF: Readonly<Record<string, Vec3>> = { U: Y, D: neg(Y), F: Z, B: neg(Z), R: X, L: neg(X) };
const WORD: Readonly<Record<string, string>> = { U: 'top', D: 'bottom', F: 'front', B: 'back', R: 'right', L: 'left' };
const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'] as const;
const edgeAxis = (e: string): Vec3 => normalize([...e].reduce((v, f): Vec3 => [v[0] + FACE_OF[f][0], v[1] + FACE_OF[f][1], v[2] + FACE_OF[f][2]], O));

/** The 24 rotations of a cube, or these turned by r. */
const cubeGroup = (r: Mat3 | null): Mat3[] => {
  const all = [axisAngleMat3(Y, 0)];
  for (let i = 0; i < all.length; i++) {
    for (const g of [axisAngleMat3(Y, 90 * D), axisAngleMat3(X, 90 * D)]) {
      const m = mat3Mul(g, all[i]);
      if (!all.some((q) => q.every((x, k) => Math.abs(x - m[k]) < 1e-6))) all.push(m);
    }
  }
  return r ? all.map((m) => mat3Mul(mat3Mul(r, m), mat3Transpose(r))) : all;
};

/** Twelve edge layers inside turned cuts, turned by r in the body. */
function copter(curve: Profile, r: Mat3 | null) {
  const axes = EDGES.map((e) => (r ? mat3Vec(r, edgeAxis(e)) : edgeAxis(e)));
  const cuts = axes.map((a) => lathe(a, curve));
  const grips = EDGES.map((name, i): Grip => ({ name, label: `the ${[...name].map((c) => WORD[c]).join(' ')} edge`, group: 'Edges', axis: axes[i], region: [[cuts[i], 1]], degrees: 180 }));
  /** Pieces lie in one layer, or in two or three that meet at a corner; where two from opposite sides of a face reach over each other nothing is left. */
  const opposite = axes.map((a) => axes.flatMap((b, j) => (Math.abs(dot(a, b)) < 1e-6 ? [j] : [])));
  const hollow = (sides: readonly Side[]) => !sides.includes(1) || sides.some((s, i) => s > 0 && opposite[i].some((j) => sides[j] > 0));
  return { cuts, grips, hollow };
}

/**
 * The user's combination for the Curvy Copter and its mirror image: two edges to their first stop free a third for a half turn. The cube is
 * whole again afterwards, but two petals have changed to another group of six, which half turns alone never do (tools/ghosts/try.gen.ts).
 */
export const COPTER_ALGORITHMS: readonly string[] = ['UL- FR- UF FR+ UL+', 'UR+ FL+ UF FL- UR-'];

const copterRest = (r: Mat3 | null, base: ReturnType<typeof copter>, rest: Pick<Rest, 'name' | 'meta' | 'about' | 'body' | 'colors' | 'look' | 'core'> & Partial<Rest>): Rest => {
  const shared = {
    kind: 'Curvy Copter', lead: [] as string[], scramble: 30, example: 'UF UR UF UR', jumbles: true, views: CUBE_VIEWS, fine: true,
    recipe: { group: cubeGroup(r), algorithms: { list: COPTER_ALGORITHMS, rounds: 16 }, stages: [{ groups: ['Edges'], turns: 14 }], walk: 18 },
  };
  const spec: Rest = { ...shared, ...base, ...rest };
  return { ...spec, twin: () => ({ ...spec, id: 'curvy-copter', ...base, body: solid(CUBE.map((n) => (r ? mat3Vec(r, n) : n))), middle: undefined, pre: undefined, lead: [], twin: undefined }) };
};

const copterMirror = (): Rest => {
  const { center, curve, border, core } = GHOSTS_FIT.copterMirror;
  const c = vec(center);
  return copterRest(null, copter(curve, null), {
    name: 'Manish Curvy Copter Mirror',
    meta: 'Manish Rathod · Manqube · one colour',
    about: 'A Curvy Copter whose middle lies off the middle of the cube, so that all its corners, petals and edges differ in size. Every edge turns by 180 degrees; on the way there are stops where only some cuts line up, and from there it jumbles. All stickers are black: it is solved by shape.',
    body: solid(CUBE, null, c),
    middle: neg(c),
    colors: ['#1a1b1f'],
    core: { r: core, color: '#4a2a92' },
    look: { plastic: '#7a4fd6', border, corner: 0.022, round: 0.016 },
  });
};

const copterGhost = (): Rest => {
  const { turn, curve, odd, border, core } = GHOSTS_FIT.copterGhost;
  const r = turnOf(turn);
  const base = copter(curve, r);
  const solved = oddTurns(base.cuts, base.grips, odd);
  return copterRest(r, base, {
    ...solved,
    name: 'Manish Curvy Copter Ghost',
    meta: 'Manish Rathod · Manqube · one colour',
    about: `A Curvy Copter on which ${odd.length === 2 ? 'two edges' : `${odd.length} edges`} were given odd turns before it was cut down to a cube. In the solved cube many edges are blocked until ${said(solved.lead)} have lined the cuts up. Every edge turns by 180 degrees and to the stops between, where it jumbles. All stickers are white: it is solved by shape.`,
    body: solid(CUBE),
    colors: [WHITE],
    core: { r: core, color: DARK },
    look: { plastic: BLACK, border, corner: 0.022, round: 0.016 },
    example: [...solved.lead, 'UF', 'UR'].join(' '),
  });
};

// ------------------------------------------------------------------------------------------------ four axes

const skewbRest = { kind: 'Skewb', lead: [] as string[], scramble: 14, legend: 'A corner’s name turns the half of the puzzle round it. The names are those of the Skewb inside, <code>UFR</code> the corner nearest the top, the front and the right.' };

/**
 * The trapezo-rhombic dodecahedron: like the solid of twelve rhombs, but with one half turned by 60 degrees. Six sides stand round the
 * upright axis, three slanting ones lie above and the same three below; all are 1 from the middle.
 */
const TRAPEZO: readonly Vec3[] = [
  ...[0, 60, 120, 180, 240, 300].map((a): Vec3 => [Math.cos(a * D), 0, -Math.sin(a * D)]),
  ...[1, -1].flatMap((s) => [30, 150, 270].map((a): Vec3 => [Math.cos(a * D) / Math.sqrt(3), s * Math.sqrt(2 / 3), -Math.sin(a * D) / Math.sqrt(3)])),
];

const rhomdo = (): Rest => {
  const { turn, odd, border } = GHOSTS_FIT.rhomdo;
  const base = tilted(skewb(turnOf(turn)), odd);
  const blocked = odd.length ? ` In the solved shape most halves are blocked until ${said(base.lead)} ${odd.length > 1 ? 'have' : 'has'} lined the cuts up; then it turns like any Skewb.` : '';
  return {
    ...skewbRest, ...base,
    name: 'Manish Rhomdo Ghost Skewb',
    meta: 'Manish Rathod · Manqube · one colour',
    about: `A Skewb in a trapezo-rhombic dodecahedron: six rhombs and six trapezoids, the solid of twelve rhombs with one half turned by 60 degrees.${blocked} All stickers are black: it is solved by shape.`,
    body: solid(TRAPEZO),
    colors: ['#141518'],
    look: { plastic: '#e2ee12', border, corner: 0.03, round: 0.03 },
    views: { corner: { dir: look(38, 28), up: Y }, face: { dir: Z, up: Y }, edge: { dir: look(30, 0), up: Y } },
    example: [...base.lead, 'UFR', "DFL'"].join(' '),
  };
};

/** Two cuts square to each of the four lines: eight corner layers and four slices between them. */
function master(d: number, r: Mat3 | null) {
  const one = skewb(r);
  const cuts: Surf[] = [];
  const outer = one.grips.map((g): Grip => {
    const s = plane(g.axis, d);
    cuts.push(s);
    return { ...g, label: `the ${g.name} corner`, region: [[s, 1]], rank: 1 };
  });
  const slices = outer.flatMap((g): Grip[] => {
    const far = outer.find((q) => dot(q.axis, g.axis) < -0.999)!;
    return ['UFR', 'UFL', 'UBR', 'UBL'].includes(g.name) ? [{ ...g, name: `2${g.name}`, label: `the slice under ${g.name}`, group: 'Slices', region: [[g.region[0][0], -1], [far.region[0][0], -1]], rank: 0 }] : [];
  });
  return { cuts, grips: [...outer, ...slices] };
}

const ghostFto = (): Rest => {
  const { turn, cut, odd, border } = GHOSTS_FIT.fto;
  const m = master(cut, turnOf(turn));
  const base = tilted(m, odd);
  return {
    ...base,
    kind: 'Master Skewb',
    name: 'Ji Ghost FTO Dodecahedron',
    meta: 'Ji · one colour',
    about: `The mechanism of a Master Skewb, whose four pairs of cuts are also those of a Face Turning Octahedron. It was tilted${odd.length ? `, given odd turns on ${odd.length} ${odd.length > 1 ? 'layers' : 'layer'},` : ''} and cut down to a dodecahedron, so that no cut lies along a side.${odd.length ? ` In the solved shape many layers are blocked until ${said(base.lead)} ${odd.length > 1 ? 'have' : 'has'} lined the cuts up.` : ''} It has one colour and is solved by shape.`,
    body: solid(minxNormals),
    colors: ['#c6c9ce'],
    look: { plastic: BLACK, border, corner: 0.02, round: 0.016, metal: true },
    hollow: (sides) => sides.every((s) => s < 0),
    views: MINX_VIEWS,
    scramble: 40,
    example: [...base.lead, 'UFR', '2UFL'].join(' '),
    legend: '<code>UFR</code> turns the layer round a corner of the cube inside, <code>2UFR</code> the slice under it.',
    fine: true,
  };
};

export const GHOST_SPECS: Readonly<Record<GhostId, () => Rest>> = {
  'manish-megaminx-mirror': megaminxMirror,
  'manish-kilohexaminx-mirror': kilohexaminxMirror,
  'manish-hexaminx-ghost': hexaminxGhost,
  'manish-curvy-copter-mirror': copterMirror,
  'manish-curvy-copter-ghost': copterGhost,
  'manish-rhomdo-ghost-skewb': rhomdo,
  'ji-ghost-fto': ghostFto,
};
