import { type Mat3, type Vec3, add, axisAngleMat3, dot, length, mat3Mul, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { arrange, copies } from './arrange';
import { FACE_NORMALS, TETRA_GROUP, V } from './directions';
import { HEIGHT, INNER, type Spot, alongRight, arc, beside, onFace, swept, third } from './faces';
import { PYRA } from './pyraConfig';
import { type Region, type RoundDef, type RoundKind, distanceTo } from './round';

/** The Pyraminx family with round cuts: pieces found from the cuts (arrange.ts). */

const LETTERS = ['U', 'L', 'R', 'B'];
const nearestFace = (p: Vec3): number => {
  let best = 0;
  for (let f = 1; f < 4; f++) if (dot(FACE_NORMALS[f], p) > dot(FACE_NORMALS[best], p) + 1e-9) best = f;
  return best;
};
const flatShell = (p: Vec3) => Math.max(...FACE_NORMALS.map((n) => dot(n, p) - 1));
const flatOuter = FACE_NORMALS.map((n): Region => ({ type: 'half', n, d: 1 }));

interface Plan {
  /** Cuts of the corner U and of the front face; copies go to the other corners and faces. */
  readonly corner?: Region;
  readonly face?: Region;
  readonly core?: number;
  readonly least?: number;
  /** Radius of a dimple in the middle of every face, where the cuts run level with it. */
  readonly dimple?: number;
}

/** A flat-faced tetrahedron whose corners, and maybe faces, turn. */
function flat(colours: readonly number[], plan: Plan): RoundDef {
  const at = (q: Region, n: Vec3): Region => copies(q).find((r) => 'n' in r && dot(r.n, n) > 1 - 1e-9)!;
  const cuts = [...(plan.corner ? copies(plan.corner) : []), ...(plan.face ? copies(plan.face) : [])];
  const core = plan.core ?? 0.5;
  return {
    axes: V,
    shell: flatShell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => {
      const k = LETTERS.indexOf(grip[0]);
      return grip.endsWith('o') ? at(plan.face!, FACE_NORMALS[k]) : at(plan.corner!, V[k]);
    },
    kinds: arrange({ outer: flatOuter, cuts, shell: flatShell, core, reach: 3, least: plan.least, also: plan.dimple === undefined ? [] : FACE_NORMALS.map((n) => ({ region: { type: 'cup', n, r: plan.dimple!, lo: 0.8 }, inside: false })) }),
    core,
    across: 2 * Math.sqrt(6),
  };
}

const MIDDLE: Spot = [0, 0];
const line = (a: Spot, b: Spot): Spot[] => arc(a, b, 0, 14);
/** The middle of the right side. */
const HALF = alongRight(0.5);

const HAIR = 0.006;
/**
 * Two corners share the grooves of the simple puzzles: their cuts meet on the face and part below it. For the solids
 * the one that bounds the pieces below also wins on the face: a groove on a mirror line (`along`) is drawn a hair to
 * one side, one side of a triangle or ring in the middle (`across`) a hair askew.
 */
const along = (spots: readonly Spot[]): Spot[] => beside(spots, () => HAIR);
const across = (spots: readonly Spot[]): Spot[] => beside(spots, (t) => HAIR * (2 * t - 1));
const shared = (n: Vec3, hub: number, ring: readonly Spot[] | null, ...lines: readonly (readonly Spot[])[]): Region =>
  swept(n, [...(ring ?? []), ...lines.flatMap((l, i) => (ring || i ? l.slice(1) : l))], hub, [...(ring ? across(ring) : []), ...lines.flatMap(along)]);

/** A groove from the middle of the face, straight unless it bulges. */
const bent = (to: Spot, bulge: number): Spot[] => (bulge ? arc(MIDDLE, to, bulge) : line(MIDDLE, to));

/** Corner Twist: nothing but the four corners; a groove runs from the middle of a face to every side. */
export const cornerTwist = (colours: readonly number[]): RoundDef => flat(colours, { corner: shared(V[0], 0, null, bent(HALF, PYRA.twist.bulge)), dimple: 0.09 });

/** Boomerang: nothing but the six edges; the grooves run into the corners. */
export const boomerang = (colours: readonly number[]): RoundDef => flat(colours, { corner: shared(V[0], 0, null, bent(third([0, HEIGHT], 1), PYRA.boomerang.bulge)), dimple: 0.09 });

/** Corners of an upright triangle in the middle of a face: right and bottom of centre. */
const triangle = (size: number): { right: Spot; bottom: Spot } => ({ right: third([0, HEIGHT * size], 1), bottom: [0, -INNER * size] });

/** Windmill: six edges and a triangle on every face. */
export function windmill(colours: readonly number[]): RoundDef {
  const { right, bottom } = triangle(PYRA.windmill.triangle);
  return flat(colours, { corner: swept(V[0], [...line(bottom, right), ...line(right, third([0, HEIGHT], 1)).slice(1)], -0.1, [...line(bottom, right).slice(0, -1), ...along(line(right, third([0, HEIGHT], 1)))]) });
}

/** Triangle: corners, edges and a triangle on every face. */
export function triangleMinx(colours: readonly number[]): RoundDef {
  const { triangle: size, foot } = PYRA.triangle;
  const { right, bottom } = triangle(size);
  return flat(colours, { corner: swept(V[0], [...line(bottom, right), ...line(right, alongRight(1 - foot)).slice(1)], -0.1) });
}

/** Duo: four corners and four triangles that go along with all three corners round them. */
export function duoMinx(colours: readonly number[]): RoundDef {
  const { right, bottom } = triangle(PYRA.duo.triangle);
  // The groove from the middle of a side meets the middle of the triangle's side.
  const meet = third(bottom, -1);
  return flat(colours, { corner: swept(V[0], [...line(bottom, right), ...line(right, meet).slice(1), ...line(meet, HALF).slice(1)], -0.1, [...beside(line(bottom, right), (t) => HAIR * (1 - t)), ...beside(line(right, meet), (t) => -HAIR * t), ...along(line(meet, HALF))]) });
}

/** Bead: like the Duo, with a round spot on every face. */
export function bead(colours: readonly number[]): RoundDef {
  const r = PYRA.bead.radius;
  const round = Array.from({ length: 33 }, (_, i): Spot => {
    // From the lowest point round to where the groove from the side comes in, 120 degrees on.
    const a = ((2 * Math.PI) / 3) * (i / 32);
    return [r * Math.sin(a), -r * Math.cos(a)];
  });
  return flat(colours, { corner: shared(V[0], -0.1, round, line(round[32], HALF)) });
}

/** Maple Leaf: a pointed leaf on every corner and six edges between them. */
export function maple(colours: readonly number[]): RoundDef {
  const { foot, bulge } = PYRA.maple;
  return flat(colours, { corner: swept(V[0], arc(MIDDLE, alongRight(1 - foot), bulge), 0) });
}

/** Petal and Time Wheel: the corners turn along arcs through the middle of a face, and a disc turns on every face. */
export function wheel(colours: readonly number[], { circle, foot, bulge }: { circle: number; foot: number; bulge: number }): RoundDef {
  return flat(colours, {
    corner: swept(V[0], arc(MIDDLE, alongRight(1 - foot), bulge), 0),
    face: { type: 'cone', n: FACE_NORMALS[3], angle: Math.atan(circle) },
    core: 0.45,
  });
}

/** Time Wheel: the discs carry the numbers 1 to 6 clockwise. */
export function timeWheel(colours: readonly number[]): RoundDef {
  const def = wheel(colours, PYRA.timeWheel);
  const prints = FACE_NORMALS.flatMap((n, f) => {
    const m = TETRA_GROUP.find((g) => dot(mat3Vec(g, FACE_NORMALS[3]), n) > 0.999)!;
    return Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      const [out, far] = [[Math.sin(a), Math.cos(a)], PYRA.timeWheel.circle * 0.66];
      const at = mat3Vec(m, onFace([out[0] * far, out[1] * far]));
      return { text: String(i + 1), at, up: sub(at, FACE_NORMALS[f]), n, size: 0.34 };
    });
  });
  return {
    ...def,
    cornerFrame: 0.11,
    prints,
    markAt: (p) => {
      const near = prints.reduce((a, b) => (length(sub(b.at, p)) < length(sub(a.at, p)) ? b : a));
      return length(sub(p, FACE_NORMALS[nearestFace(p)])) < PYRA.timeWheel.circle ? Number(near.text) : 0;
    },
  };
}

/** Coin: a disc that touches all sides; the corner takes the three leaves nearest to it along. */
export function coin(colours: readonly number[]): RoundDef {
  const { circle, dip } = PYRA.coin;
  // From side to side through a point `dip` above the middle of the face; half of it is enough.
  const b = HALF;
  const chord = 2 * b[0];
  const whole = arc([-b[0], b[1]], b, -(b[1] - dip) / chord, 48);
  return flat(colours, {
    corner: swept(V[0], whole.slice(24), 0.05),
    face: { type: 'cone', n: FACE_NORMALS[3], angle: Math.atan(circle) },
    core: 0.45,
  });
}

/** Directions of the six edges' middles, by the corners they join. */
export const EDGES: ReadonlyArray<readonly [string, Vec3]> = ([['UL', 0, 1], ['UR', 0, 2], ['UB', 0, 3], ['RB', 2, 3], ['LB', 1, 3], ['LR', 1, 2]] as const)
  .map(([id, a, b]) => [id, normalize(add(V[a], V[b]))] as const);

/** Clover: a 3x3x3 with round cuts, turned about the edges; every groove is one smooth curve from corner to corner, so the petals end in clean points. */
export function clover(colours: readonly number[]): RoundDef {
  const { dip, flat, steep, end } = PYRA.clover;
  // The groove of the bottom edge: from its top above the middle to the corner on the right.
  const corner = third([0, HEIGHT], 1);
  const pull: Spot[] = [[0, dip], [flat, dip], [corner[0] - steep * Math.cos(end), corner[1] + steep * Math.sin(end)], corner];
  const groove = Array.from({ length: 33 }, (_, i): Spot => {
    const t = i / 32;
    const w = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
    return [0, 1].map((a) => pull.reduce((s, p, j) => s + w[j] * p[a], 0)) as unknown as Spot;
  });
  const cut = swept(EDGES[5][1], groove, 0.25);
  const cuts = copies(cut);
  const core = 0.45;
  return {
    axes: V,
    shell: flatShell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => {
      const n = EDGES.find(([id]) => id === grip)![1];
      return cuts.find((r) => 'n' in r && dot(r.n, n) > 1 - 1e-9)!;
    },
    kinds: arrange({ outer: flatOuter, cuts, shell: flatShell, core, reach: 3 }),
    core,
    across: 2 * Math.sqrt(6),
  };
}

// ---------------------------------------------------------------- flat cuts

/** `3L` = the third layer from corner L: which corner, and which layer counted from 0. */
const layerOf = (grip: string): [number, number] => {
  const [, n, letter] = /^(\d?)([ULRB])$/.exec(grip)!;
  return [LETTERS.indexOf(letter), Number(n || 1) - 1];
};
/** What lies above a height on the axis of corner k; with a slope the cut is a cone that rises away from the axis. */
const above = (k: number, d: number, slope = 0): Region =>
  (slope ? { type: 'lathe', n: V[k], profile: [[0, d], [9, d + 9 * slope]] } : { type: 'half', n: scale(V[k], -1), d: -d });
const below = (k: number, d: number, slope = 0): Region =>
  (slope ? { type: 'lathe', n: scale(V[k], -1), profile: [[0, -d], [9, -d - 9 * slope]] } : { type: 'half', n: V[k], d });

interface Layers {
  /** Radius of the balls the faces are part of; flat faces without it. */
  readonly ball?: number;
  /** Heights of the cuts on every corner's axis, from the top. */
  readonly heights: readonly number[];
  /** The cuts are cones that rise this much per unit away from the axis: the first and the last one, the others in between. */
  readonly slopes?: readonly number[];
  readonly core?: number;
  readonly colourAt?: (p: Vec3) => number;
  /** Corners cut off at this height, with a tile on the cut. */
  readonly capped?: number;
  /** Without the pieces in the middle of the faces, and hollow. */
  readonly hollow?: boolean;
  /** Pyraminx grips: `u` is the tip, `U` the tip and the layer behind it. */
  readonly wca?: boolean;
  /** Thickness of the plastic, where the pieces are thin shells; `lattice` has openings through every tile. */
  readonly wall?: number;
  readonly lattice?: boolean;
  /** Colours of the raised tiles on the cut-off corners U, L, R, B. */
  readonly caps?: readonly number[];
}

/** A tetrahedron with flat or puffed-up faces and flat cuts across the corners' axes. */
export function layered(colours: readonly number[], options: Layers): RoundDef {
  const { ball, heights, capped } = options;
  const balls = ball === undefined ? [] : FACE_NORMALS.map((n): Region => ({ type: 'ball', c: scale(n, 1 - ball), r: ball }));
  const outer = [...(ball === undefined ? flatOuter : balls), ...(capped === undefined ? [] : V.map((n): Region => ({ type: 'half', n, d: capped })))];
  const shell = (p: Vec3) => {
    let d = -Infinity;
    for (const q of outer) d = Math.max(d, distanceTo(q, p));
    return d;
  };
  const slopes = heights.map((_, i) => (options.slopes ? options.slopes[0] + ((options.slopes[1] - options.slopes[0]) * i) / (heights.length - 1) : 0));
  const cuts = heights.flatMap((h, i) => [0, 1, 2, 3].map((k) => above(k, h, slopes[i])));
  const core = options.core ?? 0.4;
  let reach = 3;
  if (ball !== undefined) {
    let lo = 1;
    for (let i = 0; i < 40; i++) {
      const m = (lo + reach) / 2;
      if (shell(scale(V[0], m)) < 0) lo = m;
      else reach = m;
    }
  }
  const kinds = arrange({
    outer, cuts, shell, core, reach, hollow: options.hollow || options.wall !== undefined,
    also: options.wall === undefined ? [] : [{ region: { type: 'solid', faces: FACE_NORMALS.map((n) => ({ n, d: 1 - options.wall! })) }, inside: false }],
  });
  const windows = new Map(options.lattice ? kinds.map((k) => [k.name, openings(k, options.wall!)] as const) : []);
  return {
    axes: V,
    shell,
    windows,
    ...(options.wall === undefined ? {} : { coreColour: 0xe9e9e6 }),
    raised: (n) => (capped !== undefined && V.some((v) => dot(v, n) > 0.999) ? { lift: 0.09, border: 0.1 } : null),
    colourAt: options.colourAt ?? ((p) => {
      const by = outer.map((q) => distanceTo(q, p));
      const top = by.indexOf(Math.max(...by));
      return top < 4 ? colours[top] : options.caps![top - 4];
    }),
    // Layer i is above cut i - 1 and below the one before; the last is all the rest.
    layer: (grip) => {
      if (options.wca) return above(LETTERS.indexOf(grip.toUpperCase()), grip === grip.toLowerCase() ? heights[0] : heights[heights.length - 1]);
      const [k, i] = layerOf(grip);
      return i < heights.length ? above(k, heights[i], slopes[i]) : below(k, heights[i - 1], slopes[i - 1]);
    },
    beyond: (grip) => {
      if (options.wca) return null;
      const [k, i] = layerOf(grip);
      return i > 0 && i < heights.length ? above(k, heights[i - 1], slopes[i - 1]) : null;
    },
    kinds: options.hollow ? kinds.filter((k) => k.tiles.length !== 1) : kinds,
    core,
    open: options.hollow || options.wall !== undefined,
    across: ball === undefined ? 2 * Math.sqrt(6) : reach * Math.sqrt(8 / 3),
  };
}

/** The openings of a lattice piece: two beside a slat from the tip of a corner; on an edge three round a Y. */
function openings(kind: RoundKind, wall: number) {
  return kind.tiles.flatMap((tile) => {
    const n = FACE_NORMALS[nearestFace(tile)];
    let ring: Vec3[] = V.filter((v) => dot(v, n) > 0).map((v) => scale(v, 3));
    const middle = ring.reduce((a, b) => add(a, scale(b, 1 / 3)), [0, 0, 0] as Vec3);
    ring.sort((a, b) => Math.sign(dot(n, crossed(sub(b, middle), sub(a, middle)))));
    for (const { region, inside, outer } of kind.parts) {
      if (region.type !== 'half' || outer) continue;
      const side = (p: Vec3) => (inside ? 1 : -1) * (region.d - dot(region.n, p));
      ring = ring.flatMap((p, i) => {
        const q = ring[(i + 1) % ring.length];
        const [a, b] = [side(p), side(q)];
        const cut = add(p, scale(sub(q, p), a / (a - b)));
        return a >= -1e-9 ? (b < -1e-9 && a > 1e-9 ? [p, cut] : [p]) : b > 1e-9 ? [cut] : [];
      });
    }
    // The bars along the sides are wider than the slats between the openings.
    const corner = ring.length === 4;
    const { bar, edgeBar, slat } = PYRA.dna;
    const by = (corner ? bar : edgeBar) - slat / 2;
    ring = ring.map((p, i) => {
      const [a, b] = [normalize(sub(p, ring[(i + ring.length - 1) % ring.length])), normalize(sub(ring[(i + 1) % ring.length], p))];
      return add(p, scale(sub(b, a), by / length(crossed(a, b))));
    });
    let shapes: Vec3[][];
    if (corner) {
      // One slat from the tip, the corner furthest out, to the middle of the face.
      const tip = ring.reduce((best, p, i) => (length(p) > length(ring[best]) + 1e-6 ? i : best), 0);
      const [t, a, c, b] = [0, 1, 2, 3].map((i) => ring[(tip + i) % 4]);
      shapes = [[t, a, c], [t, c, b]];
    } else {
      // Three slats from the middle to the corners.
      const g = ring.reduce((s, p) => add(s, scale(p, 1 / ring.length)), [0, 0, 0] as Vec3);
      shapes = ring.map((p, i) => [p, ring[(i + 1) % ring.length], g]);
    }
    return shapes.map((outline) => ({ n, d: 1, depth: wall * 1.5, outline: dot(n, crossed(sub(outline[1], outline[0]), sub(outline[2], outline[0]))) < 0 ? outline.slice().reverse() : outline, inset: slat / 2 }));
  });
}
const crossed = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A flat-faced body with parts that turn: `layers` names them, each the space beyond a flat cut or inside a round one. */
interface Free {
  readonly normals: readonly Vec3[];
  readonly group: readonly Mat3[];
  readonly layers: ReadonlyMap<string, Region>;
  readonly across: number;
  readonly core: number;
  readonly jumbles?: boolean;
  readonly reach?: number;
}
function free(colours: readonly number[], f: Free): RoundDef {
  const outer = f.normals.map((n): Region => ({ type: 'half', n, d: 1 }));
  const shell = (p: Vec3) => Math.max(...f.normals.map((n) => dot(n, p) - 1));
  return {
    axes: V,
    faces: f.normals,
    group: f.group,
    shell,
    colourAt: (p) => {
      const by = f.normals.map((n) => dot(n, p));
      return colours[by.indexOf(Math.max(...by))];
    },
    layer: (grip) => f.layers.get(grip)!,
    kinds: arrange({ outer, cuts: [...f.layers.values()], shell, core: f.core, reach: f.reach ?? 3, group: f.group, jumbles: f.jumbles }),
    core: f.core,
    across: f.across,
  };
}
const TETRA = { normals: FACE_NORMALS, group: TETRA_GROUP, across: 2 * Math.sqrt(6) };
const beyondCut = (n: Vec3, d: number): Region => ({ type: 'half', n: scale(n, -1), d: -d });

/** Tricky: a 3x3x3 whose faces lie on the six edges; its cuts are the grooves of a Pyraminx. */
export const tricky = (colours: readonly number[]): RoundDef => ({
  ...free(colours, { ...TETRA, core: 0.3, layers: new Map(EDGES.map(([id, n]) => [id, beyondCut(n, PYRA.tricky.cut)])) }),
  // All cuts meet where the ball touches the faces: there a corner would stand on nothing but a point.
  ...PYRA.tricky.support,
});

/** The two axes of the Gemini, along the edges from L to R and from B to U. */
export function geminiAxes(): ReadonlyArray<readonly [string, Vec3]> {
  const [a, b] = [normalize(sub(V[2], V[1])), normalize(sub(V[0], V[3]))];
  return [['R', a], ['L', scale(a, -1)], ['U', b], ['D', scale(b, -1)]];
}
/** Gemini: a 1x3x3, tilted inside a tetrahedron. */
export const gemini = (colours: readonly number[]): RoundDef =>
  free(colours, { ...TETRA, core: 0.25, layers: new Map(geminiAxes().map(([id, n]) => [id, beyondCut(n, PYRA.gemini.cut)])) });

/** Three planes through the line between the middles of two opposite edges; each half they make flips over. */
export function mutabilisAxes(): ReadonlyArray<readonly [string, Vec3]> {
  const line = EDGES.find(([id]) => id === 'UB')![1];
  const u = EDGES.find(([id]) => id === 'UR')![1];
  const m = (deg: number) => mat3Vec(axisAngleMat3(line, (deg * Math.PI) / 180), u);
  return [1, 2, 3, 4, 5, 6].map((i) => [`M${i}`, m(PYRA.mutabilis.deg + 60 * (i - 1))] as const);
}
export const mutabilis = (colours: readonly number[]): RoundDef =>
  free(colours, { ...TETRA, core: 0.25, layers: new Map(mutabilisAxes().map(([id, n]) => [id, beyondCut(n, 0)])) });

/** The twelve axes of the Star: for every corner, one on each edge there. `UL` belongs to corner U and points along the edge to L. */
export const STAR_AXES: ReadonlyArray<readonly [string, Vec3]> = [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].filter((b) => b !== a).map((b) => {
  const e = normalize(add(V[a], V[b]));
  const side = normalize(sub(e, scale(V[a], dot(e, V[a]))));
  const t = PYRA.star.axis;
  return [LETTERS[a] + LETTERS[b], add(scale(V[a], Math.cos(t)), scale(side, Math.sin(t)))] as const;
}));
export const star = (colours: readonly number[]): RoundDef =>
  free(colours, { ...TETRA, core: 0.35, jumbles: true, layers: new Map(STAR_AXES.map(([id, n]) => [id, { type: 'spin', n, outline: [[0, PYRA.star.tip], [8 * Math.sin(PYRA.star.angle), PYRA.star.tip + 8 * Math.cos(PYRA.star.angle)], [8, 12], [0, 12]] }])) });

/** More Madness: two pyramids on one triangle. Its faces turn, by cuts a seventh of the way from the middle to each face. */
export const MADNESS = (() => {
  const { short, cut } = PYRA.madness;
  const long = 1;
  const R = long / Math.sqrt(3);
  const h = Math.sqrt(short * short - R * R);
  // The triangle lies level; a face goes through one of its sides and a tip.
  const lean = Math.atan2(h, R / 2);
  const d = (R / 2) * Math.sin(lean);
  const faces = [1, -1].flatMap((up) => [0, 1, 2].map((i): readonly [string, Vec3] => {
    const a = (i * 2 * Math.PI) / 3 + Math.PI / 3;
    return [`${up > 0 ? 'U' : 'D'}${['R', 'B', 'L'][i]}`, normalize([Math.sin(lean) * Math.sin(a), up * Math.cos(lean), Math.sin(lean) * Math.cos(a)])];
  }));
  const spin = axisAngleMat3([0, 1, 0], (2 * Math.PI) / 3);
  const flip = axisAngleMat3([Math.sin(Math.PI / 3), 0, Math.cos(Math.PI / 3)], Math.PI);
  const group: Mat3[] = [];
  for (let i = 0, m: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]; i < 3; i++, m = mat3Mul(spin, m)) group.push(m, mat3Mul(m, flip));
  return { faces, group, across: long / d, reach: R / d, cut };
})();
export const madness = (colours: readonly number[]): RoundDef =>
  free(colours, { normals: MADNESS.faces.map(([, n]) => n), group: MADNESS.group, across: MADNESS.across, reach: MADNESS.reach, core: 0.12, jumbles: true, layers: new Map(MADNESS.faces.map(([id, n]) => [id, beyondCut(n, PYRA.madness.cut)])) });

const nearestEdge = (p: Vec3, among: readonly Vec3[] = EDGES.map(([, e]) => e)): Vec3 => among.reduce((a, b) => (dot(b, p) > dot(a, p) ? b : a));
/** Letters of the faces D, R, L, F. */
const FACE_LETTERS = 'DRLF';
/** Face Obstructed Tetrahedron: a face turns while the circle in its middle stays; two edges are grown together with a part of a circle. */
export function obstructed(colours: readonly number[]): RoundDef {
  const { cut, depth } = PYRA.fot;
  // The circle goes through the corners of the triangle that the cuts leave in the middle.
  const r = (2 * (1 / 3 - cut)) / ((2 * Math.SQRT2) / 3);
  const cups = FACE_NORMALS.map((n): Region => ({ type: 'cup', n, r, lo: depth }));
  const cuts = [...V.map((n): Region => ({ type: 'half', n, d: cut })), ...cups];
  const kinds = arrange({ outer: flatOuter, cuts, shell: flatShell, core: 0.4, reach: 3 });
  // On the front face the edges to the right and at the bottom swallow their part of the circle.
  const fused = ['UR', 'LR'].map((id) => EDGES.find((e) => e[0] === id)![1]);
  const F = FACE_NORMALS[3];
  const placeOf = (kind: RoundKind, m: Mat3): Vec3 => mat3Vec(m, normalize(kind.tiles.reduce((s, t) => add(s, t), [0, 0, 0] as Vec3)));
  const out: RoundKind[] = [];
  for (const kind of kinds) {
    if (kind.tiles.length === 2) {
      const isFused = (m: Mat3) => fused.includes(nearestEdge(placeOf(kind, m)));
      out.push({ ...kind, at: kind.at.filter((m) => !isFused(m)) });
      for (const m of kind.at.filter(isFused)) {
        // The circle of the front face, seen from the edge's first place, no longer bounds it.
        const front = mat3Vec(transposed(m), F);
        const parts = kind.parts.filter((c) => !(c.region.type === 'cup' && dot(c.region.n, front) > 0.999));
        out.push({ ...kind, name: 'grown edge', at: [m], parts, turns: undefined, stands: [...kind.stands!, ...grownInto(kinds, m, fused)] });
      }
    } else if (kind.tiles.length === 1 && dot(normalize(kind.tiles[0]), FACE_NORMALS.reduce((a, n) => (dot(n, kind.tiles[0]) > dot(a, kind.tiles[0]) ? n : a))) < 0.99) {
      // Parts of a circle; the two on the front face are gone.
      out.push({ ...kind, at: kind.at.filter((m) => !(dot(mat3Vec(m, kind.tiles[0]), F) > 0.999 && fused.some((e) => dot(e, normalize(mat3Vec(m, kind.tiles[0]))) > dot(normalize(add(V[0], V[1])), normalize(mat3Vec(m, kind.tiles[0])))))) });
    } else out.push(kind);
  }
  return {
    axes: V,
    shell: flatShell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => ({ type: 'half', n: V[FACE_LETTERS.indexOf(grip)], d: cut }),
    beyond: (grip) => cups[FACE_LETTERS.indexOf(grip)],
    kinds: out,
    core: 0.4,
    across: 2 * Math.sqrt(6),
  };
}
const transposed = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** Spots of the part of the front circle that the edge at place `m` has swallowed, seen from the edge's first place. */
function grownInto(kinds: readonly RoundKind[], m: Mat3, fused: readonly Vec3[]): Vec3[] {
  const back = transposed(m);
  const F = FACE_NORMALS[3];
  for (const kind of kinds) {
    if (kind.tiles.length !== 1) continue;
    for (const g of kind.at) {
      const t = mat3Vec(g, kind.tiles[0]);
      if (dot(t, F) < 0.999) continue;
      const middle = kinds.find((k) => k.tiles.length === 2)!.tiles.reduce((s, x) => add(s, x), [0, 0, 0] as Vec3);
      const own = fused.find((e) => e === nearestEdge(mat3Vec(m, middle)));
      // Of the three edges of the front face the part of the circle belongs to the nearest; the middle one belongs to none.
      const mine = nearestEdge(add(t, scale(F, -1)), EDGES.map(([, e]) => e).filter((e) => dot(e, F) > 0.1));
      if (own && own === mine && length(sub(t, F)) > 0.2) return kind.stands!.map((p) => mat3Vec(back, mat3Vec(g, p)));
    }
  }
  throw new Error('the grown edge has no part of the circle');
}

/** Tori: a round-edged tetrahedron with a flared hole through the middle of every face. */
export function tori(colours: readonly number[]): RoundDef {
  const { ball, blend, hole, flare, trim } = PYRA.tori;
  const soft = (xs: readonly number[], b: number): number => {
    const m = Math.max(...xs);
    return m + b * Math.log(xs.reduce((s, x) => s + Math.exp((x - m) / b), 0));
  };
  const balls = FACE_NORMALS.map((n) => ({ c: scale(n, 1 - ball), r: ball }));
  const body = (p: Vec3) => soft([...balls.map((b) => length(sub(p, b.c)) - b.r), length(p) - trim], blend);
  const whole = (p: Vec3) => {
    const n = FACE_NORMALS[nearestFace(p)];
    const z = dot(n, p);
    const r = Math.sqrt(Math.max(0, dot(p, p) - z * z));
    const holeD = z > 0 ? hole - r : hole - length(p);
    return Math.max(soft([body(p), holeD], flare), 0.6 - length(p));
  };
  // Cuts across the corners' axes that meet right in the rounded corners, which leaves no corner pieces.
  let [lo, hi] = [1, 3];
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (body(scale(V[0], m)) < 0) lo = m;
    else hi = m;
  }
  const cut = (-lo / 3) * PYRA.tori.meet;
  const region: Region = { type: 'form', key: 'tori', value: whole, reach: 2.2 };
  const cuts = [0, 1, 2, 3].map((k) => above(k, cut));
  return {
    axes: V,
    shell: body,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => cuts[LETTERS.indexOf(grip)],
    kinds: arrange({
      outer: [region], cuts, shell: body, core: 0.6, reach: lo * 1.02, hollow: true, least: 0.02,
      faces: FACE_NORMALS,
      faceOf: (p) => {
        const by = FACE_NORMALS.map((n) => dot(n, p)).map((d, i) => [d, i] as const).sort((a, b) => b[0] - a[0]);
        return [by[0][1], by[0][0] - by[1][0]];
      },
    }).filter((k) => k.tiles.length < 3),
    core: 0.6,
    open: true,
    across: 2 * lo * Math.sqrt(2 / 3),
  };
}
