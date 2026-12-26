import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import { CUBE_GROUP } from '../geometry';
import type { Gear3Model, Gear3Piece } from '../model';
import { outline } from './ball';
import { type Chart, type Corner, type Sketch, toDirections } from './ballSketch';
import { ball, mergeMeshes, meshVolume, radialPrism, rotateMesh, toManifold } from './ballSolid';
import type { Keep, ShapeEnvelope } from './envelopes';
import { type PillowSpec, TETRA_FACES, pillowPrism, pillowRadius, trimLoops } from './morphixSolid';
import { type Gear3Geometry, type Gear3SolidSet, type PiecePartGeometry, type StickerMesh, mat4Of } from './pieces';

/**
 * Gear Mastermorphix (Oskar van Deventer; Meffert's 2012, also sold by LanLan): the Gear Cube mechanism inside a
 * pillowed tetrahedron, 82.5 mm high, in black plastic with 64 vinyl stickers in four colours.
 *
 * Four cube corners are the big rounded tips (UFR, UBL, DFL, DBR), the other four are the triangular nine-tooth plates
 * in the middle of the coloured faces. The twelve gears lie whole on one face each, and every cube centre is a square
 * block across an edge of the tetrahedron.
 *
 * The pillow surface and all outlines were fitted together to six photographs (`tools/gear-mastermorphix/`), then the
 * tip and the gear were moved by up to about 1 mm so that the whole train turns with about 0.3 mm to spare
 * (`clearance.py`). See docs/gear-mastermorphix.md. Every part is a radial prism about the centre and every turn is
 * about an axis through the centre, so two parts can only touch if their outlines on the sphere do.
 */
export const MORPHIX = {
  pillow: { cap: 1.2691, blend: 1.935, c: [-0.37691, 0.04837, 0.74897, 0.14193, 0.00176], scale: 1.8809 } as PillowSpec,
  /** Radius of the matte core, and of the floor of the black bodies. */
  core: 0.86,
  floor: 0.925,
  bodyRound: 0.013,
  /** Black border around every sticker (angle). */
  rim: 0.02,
  /** Vinyl stickers: how far they stand out and their softened edge. */
  sticker: { lift: 0.008, round: 0.006 },
  /** Dish of the edge base under its gear (under 22.5 deg: hubs pass 45 deg apart); posts join it to the two brackets. */
  dish: { reach: 0.404, r0: 0.866, r1: 0.905 },
  /** Gear, in polar form about its hub: tooth tip and root (radius, half-angle, rounding), bulges of tip and root. */
  gear: { tipR: 0.272, tipA: 0.1495, tr: 0.038, rootR: 0.1897, rootA: 0.2246, rr: 0.008, tb: 0.0476 },
  /** Plate: middle tooth (t, b), corner teeth (c valley, d, e), the notch between two corner teeth (v), side bulge. */
  plate: {
    tx: 0.0334, ty: 0.366, tr: 0.028, bx: 0.0604, by: 0.2429, br: 0.0107, cx: 0.2558, cy: 0.2347, cr: 0.0103,
    dx: 0.306, dy: 0.3752, dr: 0.024, ex: 0.3535, ey: 0.3323, er: 0.024, v: 0.4082, vr: 0.0089, sb: 0.008,
  },
  /** Triangle on a centre block: right angle (-a, a), sharp corners (u, v) and (-v, -u), leg and long-side bulge. */
  tri: { a: 0.1816, ar: 0.057, u: 0.1019, v: 0.1956, ur: 0.0083, lb: 0.0792, hb: 0.0045 },
  /** C-shaped sticker beside a gear: legs (b, c) and (f, g), slot (d, e), long side (a, h) hollowed round the gear. */
  bracket: {
    ax: 0.3027, ay: 0.2111, ar: 0.0404, bx: 0.612, by: 0.2346, br: 0.0598, cx: 0.5657, cy: 0.1192, cr: 0.06,
    dx: 0.4104, dy: 0.0676, dr: 0.008, ex: 0.3988, ey: -0.052, er: 0.008, fx: 0.5787, fy: -0.0728, fr: 0.0597,
    gx: 0.5276, gy: -0.2053, gr: 0.06, hx: 0.2585, hy: -0.2127, hr: 0.0298, ab: 0.3461,
  },
  /** Tip sticker: middle tooth (t, b), valley c, horn (d, e), shoulder f, bulge of the round outer side. */
  tip: {
    tx: 0.05, ty: 0.373, tr: 0.036, bx: 0.0572, by: 0.3068, br: 0.008, cx: 0.1908, cy: 0.2939, cr: 0.008,
    dx: 0.2509, dy: 0.3401, dr: 0.008, ex: 0.3506, ey: 0.3654, er: 0.0129, fx: 0.1585, fy: 0.1859, fr: 0.0378, outer: 0.3805,
  },
  /** Black notch of a tip across each edge of the tetrahedron, between the horns of two stickers. */
  notch: { at: 0.417, r: 0.012 },
  /** Black square block of a centre: half-size, corner radius and a hair of outward bow. */
  block: { h: 0.229, r: 0.03, b: 0.01 },
};

/** Sticker colours of the faces UFL, DFR, UBR, DBL: around the UFR tip they run yellow, red, blue counter-clockwise. */
export const MORPHIX_COLORS: readonly string[] = ['#f7d417', '#d5152b', '#1f62d8', '#12a03f'];

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);
/** The planes the sketches are drawn on. Edge UF: x to the U side, y toward the plate UFL. Tip and plate: y toward the edge UF. */
const EDGE_CHART: Chart = { ex: [0, S2, -S2], ey: [-1, 0, 0], n: [0, S2, S2] };
const FACE_CHART: Chart = { ex: [1, 0, 0], ey: [0, 1, 0], n: [0, 0, 1] };
const TIP_CHART: Chart = { ex: [0, S2, -S2], ey: [-2 * S6, S6, S6], n: [S3, S3, S3] };
const PLATE_CHART: Chart = { ex: [0, -S2, S2], ey: [2 * S6, S6, S6], n: [-S3, S3, S3] };

const IDENT: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** 120° about the UFR tip, F -> R -> U -> F: takes the UFL face to DFR, DFR to UBR and UBR to UFL. */
const THIRD_TURN: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
/** 180° about F: swaps the faces UFL and DFR. */
const HALF_TURN_F: Mat3 = [-1, 0, 0, 0, -1, 0, 0, 0, 1];

// ---------------------------------------------------------------------------------------------- the sketches

const mirrored = (half: readonly Corner[]): Corner[] => half.map(([x, y, r]): Corner => [-x, y, r]).reverse();
const turned = (list: readonly Corner[], a: number): Corner[] =>
  list.map(([x, y, r]): Corner => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y, r]);
const THIRDS = [0, 1, 2].map((i) => (2 * Math.PI * i) / 3);

/** Six equal teeth; a valley faces the plate and one faces the tip. */
export function gearSketch(k = MORPHIX.gear): Sketch {
  const corners: Corner[] = [];
  const bulges: number[] = [];
  const at = (rho: number, t: number, r: number): Corner => [rho * Math.cos(t), rho * Math.sin(t), r];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    corners.push(at(k.rootR, a - k.rootA, k.rr), at(k.tipR, a - k.tipA, k.tr), at(k.tipR, a + k.tipA, k.tr), at(k.rootR, a + k.rootA, k.rr));
    bulges.push(0, k.tb, 0, Math.tan((Math.PI / 3 - 2 * k.rootA) / 4));
  }
  return { corners, bulges };
}

export function plateSketch(k = MORPHIX.plate): Sketch {
  const half: Corner[] = [[k.ex, k.ey, k.er], [k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.tx, k.ty, k.tr]];
  const third: Corner[] = [[k.v * Math.cos(Math.PI / 6), k.v * Math.sin(Math.PI / 6), k.vr], ...half, ...mirrored(half)];
  return { corners: THIRDS.flatMap((a) => turned(third, a)), bulges: THIRDS.flatMap(() => [0, 0, 0, k.sb, 0, 0, 0, k.sb, 0, 0, 0]) };
}

export function triangleSketch(k = MORPHIX.tri): Sketch {
  return { corners: [[k.u, k.v, k.ur], [-k.a, k.a, k.ar], [-k.v, -k.u, k.ur]], bulges: [k.lb, k.lb, k.hb] };
}

/** The C on the U side of the edge UF (`side` 1) or its mirror image on the F side (-1). */
export function bracketSketch(side: 1 | -1, k = MORPHIX.bracket): Sketch {
  const corners: Corner[] = [
    [k.hx, k.hy, k.hr], [k.gx, k.gy, k.gr], [k.fx, k.fy, k.fr], [k.ex, k.ey, k.er],
    [k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.ax, k.ay, k.ar],
  ];
  if (side > 0) return { corners, bulges: [0, 0, 0, 0, 0, 0, 0, -k.ab] };
  return { corners: mirrored(corners), bulges: [0, 0, 0, 0, 0, 0, 0, -k.ab] };
}

function tipTeeth(k = MORPHIX.tip): Corner[] {
  const half: Corner[] = [[k.ex, k.ey, k.er], [k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.tx, k.ty, k.tr]];
  return [...half, ...mirrored(half)];
}

export function tipSketch(k = MORPHIX.tip): Sketch {
  return { corners: [[k.fx, k.fy, k.fr], ...tipTeeth(k), [-k.fx, k.fy, k.fr]], bulges: [...new Array<number>(11).fill(0), k.outer] };
}

/** The black tip: the teeth of its three stickers, joined by a notch across each edge of the tetrahedron. */
export function tipBodySketch({ at, r } = MORPHIX.notch): Sketch {
  const third: Corner[] = [...tipTeeth(), [-at * Math.sin(Math.PI / 3), at / 2, r]];
  return { corners: THIRDS.flatMap((a) => turned(third, a)), bulges: new Array<number>(33).fill(0) };
}

function blockSketch({ h, r, b } = MORPHIX.block): Sketch {
  return { corners: [[h, -h, r], [h, h, r], [-h, h, r], [-h, -h, r]], bulges: [b, b, b, b] };
}

// ------------------------------------------------------------------------------------------------- the parts

type PartKey = 'tip' | 'plate' | 'centre' | 'base' | 'gear';

interface Part {
  /** Closed shells of the black plastic (they overlap: together they are one solid). */
  readonly black: readonly { mesh: BodyData; wallIndices: number }[];
  /** Stickers with the coloured face (index into TETRA_FACES) they lie on. */
  readonly stickers: readonly { mesh: BodyData; face: number }[];
}

/** The parts in their prototype places: tip UFR, plate UFL, centre F, base and gear of the UF edge. */
export function buildMorphixParts(): Record<PartKey, Part> {
  const { pillow, floor, bodyRound, rim, sticker, dish } = MORPHIX;
  const body = (chart: Chart, sketch: Sketch, grow = rim) => pillowPrism(trimLoops(chart, outline(chart, sketch, grow), 0.01), pillow, { floor, lift: 0, round: bodyRound, steps: 5 });
  const vinyl = (chart: Chart, sketch: Sketch): BodyData =>
    pillowPrism(outline(chart, sketch), pillow, { depth: 0.006, lift: sticker.lift, round: sticker.round, steps: 3 }).mesh;
  const plain = (mesh: BodyData) => ({ mesh, wallIndices: mesh.indices.length });

  const tip = vinyl(TIP_CHART, tipSketch());
  const tip2 = rotateMesh(tip, THIRD_TURN);
  const tri = vinyl(FACE_CHART, triangleSketch());
  const disc = toDirections(
    EDGE_CHART,
    Array.from({ length: 96 }, (_, i) => ({ x: dish.reach * Math.cos((i * Math.PI) / 48), y: dish.reach * Math.sin((i * Math.PI) / 48), r: dish.reach })),
  );
  const post = (s: 1 | -1): BodyData =>
    radialPrism(
      outline(EDGE_CHART, {
        corners: [[s * 0.372 + 0.018, -0.07, 0.004], [s * 0.372 + 0.018, 0.07, 0.004], [s * 0.372 - 0.018, 0.07, 0.004], [s * 0.372 - 0.018, -0.07, 0.004]],
        bulges: [0, 0, 0, 0],
      }),
      { r0: dish.r0 + 0.004, r1: floor + 0.02, round: 0.002 },
    );

  return {
    tip: { black: [body(TIP_CHART, tipBodySketch())], stickers: [{ mesh: tip, face: 0 }, { mesh: tip2, face: 1 }, { mesh: rotateMesh(tip2, THIRD_TURN), face: 2 }] },
    plate: { black: [body(PLATE_CHART, plateSketch())], stickers: [{ mesh: vinyl(PLATE_CHART, plateSketch()), face: 0 }] },
    centre: { black: [body(FACE_CHART, blockSketch(), 0)], stickers: [{ mesh: tri, face: 0 }, { mesh: rotateMesh(tri, HALF_TURN_F), face: 1 }] },
    base: {
      black: [
        body(EDGE_CHART, bracketSketch(1)),
        body(EDGE_CHART, bracketSketch(-1)),
        plain(radialPrism(disc, { r0: dish.r0, r1: dish.r1, round: 0.006 })),
        plain(post(1)),
        plain(post(-1)),
      ],
      stickers: [{ mesh: vinyl(EDGE_CHART, bracketSketch(1)), face: 0 }, { mesh: vinyl(EDGE_CHART, bracketSketch(-1)), face: 0 }],
    },
    gear: { black: [body(EDGE_CHART, gearSketch())], stickers: [{ mesh: vinyl(EDGE_CHART, gearSketch()), face: 0 }] },
  };
}

/** The 12 rotations of the tetrahedron. */
const TETRA_GROUP: readonly Mat3[] = CUBE_GROUP.elements.filter((m) => {
  const [x, y, z] = mat3Vec(m, TETRA_FACES[0]);
  return x * y * z < 0;
});

const HOME: Readonly<Record<PartKey, Vec3>> = { tip: [1, 1, 1], plate: [-1, 1, 1], centre: [0, 0, 1], base: [0, 1, 1], gear: [0, 1, 1] };
/** The model keeps every mesh in the frame of the piece kind's own prototype: corner UFR, centre F, edge UF. */
const FRAME: Readonly<Record<Gear3Piece['kind'], Vec3>> = { corner: [1, 1, 1], centre: [0, 0, 1], edge: [0, 1, 1] };

/** Where a piece's part comes from: which part, and the turn that carries it from its prototype place to the solved puzzle. */
export function morphixPlace(piece: Gear3Piece): { key: PartKey; turn: Mat3 } {
  const at = mat3Vec(CUBE_GROUP.elements[piece.homeOri], FRAME[piece.kind]).map(Math.round) as unknown as Vec3;
  const key = piece.kind === 'corner' ? (at[0] * at[1] * at[2] > 0 ? 'tip' : 'plate') : piece.kind === 'edge' ? 'base' : 'centre';
  const turn = TETRA_GROUP.find((m) => mat3Vec(m, HOME[key]).every((x, i) => Math.round(x) === at[i]));
  if (!turn) throw new Error(`no place for ${piece.name}`);
  return { key, turn };
}

/** Exact world-space solids of the solved puzzle: the black bodies (used by the overlap tests). */
export function buildMorphixSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  const protos = buildMorphixParts();
  const solid = Object.fromEntries(
    Object.entries(protos).map(([k, p]) => [k, keep(wasm.Manifold.union(p.black.map(({ mesh }) => keep(toManifold(wasm, mesh)))))]),
  ) as Record<PartKey, Manifold>;
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);
  const parts = model.pieces.map((p) => {
    const { key, turn } = morphixPlace(p);
    if (p.kind === 'edge') cogs[p.edgeIndex] = keep(solid.gear.transform(mat4Of(turn)));
    return keep(solid[key].transform(mat4Of(turn)));
  });
  const outer = pillowRadius([S3, S3, S3], MORPHIX.pillow);
  const envelope: ShapeEnvelope = { solid: keep(wasm.Manifold.sphere(outer, 64)), faces: [], curvedZones: [], coreRadius: MORPHIX.core, outerRadius: outer };
  return { parts, cogs, core: keep(toManifold(wasm, ball([0, 0, 0], MORPHIX.core, 96))), envelope };
}

/** World-space solids of the stickers of the solved puzzle, per piece and per gear. */
export function buildMorphixStickerSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): { parts: Manifold[][]; cogs: Manifold[][] } {
  const protos = buildMorphixParts();
  const place = (key: PartKey, turn: Mat3): Manifold[] => protos[key].stickers.map((s) => keep(toManifold(wasm, rotateMesh(s.mesh, turn))));
  const cogs: Manifold[][] = [];
  const parts = model.pieces.map((p) => {
    const { key, turn } = morphixPlace(p);
    if (p.kind === 'edge') cogs[p.edgeIndex] = place('gear', turn);
    return place(key, turn);
  });
  return { parts, cogs };
}

/** Three.js-ready meshes: 26 pieces, 12 gears, the core and the 64 stickers. */
export function buildMorphixGeometry(_wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  const protos = buildMorphixParts();
  type Shape = Omit<PiecePartGeometry, 'stickers'> & { stickers: readonly { mesh: BodyData; face: number }[] };
  const cache = new Map<string, Shape>();
  /** The part in the piece's own frame: only a few turns occur, so most pieces share their meshes. */
  const shape = (key: PartKey, local: Mat3): Shape => {
    const id = `${key}${local.map(Math.round).join()}`;
    let s = cache.get(id);
    if (!s) {
      const { black, stickers } = protos[key];
      const spin = local.every((x, i) => Math.abs(x - IDENT[i]) < 1e-9) ? (m: BodyData): BodyData => m : (m: BodyData): BodyData => rotateMesh(m, local);
      // Walls and floors first: they are drawn dull, so the gaps between the pieces stay dark.
      const merged = mergeMeshes(black.map((b) => b.mesh));
      const walls: Uint32Array[] = [];
      const tops: Uint32Array[] = [];
      let at = 0;
      for (const { mesh, wallIndices } of black) {
        walls.push(merged.indices.subarray(at, at + wallIndices));
        tops.push(merged.indices.subarray(at + wallIndices, at + mesh.indices.length));
        at += mesh.indices.length;
      }
      const indices = new Uint32Array(at);
      let to = 0;
      for (const part of [...walls, ...tops]) {
        indices.set(part, to);
        to += part.length;
      }
      const body = spin({ ...merged, indices });
      const tiles = stickers.map((t) => ({ mesh: spin(t.mesh), face: t.face }));
      const all = mergeMeshes([body, ...tiles.map((t) => t.mesh)]);
      s = {
        body,
        dullIndices: walls.reduce((n, w) => n + w.length, 0),
        pick: { positions: all.positions, indices: all.indices },
        volume: black.reduce((v, b) => v + meshVolume(b.mesh), 0),
        stickers: tiles,
      };
      cache.set(id, s);
    }
    return s;
  };
  const assemble = (piece: Gear3Piece, gear: boolean): PiecePartGeometry => {
    const { key, turn } = morphixPlace(piece);
    const s = shape(gear ? 'gear' : key, mat3Mul(mat3Transpose(CUBE_GROUP.elements[piece.homeOri]), turn));
    const color = (face: number): string => {
      const n = normalize(mat3Vec(turn, TETRA_FACES[face]));
      return MORPHIX_COLORS[TETRA_FACES.findIndex((f) => f.every((x, i) => Math.abs(x - n[i]) < 1e-6))];
    };
    return { ...s, stickers: s.stickers.map((t): StickerMesh => ({ ...t.mesh, color: color(t.face) })) };
  };
  return {
    parts: model.pieces.map((p) => assemble(p, false)),
    cogs: model.edges.map((e) => assemble(e, true)),
    core: ball([0, 0, 0], MORPHIX.core, 96),
  };
}
