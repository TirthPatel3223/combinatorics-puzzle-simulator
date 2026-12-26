import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, mat3Vec, scale } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import { CUBE_GROUP, type Face } from '../geometry';
import type { Gear3Model, Gear3Piece } from '../model';
import { type Chart, type Corner, type DirLoop, type Sketch, hubBulge, sampleSketch, toDirections } from './ballSketch';
import { ball, mergeMeshes, meshVolume, radialPrism, ridgeBar, rotateMesh, toManifold } from './ballSolid';
import type { Keep, ShapeEnvelope } from './envelopes';
import { type Gear3Geometry, type Gear3SolidSet, type PiecePartGeometry, type StickerMesh, mat4Of } from './pieces';

/**
 * Meffert's Gear Ball (Oskar van Deventer, 2012): an 80 mm ball on the Gear Cube mechanism.
 *
 * Every part is a line-and-arc sketch on the sphere, raised radially, with rolled edges (`ballSketch.ts`,
 * `ballSolid.ts`). The sketches were fitted to three photographs of the real ball (`tools/gear-ball/sketch_fit.py`,
 * typically within 0.3 mm of the plastic's edge), then moved by at most 0.4 mm so that the whole gear train turns with
 * about 0.2 mm to spare (0.17 mm at the tightest; `tools/gear-ball/mesh_check.py`). See docs/gear-ball.md.
 *
 * All parts are radial prisms about the ball's centre, and every turn and gear spin is about an axis through that
 * centre. So two parts can only ever touch if their outlines on the sphere do.
 *
 * The coloured outlines are one gear train: the Π legs, the cross lobes and the corner arms are the teeth of a 20-tooth
 * ring around each face, and the two crowns of an edge are the 6-tooth gear that runs in it.
 */

export const BALL = {
  /** Radius of the matte core, and of the bottom and top of the black bodies (1 unit = 30 mm). */
  core: 0.95,
  floor: 0.995,
  body: 1.115,
  bodyRound: 0.011,
  /** Black rim that shows around every coloured tile (angle). */
  rim: 0.005,
  /** Radius of the coloured tops, fitted per family, and the rolled edge of the tiles. */
  top: { centre: 1.168, bracket: 1.158, cross: 1.18, crown: 1.17 },
  tileRound: { centre: 0.03, bracket: 0.023, cross: 0.026, crown: 0.026 },
  /** The black balls: centre distance and radius. */
  hub: { dist: 1.204, radius: 0.105 },
  apex: { dist: 1.164, radius: 0.169 },
  /** Centre tile, on the F face plane: half-size, corner radius, side bulge (slightly hollow sides). */
  centre: { h: 0.2246, r: 0.0311, b: -0.0511 },
  /** Π tile, on the edge's plane with y from the hub toward the face centre: tip, leg (outer, inner), slot. */
  bracket: { tx: 0.2249, ty: 0.3027, tr: 0.0318, lx: 0.2527, ly: 0.6003, lr: 0.0445, mx: 0.1112, my: 0.6201, mr: 0.0286, sx: 0.071, sy: 0.4565, sr: 0.02 },
  /** Edge gear, in polar form about the hub: tooth tip and root (radius, half-angle, rounding); and the crown's end along the black bar. */
  crown: { tipR: 0.3542, tipA: 0.143, tr: 0.0401, rootR: 0.2124, rootA: 0.2621, rr: 0.012, ex: 0.1842, ey: 0.0689, er: 0.019, hx: 0.07, hy: 0.0568 },
  /** Corner tile, on the corner's plane with y toward the face centre: notch, two lobe corners, root, strip along the arm. */
  cross: {
    ny: 0.459, nr: 0.013, ax: 0.1442, ay: 0.5359, ar: 0.0122, bx: 0.1907, by: 0.4152, br: 0.0159, cx: 0.1056, cy: 0.3053, cr: 0.013,
    dx: 0.1698, dy: 0.1995, dr: 0.006, ex: 0.059, ey: 0.137, bulge: 0.05,
  },
  /** Corner arm: the footprint of its body (length and half-width on the corner's plane) and the rounded bar on top. */
  arm: { tip: 0.401, w: 0.0632, r: 0.012, top: 1.265, crown: 0.085, half: { start: 0.056, middle: 0.067, end: 0.06 }, round: 0.012 },
  /** Bar of an edge gear, from the hub ball to the root of the gear: flares outwards. */
  bar: { tip: 0.207, top: 1.265, crown: 0.085, half: { start: 0.03, end: 0.055 }, round: 0.012 },
  /** Dish of the edge base under its gear. */
  dish: { reach: 0.4, r0: 0.956, r1: 0.982 },
};

/** Face colours of the real puzzle: U yellow, D orange, F green, B blue, R purple, L red (no white). */
export const BALL_COLORS: Readonly<Record<Face, string>> = {
  U: '#f4cf1a',
  D: '#ee8419',
  F: '#12ad4b',
  B: '#1f5fd0',
  R: '#8c2cb4',
  L: '#d2182b',
};

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);
/** The planes the sketches are drawn on; y points toward the centre of the F face. */
const FACE_CHART: Chart = { ex: [1, 0, 0], ey: [0, 1, 0], n: [0, 0, 1] };
const EDGE_CHART: Chart = { ex: [-1, 0, 0], ey: [0, -S2, S2], n: [0, S2, S2] };
const CORNER_CHART: Chart = { ex: [-S2, S2, 0], ey: [-S6, -S6, 2 * S6], n: [S3, S3, S3] };

/** 180° about the UF hub: maps the F side of an edge onto the U side. */
const HALF_TURN_UF: Mat3 = [-1, 0, 0, 0, 0, 1, 0, 1, 0];
/** 120° about the UFR corner: F -> R -> U -> F. */
const THIRD_TURN_UFR: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];

type P2 = readonly [number, number];
const mirrored = (half: readonly Corner[]): Corner[] => half.map(([x, y, r]): Corner => [-x, y, r]).reverse();

// ---------------------------------------------------------------------------------------------- the sketches

export function centreSketch({ h, r, b } = BALL.centre): Sketch {
  return { corners: [[h, -h, r], [h, h, r], [-h, h, r], [-h, -h, r]], bulges: [b, b, b, b] };
}

export function bracketSketch(k = BALL.bracket): Sketch {
  const half: Corner[] = [[k.tx, k.ty, k.tr], [k.lx, k.ly, k.lr], [k.mx, k.my, k.mr], [k.sx, k.sy, k.sr]];
  // The long side is an arc about the hub: the pocket the gear spins in.
  return { corners: [...half, ...mirrored(half)], bulges: [0, 0, 0, 0, 0, 0, 0, -hubBulge([k.tx, k.ty], [-k.tx, k.ty])] };
}

/** Root, tip, tip, root of the gear tooth at angle `a`. */
function tooth(a: number): Corner[] {
  const { tipR, tipA, tr, rootR, rootA, rr } = BALL.crown;
  const at = (rho: number, t: number, r: number): Corner => [rho * Math.cos(t), rho * Math.sin(t), r];
  return [at(rootR, a - rootA, rr), at(tipR, a - tipA, tr), at(tipR, a + tipA, tr), at(rootR, a + rootA, rr)];
}

const rootBulge = (): number => Math.tan((Math.PI / 3 - 2 * BALL.crown.rootA) / 4);

/** The black gear: six equal teeth. */
export function cogSketch(): Sketch {
  const corners: Corner[] = [];
  const bulges: number[] = [];
  for (let k = 0; k < 6; k++) {
    corners.push(...tooth(Math.PI / 6 + (k * Math.PI) / 3));
    bulges.push(0, 0, 0, rootBulge());
  }
  return { corners, bulges };
}

/** The coloured half of the gear: three of its teeth, cut off along the black bar and around the hub ball. */
export function crownSketch(k = BALL.crown): Sketch {
  const [a, b, c] = [-1, 0, 1].map((s) => tooth(Math.PI / 2 + (s * Math.PI) / 3));
  const end: Corner[] = [[k.hx, k.hy, 0.005], [k.ex, k.ey, k.er]];
  return {
    corners: [...end, ...a.slice(1), ...b, ...c.slice(0, 3), ...mirrored(end)],
    bulges: [0, 0, 0, 0, rootBulge(), 0, 0, 0, rootBulge(), 0, 0, 0, 0, -hubBulge([k.hx, k.hy], [-k.hx, k.hy])],
  };
}

export function crossSketch(k = BALL.cross): Sketch {
  const half: Corner[] = [[k.ex, k.ey, 0.005], [k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.ax, k.ay, k.ar]];
  const b = k.bulge;
  return { corners: [...half, [0, k.ny, k.nr], ...mirrored(half)], bulges: [0, 0, b, 0, b, b, 0, b, 0, 0, -hubBulge([k.ex, k.ey], [-k.ex, k.ey])] };
}

/** The black corner: its three crosses joined under the three arms. */
export function cornerSketch(k = BALL.cross, arm = BALL.arm): Sketch {
  // The arm toward the hub on this face's right, and the point where its flank meets the edge of the cross.
  const u: P2 = [Math.sin(Math.PI / 3), Math.cos(Math.PI / 3)];
  const n: P2 = [-u[1], u[0]];
  const [px, py] = [k.dx - k.cx, k.dy - k.cy];
  const t = (arm.w - (k.cx * n[0] + k.cy * n[1])) / (px * n[0] + py * n[1]);
  const half: Corner[] = [
    [u[0] * arm.tip + n[0] * arm.w, u[1] * arm.tip + n[1] * arm.w, arm.r],
    [k.cx + t * px, k.cy + t * py, arm.r],
    [k.cx, k.cy, k.cr],
    [k.bx, k.by, k.br],
    [k.ax, k.ay, k.ar],
  ];
  const third: Corner[] = [...half, [0, k.ny, k.nr], ...mirrored(half)];
  const b = k.bulge;
  const corners: Corner[] = [];
  const bulges: number[] = [];
  for (let i = 0; i < 3; i++) {
    const [c, s] = [Math.cos((2 * Math.PI * i) / 3), Math.sin((2 * Math.PI * i) / 3)];
    corners.push(...third.map(([x, y, r]): Corner => [c * x - s * y, s * x + c * y, r]));
    bulges.push(0, 0, b, 0, b, b, 0, b, 0, 0, 0);
  }
  return { corners, bulges };
}

/** A disc about the chart's centre. */
function disc(chart: Chart, r: number): DirLoop {
  const n = 96;
  return toDirections(chart, Array.from({ length: n }, (_, i) => ({ x: r * Math.cos((2 * Math.PI * i) / n), y: r * Math.sin((2 * Math.PI * i) / n), r })));
}

/** Sample a sketch onto the sphere, grown outwards by the angle `grow`. */
export function outline(chart: Chart, sketch: Sketch, grow = 0): DirLoop {
  const loop = toDirections(chart, sampleSketch(sketch));
  if (grow === 0) return loop;
  const n = loop.dirs.length;
  const dirs = loop.dirs.map((d, i): Vec3 => {
    const p = loop.dirs[(i + n - 1) % n];
    const q = loop.dirs[(i + 1) % n];
    const la = Math.hypot(d[0] - p[0], d[1] - p[1], d[2] - p[2]);
    const lb = Math.hypot(q[0] - d[0], q[1] - d[1], q[2] - d[2]);
    const t = [0, 1, 2].map((k) => ((d[k] - p[k]) * lb) / la + ((q[k] - d[k]) * la) / lb);
    const o = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]];
    const l = Math.hypot(o[0], o[1], o[2]);
    const g = [0, 1, 2].map((k) => d[k] + (o[k] / l) * grow);
    const m = Math.hypot(g[0], g[1], g[2]);
    return [g[0] / m, g[1] / m, g[2] / m];
  });
  return { dirs, convexRadius: loop.convexRadius.map((r) => r + grow) };
}

// ------------------------------------------------------------------------------------------------- the parts

type PartKey = 'centre' | 'corner' | 'base' | 'cog';

interface Part {
  /** The closed shells of the black plastic (they overlap: together they are one solid). */
  readonly black: readonly BodyData[];
  /** How many of them, from the first, are inner plastic (the rest are the polished balls, arms and bars). */
  readonly inner: number;
  readonly tiles: readonly { mesh: BodyData; face: Face }[];
}

/** The four parts in their prototype places: centre F, corner UFR, base and gear of the UF edge. */
export function buildBallParts(): Record<PartKey, Part> {
  const { floor, body, bodyRound, rim, top, tileRound, hub, apex, arm, bar, dish } = BALL;
  const black = (chart: Chart, sketch: Sketch): BodyData => radialPrism(outline(chart, sketch, rim), { r0: floor, r1: body, round: bodyRound });
  const tile = (chart: Chart, sketch: Sketch, family: keyof typeof top): BodyData =>
    radialPrism(outline(chart, sketch), { r0: body - 0.012, r1: top[family], round: tileRound[family] });

  const crossF = tile(CORNER_CHART, crossSketch(), 'cross');
  const crossR = rotateMesh(crossF, THIRD_TURN_UFR);
  const crossU = rotateMesh(crossR, THIRD_TURN_UFR);
  const bracketF = tile(EDGE_CHART, bracketSketch(), 'bracket');
  const crownF = tile(EDGE_CHART, crownSketch(), 'crown');

  // Corner: body, ball and three arms along the ridges toward the hubs.
  const corner = CORNER_CHART.n;
  const armEnd = Math.atan(arm.tip) + rim * 0.6;
  const toHub: Vec3 = [(2 * -1 * S6), S6, S6]; // from the UFR corner straight toward the UF hub
  const armUF = ridgeBar({
    from: corner,
    along: toHub,
    stations: [
      { at: 0.09, half: arm.half.start, top: arm.top - 0.012 },
      { at: 0.27, half: arm.half.middle, top: arm.top },
      { at: armEnd, half: arm.half.end, top: arm.top },
    ],
    bottom: body - 0.03,
    crown: arm.crown,
    round: arm.round,
  });
  const armFR = rotateMesh(armUF, THIRD_TURN_UFR);

  // Edge gear: six teeth, the hub ball and a flared bar on either side of it.
  const barSide = (s: 1 | -1): BodyData =>
    ridgeBar({
      from: EDGE_CHART.n,
      along: [s, 0, 0],
      stations: [
        { at: 0.03, half: bar.half.start, top: bar.top - 0.03 },
        { at: Math.atan(bar.tip), half: bar.half.end, top: bar.top },
      ],
      bottom: body - 0.03,
      crown: bar.crown,
      round: bar.round,
    });

  // Edge base: two Π bodies standing on a dish that runs under the gear.
  const bracketBody = black(EDGE_CHART, bracketSketch());
  const post = radialPrism(
    outline(EDGE_CHART, { corners: [[0.12, 0.383, 0.004], [0.12, 0.405, 0.004], [-0.12, 0.405, 0.004], [-0.12, 0.383, 0.004]], bulges: [0, 0, 0, 0] }),
    { r0: dish.r0 + 0.004, r1: floor + 0.02, round: 0.002 },
  );
  const dishBody = radialPrism(disc(EDGE_CHART, dish.reach), { r0: dish.r0, r1: dish.r1, round: 0.006 });

  return {
    centre: { black: [black(FACE_CHART, centreSketch())], inner: 1, tiles: [{ mesh: tile(FACE_CHART, centreSketch(), 'centre'), face: 'F' }] },
    corner: {
      black: [black(CORNER_CHART, cornerSketch()), ball(scale(corner, apex.dist), apex.radius, 56), armUF, armFR, rotateMesh(armFR, THIRD_TURN_UFR)],
      inner: 1,
      tiles: [{ mesh: crossF, face: 'F' }, { mesh: crossR, face: 'R' }, { mesh: crossU, face: 'U' }],
    },
    base: {
      black: [bracketBody, rotateMesh(bracketBody, HALF_TURN_UF), post, rotateMesh(post, HALF_TURN_UF), dishBody],
      inner: 5,
      tiles: [{ mesh: bracketF, face: 'F' }, { mesh: rotateMesh(bracketF, HALF_TURN_UF), face: 'U' }],
    },
    cog: {
      black: [black(EDGE_CHART, cogSketch()), ball(scale(EDGE_CHART.n, hub.dist), hub.radius, 48), barSide(1), barSide(-1)],
      inner: 1,
      tiles: [{ mesh: crownF, face: 'F' }, { mesh: rotateMesh(crownF, HALF_TURN_UF), face: 'U' }],
    },
  };
}

const partKey = (p: Gear3Piece): PartKey => (p.kind === 'edge' ? 'base' : p.kind);
const KEYS: readonly PartKey[] = ['centre', 'corner', 'base', 'cog'];

/** Exact world-space solids of the solved ball: the black bodies (used by the overlap tests). */
export function buildBallSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  const protos = buildBallParts();
  const solid = Object.fromEntries(
    KEYS.map((k) => [k, keep(wasm.Manifold.union(protos[k].black.map((m) => keep(toManifold(wasm, m)))))]),
  ) as Record<PartKey, Manifold>;
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);
  const parts = model.pieces.map((p) => {
    const home = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    if (p.kind === 'edge') cogs[p.edgeIndex] = keep(solid.cog.transform(home));
    return keep(solid[partKey(p)].transform(home));
  });
  const outer = BALL.apex.dist + BALL.apex.radius;
  const envelope: ShapeEnvelope = { solid: keep(wasm.Manifold.sphere(outer, 64)), faces: [], curvedZones: [], coreRadius: BALL.core, outerRadius: outer };
  return { parts, cogs, core: keep(toManifold(wasm, ball([0, 0, 0], BALL.core, 96))), envelope };
}

/** World-space solids of the coloured tiles of the solved ball, per piece and per gear. */
export function buildBallTileSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): { parts: Manifold[][]; cogs: (Manifold[] | null)[] } {
  const protos = buildBallParts();
  const solid = Object.fromEntries(KEYS.map((k) => [k, protos[k].tiles.map((t) => keep(toManifold(wasm, t.mesh)))])) as Record<PartKey, Manifold[]>;
  const cogs: (Manifold[] | null)[] = new Array(model.edges.length).fill(null);
  const parts = model.pieces.map((p) => {
    const home = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    if (p.kind === 'edge') cogs[p.edgeIndex] = solid.cog.map((s) => keep(s.transform(home)));
    return solid[partKey(p)].map((s) => keep(s.transform(home)));
  });
  return { parts, cogs };
}

/** Colour of the tile on side `side` of a prototype part once the part stands in the piece's home place. */
function tileColor(piece: Gear3Piece, side: Face): string {
  const normal: Partial<Record<Face, Vec3>> = { U: [0, 1, 0], F: [0, 0, 1], R: [1, 0, 0] };
  const d = mat3Vec(CUBE_GROUP.elements[piece.homeOri], normal[side]!);
  const axis = d.findIndex((x) => Math.abs(x) > 0.5);
  return BALL_COLORS[(['RL', 'UD', 'FB'][axis][d[axis] > 0 ? 0 : 1]) as Face];
}

/** Three.js-ready meshes: 26 pieces, 12 gears, the core and the 78 coloured tiles. */
export function buildBallGeometry(_wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  const protos = buildBallParts();
  const bodies = Object.fromEntries(
    KEYS.map((k) => {
      const body = mergeMeshes(protos[k].black);
      const all = mergeMeshes([...protos[k].black, ...protos[k].tiles.map((t) => t.mesh)]);
      const dullIndices = protos[k].black.slice(0, protos[k].inner).reduce((n, m) => n + m.indices.length, 0);
      return [k, { body, dullIndices, pick: { positions: all.positions, indices: all.indices }, volume: protos[k].black.reduce((v, m) => v + meshVolume(m), 0) }];
    }),
  ) as Record<PartKey, Omit<PiecePartGeometry, 'stickers'>>;
  const assemble = (key: PartKey, piece: Gear3Piece): PiecePartGeometry => ({
    ...bodies[key],
    stickers: protos[key].tiles.map((t): StickerMesh => ({ ...t.mesh, color: tileColor(piece, t.face) })),
  });
  return {
    parts: model.pieces.map((p) => assemble(partKey(p), p)),
    cogs: model.edges.map((e) => assemble('cog', e)),
    core: ball([0, 0, 0], BALL.core, 96),
  };
}
