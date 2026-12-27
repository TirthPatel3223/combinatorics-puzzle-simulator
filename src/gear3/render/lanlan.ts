import type { CrossSection, Manifold, ManifoldToplevel, SimplePolygon } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize, scale } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import type { Gear3ShapeId } from '../catalog';
import { CUBE_GROUP } from '../geometry';
import type { Gear3Model, Gear3Piece } from '../model';
import { outline } from './ball';
import { type Chart, type Corner, type DirLoop, type Sketch, sampleSketch, toDirections } from './ballSketch';
import { ball, mergeMeshes, meshVolume, radialPrism, rotateMesh, toManifold } from './ballSolid';
import type { Keep, ShapeEnvelope } from './envelopes';
import { LANLAN, LANLAN_SHAPES, type LanlanShape } from './lanlanShapes';
import { gearSketch } from './morphix';
import { type Gear3Geometry, type Gear3SolidSet, type PiecePartGeometry, type StickerMesh, mat4Of } from './pieces';
import { type Shell, type ShellPrism, faceReach, shellHit, shellPrism } from './shellSolid';

/**
 * The seven LanLan gear shapes (octahedron, rhombic dodecahedron, "hexadecahedron", "tetrakaidecahedron", hexagonal
 * prism, hexagonal dipyramid, tetra pyramid): one Gear Cube mechanism in seven shells.
 *
 * Every visible part is a cone from the centre over an outline on the sphere of directions, cut off by the shell, and
 * the outlines are the same for all seven. A sticker is what an outline leaves on one face of the shell, moved
 * inwards by the black border and rounded. Every turn is about an axis through the centre, so two parts can only touch
 * if their outlines do (`tools/gear-lanlan/clearance.py`).
 */

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);
/** The planes the sketches are drawn on. Edge UF: x to the U side, y toward the corner UFL. Corner UFR: y toward the edge UF. */
const EDGE_CHART: Chart = { ex: [0, S2, -S2], ey: [-1, 0, 0], n: [0, S2, S2] };
const FACE_CHART: Chart = { ex: [1, 0, 0], ey: [0, 1, 0], n: [0, 0, 1] };
const CORNER_CHART: Chart = { ex: [0, S2, -S2], ey: [-2 * S6, S6, S6], n: [S3, S3, S3] };
/** The same half a turn about the hub. */
const EDGE_BACK: Chart = { ex: [0, -S2, S2], ey: [1, 0, 0], n: [0, S2, S2] };

const IDENT: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function cornerSketch(k = LANLAN.corner): Sketch {
  const half: Corner[] = [[k.ex, k.ey, k.er], [k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.tx, k.ty, k.tr]];
  const third: Corner[] = [
    [k.v * Math.cos(Math.PI / 6), k.v * Math.sin(Math.PI / 6), k.vr],
    ...half,
    ...half.map(([x, y, r]): Corner => [-x, y, r]).reverse(),
  ];
  const turned = (a: number): Corner[] => third.map(([x, y, r]): Corner => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y, r]);
  const thirds = [0, 1, 2].map((i) => (2 * Math.PI * i) / 3);
  return { corners: thirds.flatMap(turned), bulges: thirds.flatMap(() => [0, 0, 0, k.sb, 0, 0, 0, k.sb, 0, 0, 0]) };
}

function blockSketch({ h, r, b } = LANLAN.block): Sketch {
  return { corners: [[h, -h, r], [h, h, r], [-h, h, r], [-h, -h, r]], bulges: [b, b, b, b] };
}

/** The bracket on the U side of the edge UF. */
function bracketSketch(k = LANLAN.base): Sketch {
  const up: Corner[] = [[k.dx, k.dy, k.dr], [k.cx, k.cy, k.cr], [k.bx, k.by, k.br], [k.ax, k.ay, k.ar]];
  return { corners: [...up.map(([x, y, r]): Corner => [x, -y, r]).reverse(), ...up], bulges: [0, 0, 0, 0, 0, 0, 0, -k.ab] };
}

type PartKey = 'corner' | 'centre' | 'base' | 'gear';
interface Outline {
  readonly chart: Chart;
  readonly sketch: Sketch;
}
const OUTLINES: Readonly<Record<PartKey, readonly Outline[]>> = {
  corner: [{ chart: CORNER_CHART, sketch: cornerSketch() }],
  centre: [{ chart: FACE_CHART, sketch: blockSketch() }],
  base: [{ chart: EDGE_CHART, sketch: bracketSketch() }, { chart: EDGE_BACK, sketch: bracketSketch() }],
  gear: [{ chart: EDGE_CHART, sketch: gearSketch(LANLAN.gear) }],
};
/** The cube place of every prototype. */
const HOME: Readonly<Record<PartKey, Vec3>> = { corner: [1, 1, 1], centre: [0, 0, 1], base: [0, 1, 1], gear: [0, 1, 1] };

const turnChart = (m: Mat3, c: Chart): Chart => ({ ex: mat3Vec(m, c.ex), ey: mat3Vec(m, c.ey), n: mat3Vec(m, c.n) });
const same = (a: Vec3, b: Vec3, e = 1e-6): boolean => a.every((x, i) => Math.abs(x - b[i]) < e);

export function lanlanShape(id: Gear3ShapeId): LanlanShape {
  const s = LANLAN_SHAPES[id];
  if (!s) throw new Error(`${id} is not a LanLan gear shape`);
  return s;
}

/** The shell in model units. */
export function lanlanShell(s: LanlanShape): Shell {
  const k = LANLAN.scale;
  return {
    sharp: LANLAN.sharp,
    faces: s.faces.map(({ n, d, dome }) => ({ n, d: d * k, dome: dome && { ...dome, k: dome.k / k, kw: (dome.kw ?? 0) / k, q: dome.q / k ** 3 } })),
  };
}

/** Which face a rotation of the cube carries every face to, or null if it does not leave the shell as it is. */
function faceMap(s: LanlanShape, m: Mat3): number[] | null {
  const map = s.faces.map((f) => {
    const n = mat3Vec(m, f.n);
    const along = f.dome?.along && mat3Vec(m, f.dome.along);
    return s.faces.findIndex(
      (g) => same(g.n, n) && Math.abs(g.d - f.d) < 1e-9 && !g.dome === !f.dome && (!along || Math.abs(Math.abs(dot(g.dome!.along!, along)) - 1) < 1e-6),
    );
  });
  return map.includes(-1) ? null : map;
}

/** A polygon on a chart as an outline whose long edges are sampled and whose outer corners have at least the radius `r`. */
function loopOf(chart: Chart, raw: SimplePolygon, r: number): DirLoop {
  const poly: SimplePolygon = [];
  for (const p of raw) {
    // Points closer together than this only make slivers.
    const crowds = (q: readonly number[] | undefined): boolean => !!q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.0012;
    if (!crowds(poly[poly.length - 1]) && !(poly.length > 2 && crowds(poly[0]))) poly.push(p);
  }
  const pts: { x: number; y: number; r: number }[] = [];
  poly.forEach(([x, y], i) => {
    const [u, v] = poly[(i + 1) % poly.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 0.03));
    // Seen from the centre the same radius looks smaller away from the middle of the chart.
    for (let s = 0; s < steps; s++) pts.push({ x: x + ((u - x) * s) / steps, y: y + ((v - y) * s) / steps, r: (0.95 * r) / (1 + x * x + y * y) });
  });
  return toDirections(chart, pts);
}

interface Placed {
  /** Closed shells of the black plastic (they overlap: together they are one solid). */
  readonly black: readonly ShellPrism[];
  /** Stickers with the face of the shell they lie on. */
  readonly stickers: readonly { mesh: BodyData; face: number }[];
}

/** Builds parts in their solved places; places that a symmetry of the shell joins share one set of meshes. */
class LanlanBuilder {
  readonly shell: Shell;
  readonly smallest: number;
  private readonly symmetries: readonly { m: Mat3; map: readonly number[] }[];
  private readonly regions = new Map<number, { chart: Chart; region: CrossSection }>();
  private readonly built = new Map<string, Placed>();

  constructor(
    private readonly wasm: ManifoldToplevel,
    private readonly keep: Keep,
    readonly shape: LanlanShape,
  ) {
    this.shell = lanlanShell(shape);
    this.smallest = Math.min(...this.shell.faces.map((f) => f.d));
    this.symmetries = CUBE_GROUP.elements.flatMap((m) => {
      const map = faceMap(shape, m);
      return map ? [{ m, map }] : [];
    });
  }

  /** The part of `key` at the cube place `at`: meshes in some symmetric place, the turn that brings them here, and the faces. */
  place(key: PartKey, at: Vec3): { id: string; part: Placed; turn: Mat3; map: readonly number[] } {
    for (const { m, map } of this.symmetries) {
      const from = mat3Vec(mat3Transpose(m), at).map(Math.round);
      const id = `${key}:${from.join()}`;
      const part = this.built.get(id);
      if (part) return { id, part, turn: m, map };
    }
    const id = `${key}:${at.join()}`;
    const part = this.build(key, at);
    this.built.set(id, part);
    return { id, part, turn: IDENT, map: this.shape.faces.map((_, i) => i) };
  }

  private build(key: PartKey, at: Vec3): Placed {
    const m = CUBE_GROUP.elements.find((q) => same(mat3Vec(q, HOME[key]), at))!;
    const { trim, bodyRound, dish } = LANLAN;
    const floor = LANLAN.floor * this.smallest;
    const black = OUTLINES[key].map(({ chart, sketch }) =>
      shellPrism(this.trimmed(turnChart(m, chart), sketch, trim, bodyRound), this.shell, { floor, lift: 0, round: bodyRound, steps: 5 }),
    );
    if (key === 'base') {
      const hub = turnChart(m, EDGE_CHART);
      const [r0, r1] = [dish.r0 * this.smallest, dish.r1 * this.smallest];
      const plain = (mesh: BodyData): ShellPrism => ({ mesh, wallIndices: mesh.indices.length });
      const disc = toDirections(
        hub,
        Array.from({ length: 96 }, (_, i) => ({ x: dish.reach * Math.cos((i * Math.PI) / 48), y: dish.reach * Math.sin((i * Math.PI) / 48), r: dish.reach })),
      );
      black.push(plain(radialPrism(disc, { r0, r1, round: 0.006 })));
      // A post joins each bracket to the dish that carries the gear.
      for (const s of [1, -1]) {
        const corners: Corner[] = [[s * 0.372 + 0.016, -0.07, 0.004], [s * 0.372 + 0.016, 0.07, 0.004], [s * 0.372 - 0.016, 0.07, 0.004], [s * 0.372 - 0.016, -0.07, 0.004]];
        black.push(plain(radialPrism(outline(hub, { corners, bulges: [0, 0, 0, 0] }), { r0: r0 + 0.004, r1: floor + 0.02, round: 0.002 })));
      }
    }
    const stickers = OUTLINES[key].flatMap(({ chart, sketch }) => {
      const pts = sampleSketch(sketch);
      const loop = toDirections(turnChart(m, chart), pts).dirs;
      return this.shape.faces.flatMap((_, face) => this.stickersOn(face, loop, key).map((l) => ({ face, mesh: this.vinyl(l) })));
    });
    return { black, stickers };
  }

  /** An outline moved inwards by `by`, with no outer corner tighter than `round`. */
  private trimmed(chart: Chart, sketch: Sketch, by: number, round: number): DirLoop {
    const { keep } = this;
    const full = keep(new this.wasm.CrossSection([sampleSketch(sketch).map(({ x, y }): [number, number] => [x, y])], 'NonZero'));
    const small = keep(keep(keep(full.offset(-(by + round), 'Round', 2, 64)).offset(round, 'Round', 2, 64)).simplify(4e-5));
    const [poly] = small.toPolygons();
    return loopOf(chart, poly, round);
  }

  private vinyl(loop: DirLoop): BodyData {
    const { lift, round } = LANLAN.sticker;
    return shellPrism(loop, this.shell, { depth: 0.005, lift, round, steps: 3 }).mesh;
  }

  /** The part of the sphere a face owns, drawn on the tangent plane in its middle. */
  private region(i: number): { chart: Chart; region: CrossSection } {
    const known = this.regions.get(i);
    if (known) return known;
    const { n } = this.shell.faces[i];
    const ex = normalize(cross([0.123, 1, 0.321], n));
    const chart: Chart = { ex, ey: cross(n, ex), n };
    const owns = (d: Vec3): boolean => shellHit(this.shell, d).r >= faceReach(this.shell.faces[i], d) - 1e-9;
    const toward = (a: number, t: number): Vec3 =>
      normalize(add(n, add(scale(chart.ex, t * Math.cos(a)), scale(chart.ey, t * Math.sin(a)))));
    const edge = (a: number): number => {
      let [lo, hi] = [0, 6];
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (owns(toward(a, mid))) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    // Close to the corners the samples are packed tighter, so that flat faces keep sharp corners.
    let angles = Array.from({ length: 180 }, (_, k) => (k * Math.PI) / 90);
    for (let pass = 0; pass < 9; pass++) {
      const more: number[] = [];
      const at = angles.map((a) => [edge(a) * Math.cos(a), edge(a) * Math.sin(a)]);
      angles.forEach((a, k) => {
        const [p, q] = [at[k], at[(k + 1) % at.length]];
        const mid = a + ((((angles[(k + 1) % angles.length] - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / 2;
        const r = edge(mid);
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const off = Math.abs((q[0] - p[0]) * (r * Math.sin(mid) - p[1]) - (q[1] - p[1]) * (r * Math.cos(mid) - p[0])) / Math.max(l, 1e-9);
        if (off > 2e-4) more.push(mid);
      });
      if (more.length === 0) break;
      angles = [...angles, ...more].sort((a, b) => a - b);
    }
    const poly = angles.map((a): [number, number] => [edge(a) * Math.cos(a), edge(a) * Math.sin(a)]);
    const out = { chart, region: this.keep(new this.wasm.CrossSection([poly], 'Positive')) };
    this.regions.set(i, out);
    return out;
  }

  /** What an outline leaves on one face: clipped to the face, moved inwards by the border, corners rounded. */
  private stickersOn(face: number, dirs: readonly Vec3[], key: PartKey): DirLoop[] {
    const { rim, crease, round, bareHorns, faces } = this.shape;
    const { n, d } = faces[face];
    if (bareHorns && key === 'corner' && Math.max(...n.map(Math.abs)) > 0.99) return [];
    // Only the part in front of the face's horizon can be drawn on its tangent plane.
    const front: Vec3[] = [];
    dirs.forEach((a, i) => {
      const b = dirs[(i + 1) % dirs.length];
      const [p, q] = [dot(a, n) - 0.12, dot(b, n) - 0.12];
      if (p > 0) front.push(a);
      if (p > 0 !== q > 0) front.push(add(a, scale(add(b, scale(a, -1)), p / (p - q))));
    });
    if (front.length < 3) return [];
    const { chart, region } = this.region(face);
    const flat = front.map((u): [number, number] => [dot(u, chart.ex) / dot(u, n), dot(u, chart.ey) / dot(u, n)]);
    const keep = this.keep;
    const inner = keep(region.offset((rim - crease) / d, 'Miter', 4));
    const part = keep(keep(new this.wasm.CrossSection([flat], 'NonZero')).intersect(inner));
    if (part.isEmpty()) return [];
    const opened = (r: number): CrossSection => {
      const small = keep(part.offset(-(rim + r) / d, 'Round', 2, 64));
      return keep(keep(small.offset(r / d, 'Round', 2, 64)).simplify(4e-5));
    };
    const pieces = (c: CrossSection): CrossSection[] => c.decompose().map((q) => keep(q)).filter((q) => q.area() * d * d > 0.0004);
    // Rounding must not pinch a narrow neck almost in two: round less there, and cut a neck that is thinner than the
    // rolled edges need.
    const slim = LANLAN.sticker.round * 1.1;
    let r = round;
    let done = pieces(opened(r));
    const pinched = (): boolean => done.some((q) => pieces(keep(q.offset(-slim / d, 'Round', 2, 64))).length !== 1);
    while (pinched() && r > 0.5 * round) done = pieces(opened((r *= 0.8)));
    if (pinched()) {
      done = done.flatMap((q) => pieces(keep(q.offset(-1.15 * slim / d, 'Round', 2, 64)))).map((q) => keep(keep(q.offset(slim / d, 'Round', 2, 64)).simplify(4e-5)));
    }
    return done.filter((c) => c.area() * d * d > 0.0008).map((c) => loopOf(chart, c.toPolygons()[0], Math.min(r, slim) / d));
  }
}

const FRAME: Readonly<Record<Gear3Piece['kind'], { home: Vec3; key: PartKey }>> = {
  corner: { home: HOME.corner, key: 'corner' },
  centre: { home: HOME.centre, key: 'centre' },
  edge: { home: HOME.base, key: 'base' },
};

function whereIs(piece: Gear3Piece): Vec3 {
  return mat3Vec(CUBE_GROUP.elements[piece.homeOri], FRAME[piece.kind].home).map(Math.round) as unknown as Vec3;
}

function coreOf(b: LanlanBuilder): number {
  return LANLAN.core * b.smallest;
}

/** Exact world-space solids of the solved puzzle: the black bodies (used by the overlap tests). */
export function buildLanlanSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  const b = new LanlanBuilder(wasm, keep, lanlanShape(model.spec.shape));
  const solids = new Map<string, Manifold>();
  const place = (key: PartKey, at: Vec3): Manifold => {
    const { id, part, turn } = b.place(key, at);
    let s = solids.get(id);
    if (!s) solids.set(id, (s = keep(wasm.Manifold.union(part.black.map(({ mesh }) => keep(toManifold(wasm, mesh)))))));
    return keep(s.transform(mat4Of(turn)));
  };
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);
  const parts = model.pieces.map((p) => {
    const at = whereIs(p);
    if (p.kind === 'edge') cogs[p.edgeIndex] = place('gear', at);
    return place(FRAME[p.kind].key, at);
  });
  const outer = lanlanReach(model.spec.shape);
  const envelope: ShapeEnvelope = { solid: keep(wasm.Manifold.sphere(outer, 64)), faces: [], curvedZones: [], coreRadius: coreOf(b), outerRadius: outer };
  return { parts, cogs, core: keep(toManifold(wasm, ball([0, 0, 0], coreOf(b), 96))), envelope };
}

/** The farthest point of a shell from the centre, in model units. */
export function lanlanReach(id: Gear3ShapeId): number {
  const shell = lanlanShell(lanlanShape(id));
  let far = 0;
  for (let i = 0; i < 4000; i++) {
    const y = 1 - (2 * i + 1) / 4000;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const s = Math.sqrt(1 - y * y);
    far = Math.max(far, shellHit(shell, [s * Math.cos(a), y, s * Math.sin(a)]).r);
  }
  return far;
}

/** World-space solids of the stickers of the solved puzzle, per piece and per gear. */
export function buildLanlanStickerSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): { parts: Manifold[][]; cogs: Manifold[][] } {
  const b = new LanlanBuilder(wasm, keep, lanlanShape(model.spec.shape));
  const place = (key: PartKey, at: Vec3): Manifold[] => {
    const { part, turn } = b.place(key, at);
    return part.stickers.map((s) => keep(toManifold(wasm, rotateMesh(s.mesh, turn))));
  };
  const cogs: Manifold[][] = [];
  const parts = model.pieces.map((p) => {
    if (p.kind === 'edge') cogs[p.edgeIndex] = place('gear', whereIs(p));
    return place(FRAME[p.kind].key, whereIs(p));
  });
  return { parts, cogs };
}

/** Three.js-ready meshes: 26 pieces, 12 gears, the core and the stickers. */
export function buildLanlanGeometry(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3Geometry {
  const shape = lanlanShape(model.spec.shape);
  const b = new LanlanBuilder(wasm, keep, shape);
  type Shape = Omit<PiecePartGeometry, 'stickers'> & { stickers: readonly { mesh: BodyData; face: number }[] };
  const cache = new Map<string, Shape>();
  /** A part in the piece's own frame; pieces that look alike share their meshes. */
  const assemble = (piece: Gear3Piece, key: PartKey): PiecePartGeometry => {
    const { id: name, part, turn, map } = b.place(key, whereIs(piece));
    const local = mat3Mul(mat3Transpose(CUBE_GROUP.elements[piece.homeOri]), turn);
    const id = `${name}|${local.map(Math.round).join()}`;
    let s = cache.get(id);
    if (!s) {
      const { black, stickers } = part;
      const spin = local.every((x, i) => Math.abs(x - IDENT[i]) < 1e-9) ? (m: BodyData): BodyData => m : (m: BodyData): BodyData => rotateMesh(m, local);
      // Walls and floors first: they are drawn dull, so the gaps between the pieces stay dark.
      const merged = mergeMeshes(black.map((q) => q.mesh));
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
      for (const list of [...walls, ...tops]) {
        indices.set(list, to);
        to += list.length;
      }
      const body = spin({ ...merged, indices });
      const tiles = stickers.map((t) => ({ mesh: spin(t.mesh), face: t.face }));
      const all = mergeMeshes([body, ...tiles.map((t) => t.mesh)]);
      s = {
        body,
        dullIndices: walls.reduce((n, w) => n + w.length, 0),
        pick: { positions: all.positions, indices: all.indices },
        volume: black.reduce((v, q) => v + meshVolume(q.mesh), 0),
        stickers: tiles,
      };
      cache.set(id, s);
    }
    return { ...s, stickers: s.stickers.map((t): StickerMesh => ({ ...t.mesh, color: shape.faces[map[t.face]].color })) };
  };
  return {
    parts: model.pieces.map((p) => assemble(p, FRAME[p.kind].key)),
    cogs: model.edges.map((e) => assemble(e, 'gear')),
    core: ball([0, 0, 0], coreOf(b), 96),
  };
}
