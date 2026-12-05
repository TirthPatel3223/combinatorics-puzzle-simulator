import type { CrossSection, Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import { type Mat3, type Vec3, mat3Vec } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { CUBE_GROUP, type Face, UF_FRAME } from '../geometry';
import type { Gear3Model, Gear3Piece } from '../model';
import { BALL_BRACKET, BALL_CENTRE_CORNER_R, BALL_CENTRE_HALF, BALL_CROSS, BALL_CROWN, type Pt } from './ballShapes.gen';
import { type Keep, type ShapeEnvelope, halfSpace } from './envelopes';
import {
  type Gear3Geometry,
  type Gear3SolidSet,
  type PiecePartGeometry,
  type StickerMesh,
  buildCreasedBodyData,
  gearProfilePolygon,
  mat4Of,
  radialCone,
  rawPickData,
} from './pieces';

/**
 * Meffert's Gear Ball (Oskar van Deventer, 2012): an 80 mm sphere on the Gear Cube mechanism.
 *
 * Unlike the other gear3 shape-mods (which clip the stock cube pieces by an envelope), the Ball is rebuilt from
 * photographs (docs/gear-ball.md). Every tile outline in `ballShapes.gen.ts` was measured on a face-on photo, and
 * the mechanical clearances below were derived from those same outlines:
 *
 *  - 13 tiles per face: a domed centre, 4 Pi-shaped edge-base tiles, 4 three-tooth cog "crowns", 4 corner crosses.
 *  - The corner ring tips/roots (0.238 / 0.365) and the edge cog root/tip (0.222 / 0.385) keep the stock 0.016
 *    meshing clearance of the 20:6 bevel pair; the cog is larger than the stock Gear Cube cog because the Ball's
 *    crowns reach ρ = 0.38 from the hub in the photos (and the Pi pocket is at ρ = 0.416).
 *  - Black parts: apex ball at every corner, hub ball at every edge, the Pi bodies and all gaps.
 *
 * Radial-cone construction: every body is a cone from the origin over a footprint on a gnomonic plane, so disjoint
 * footprints are disjoint at every rotation of the (origin-centred) mechanism, exactly as in `pieces.ts`.
 */

export const BALL = {
  /** Outer radius of the black bodies (model units, 1 = 30 mm). */
  rBody: 1.2,
  rCore: 0.85,
  /** Plate thickness of the tiles above `rBody`. */
  plate: 0.035,
  centrePlate: 0.07,
  crownPlate: 0.05,
  /** Black hub ball on every edge and apex ball on every corner. */
  hubRadius: 0.095,
  hubDist: 1.235,
  apexRadius: 0.125,
  apexDist: 1.215,
  /**
   * Tapered black arm of a corner: a rod lying ON the corner piece, from the apex ball along the ridge to the end of the
   * corner (`tipTan`: gnomonic distance from the hub axis where the corner's teeth stop, just past `corner.tipTan`). Its
   * lower half is buried in the corner body so it is one solid with it, and the whole arm is cut to the corner's own
   * angular footprint: the crown plates and the gear can therefore never touch it, at any spin.
   */
  arm: { startRadius: 0.088, startDist: 1.215, radius: 0.05, dist: 1.235, tipTan: 0.236 },
  /**
   * Black bar of each edge GEAR: a rod through the hub ball along the gap between the two crown halves. It belongs to the
   * cog, so it turns with the cog (and with the crown gap, which turns with it), and it ends where the gear body ends
   * (the valley root radius `cog.root`): it never reaches over to the corner, whose arm stops just beyond it.
   */
  bar: { radius: 0.045, endRadius: 0.035 },
  /** Black margin between a tile edge and the edge of its piece footprint (gnomonic units). */
  rim: 0.004,
  /** Mechanical 6-tooth edge cog (the black body that really turns and meshes with the corner rings). */
  cog: { teeth: 6, root: 0.215, tip: 0.345, tipFrac: 0.24, rootFrac: 0.26 },
  /** Mechanical 20-tooth corner ring (tangents of the clearance cone around each face axis). */
  corner: { teeth: 20, tipTan: 0.232, rootTan: 0.371, tipFrac: 0.2, rootFrac: 0.34 },
  /** Inner pocket radius of the edge-base Pi around the swept cog disc. */
  pocket: 0.385,
  /** Lowest F-plane v the Pi *body* may reach (its legs sit outside the swept cog disc of the neighbouring slice). */
  legMin: 0.27,
  /**
   * Crown tile (3 teeth of the cog) as photographed: larger than the mechanical cog (the real crowns are plates that
   * stand proud of the teeth underneath). `inset` shrinks the measured outline by about 0.3 mm so that, rotating with
   * its cog, the plate clears every neighbouring plate and black part (tests/gear3/ball.test.ts sweeps this).
   */
  crown: { hub: 0.118, inset: 0.010 },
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

const Z0 = 0.42;
const Z1 = 2.4;

const ROT_Z_TO_X: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
const ROT_Z_TO_Y: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];
/** 180° rotation about the UF edge axis: maps the F face onto the U face (and back). */
const ROT180_UF: Mat3 = [-1, 0, 0, 0, 0, 1, 0, 1, 0];
/** 120° rotation about the (1,1,1) corner axis: F -> R -> U -> F. */
const C3_UFR: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
const IDENT: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Which cube face a direction points at. */
function faceOfDir(d: Vec3): Face {
  const ax = Math.abs(d[0]);
  const ay = Math.abs(d[1]);
  const az = Math.abs(d[2]);
  if (ax >= ay && ax >= az) return d[0] > 0 ? 'R' : 'L';
  if (ay >= az) return d[1] > 0 ? 'U' : 'D';
  return d[2] > 0 ? 'F' : 'B';
}

function ccw(pts: readonly Pt[]): Vec2[] {
  let a2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a2 += x0 * y1 - x1 * y0;
  }
  const out = pts.map(([x, y]) => [x, y] as Vec2);
  return a2 < 0 ? out.reverse() : out;
}

interface Protos {
  /** Piece bodies (black) in their prototype frame: centre = F, corner = UFR, base & cog = UF. Already clipped to the sphere. */
  readonly centre: Manifold;
  readonly corner: Manifold;
  readonly base: Manifold;
  readonly cog: Manifold;
  /** Footprint cones (unclipped) used to confine tiles to their piece. */
  readonly tiles: {
    readonly centre: readonly { solid: Manifold; face: Face }[];
    readonly corner: readonly { solid: Manifold; face: Face }[];
    readonly base: readonly { solid: Manifold; face: Face }[];
    readonly cog: readonly { solid: Manifold; face: Face }[];
  };
  readonly envelope: ShapeEnvelope;
  readonly core: Manifold;
}

function polyRegion(wasm: ManifoldToplevel, keep: Keep, pts: readonly Pt[], grow: number): CrossSection {
  const cs = keep(new wasm.CrossSection([ccw(pts)], 'Positive'));
  return grow === 0 ? cs : keep(cs.offset(grow, 'Round', 2, 14));
}

function roundedSquare(wasm: ManifoldToplevel, keep: Keep, half: number, r: number): CrossSection {
  const inner = keep(wasm.CrossSection.square([2 * (half - r), 2 * (half - r)], true));
  return keep(inner.offset(r, 'Round', 2, 16));
}

function cone(region: CrossSection, keep: Keep, frame: Mat3 = IDENT, z0 = Z0, z1 = Z1): Manifold {
  const c = radialCone(region, keep, z0, z1);
  return frame === IDENT ? c : keep(c.transform(mat4Of(frame)));
}

function ringConeZ(wasm: ManifoldToplevel, keep: Keep, tipTan: number, rootTan: number, tipFrac: number, rootFrac: number): Manifold {
  const poly = gearProfilePolygon(BALL.corner.teeth, 1 / rootTan, 1 / tipTan, Math.PI / 4, tipFrac, rootFrac, 10);
  return radialCone(keep(new wasm.CrossSection([poly], 'Positive')), keep, 0.14, Z1);
}

/** The UFR corner footprint: intersection of three 20-tooth bevel ring cones with the positive octant. */
function cornerCone(wasm: ManifoldToplevel, keep: Keep, tipTan: number, rootTan: number, tipFrac: number, rootFrac: number): Manifold {
  const ringZ = ringConeZ(wasm, keep, tipTan, rootTan, tipFrac, rootFrac);
  const ringX = keep(ringZ.transform(mat4Of(ROT_Z_TO_X)));
  const ringY = keep(ringZ.transform(mat4Of(ROT_Z_TO_Y)));
  let c = keep(ringZ.intersect(ringX));
  c = keep(c.intersect(ringY));
  c = keep(c.intersect(halfSpace(wasm, keep, [-1, 0, 0], 0)));
  c = keep(c.intersect(halfSpace(wasm, keep, [0, -1, 0], 0)));
  return keep(c.intersect(halfSpace(wasm, keep, [0, 0, -1], 0)));
}

function cogPolygon(inset: number): Vec2[] {
  const c = BALL.cog;
  return gearProfilePolygon(c.teeth, c.root - inset, c.tip - inset, Math.PI / 6, c.tipFrac, c.rootFrac, 14);
}

function buildProtos(wasm: ManifoldToplevel, keep: Keep): Protos {
  const { rBody, rCore, rim } = BALL;
  const sphere = keep(wasm.Manifold.sphere(rBody, 64));
  const coreCut = keep(wasm.Manifold.sphere(rCore + 0.004, 48));
  const core = keep(wasm.Manifold.sphere(rCore, 48));
  const clip = (m: Manifold): Manifold => keep(keep(m.intersect(sphere)).subtract(coreCut));

  // ---- footprints (unclipped cones) -------------------------------------------------------------------------
  const centreFoot = cone(roundedSquare(wasm, keep, BALL_CENTRE_HALF + rim, BALL_CENTRE_CORNER_R + rim), keep);
  const cornerFoot = cornerCone(wasm, keep, BALL.corner.tipTan, BALL.corner.rootTan, BALL.corner.tipFrac, BALL.corner.rootFrac);

  const legCut = keep(wasm.CrossSection.square([4, 2], false).translate([-2, BALL.legMin]));
  const bracketBody = keep(polyRegion(wasm, keep, BALL_BRACKET, rim).intersect(legCut));
  const bracketF = cone(bracketBody, keep);
  const bracketU = keep(bracketF.transform(mat4Of(ROT180_UF)));
  const pocket = cone(keep(wasm.CrossSection.circle(BALL.pocket, 64)), keep, UF_FRAME);
  const baseFoot = keep(keep(bracketF.add(bracketU)).subtract(pocket));

  const cogFoot = cone(keep(new wasm.CrossSection([cogPolygon(0)], 'Positive')), keep, UF_FRAME);

  // ---- bodies ---------------------------------------------------------------------------------------------
  const k3 = BALL.apexDist / Math.sqrt(3);
  const apexAt: Vec3 = [k3, k3, k3];
  const apex = keep(keep(wasm.Manifold.sphere(BALL.apexRadius, 32)).translate(apexAt));
  const k2 = BALL.hubDist / Math.SQRT2;
  const hubAt: Vec3 = [0, k2, k2];
  const hub = keep(keep(wasm.Manifold.sphere(BALL.hubRadius, 32)).translate(hubAt));

  // Three tapered arms (a hull of two spheres) from the apex ball toward the UF, FR and UR hub balls.
  const unit = (v: Vec3): Vec3 => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cornerDir = unit([1, 1, 1]);
  const armOf = (edge: Vec3): Manifold => {
    const e = unit(edge);
    const theta = Math.acos(cornerDir[0] * e[0] + cornerDir[1] * e[1] + cornerDir[2] * e[2]);
    const at = (deg: number, dist: number): Vec3 => {
      const a = (deg * Math.PI) / 180;
      const w1 = Math.sin(a) / Math.sin(theta);
      const w0 = Math.sin(theta - a) / Math.sin(theta);
      return [
        (cornerDir[0] * w0 + e[0] * w1) * dist,
        (cornerDir[1] * w0 + e[1] * w1) * dist,
        (cornerDir[2] * w0 + e[2] * w1) * dist,
      ];
    };
    const { startRadius, startDist, radius, dist, tipTan } = BALL.arm;
    // The end ball's surface nearest the hub sits `tipTan` (gnomonic) from the hub axis along the ridge, so its centre is a ball radius further out.
    const endDeg = ((theta - (Math.atan(tipTan) + Math.asin(radius / dist))) * 180) / Math.PI;
    const ball = (r: number, deg: number, d: number): Manifold => keep(keep(wasm.Manifold.sphere(r, 32)).translate(at(deg, d)));
    const apexEnd = ball(startRadius, 0, startDist);
    const tip = ball(radius, endDeg, dist);
    return keep(wasm.Manifold.hull([apexEnd, tip]));
  };
  const armsAll = keep(wasm.Manifold.union([armOf([0, 1, 1]), armOf([1, 0, 1]), armOf([1, 1, 0])]));
  // The whole arm is cut to the corner's footprint cone (same angles as the corner body, extended radially), so it is
  // part of the corner piece and ends where the corner's teeth end.
  const arms = keep(armsAll.intersect(cornerFoot));

  const centre = clip(centreFoot);
  const corner = keep(
    wasm.Manifold.union([clip(cornerFoot), keep(keep(apex.intersect(cornerFoot)).add(arms))]),
  );
  const base = clip(baseFoot);
  // Cog bar: a rod through the hub ball, along the crown gap, ending where the gear body ends (valley root radius).
  const hubDir = unit([0, 1, 1]);
  const barAt = (deg: number): Vec3 => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * BALL.hubDist, hubDir[1] * Math.cos(a) * BALL.hubDist, hubDir[2] * Math.cos(a) * BALL.hubDist];
  };
  const barBall = (r: number, deg: number): Manifold => keep(keep(wasm.Manifold.sphere(r, 24)).translate(barAt(deg)));
  const barReachDeg = ((Math.atan(BALL.cog.root) - Math.asin(BALL.bar.endRadius / BALL.hubDist)) * 180) / Math.PI;
  const barSide = (sign: 1 | -1): Manifold =>
    keep(wasm.Manifold.hull([barBall(BALL.bar.radius, 0), barBall(BALL.bar.endRadius, sign * barReachDeg)]));
  const bars = keep(wasm.Manifold.union([barSide(1), barSide(-1)]));
  const cog = keep(wasm.Manifold.union([clip(cogFoot), keep(hub.intersect(cogFoot)), bars]));

  // ---- tiles ---------------------------------------------------------------------------------------------
  const shell = (top: number): Manifold =>
    keep(keep(wasm.Manifold.sphere(top, 64)).subtract(keep(wasm.Manifold.sphere(rBody - 0.012, 64))));
  const shellLow = shell(rBody + BALL.plate);
  const shellCentre = shell(rBody + BALL.centrePlate);
  const shellCrown = shell(rBody + BALL.crownPlate);
  const tileInset = 0.0015;
  const tile = (region: CrossSection, frame: Mat3, sh: Manifold): Manifold => keep(cone(region, keep, frame).intersect(sh));

  const centreTile = tile(roundedSquare(wasm, keep, BALL_CENTRE_HALF - tileInset, BALL_CENTRE_CORNER_R), IDENT, shellCentre);

  const crossRegion = polyRegion(wasm, keep, BALL_CROSS, -tileInset);
  const crossF = tile(crossRegion, IDENT, shellLow);
  const crossR = keep(crossF.transform(mat4Of(C3_UFR)));
  const crossU = keep(crossR.transform(mat4Of(C3_UFR)));

  const braRegion = polyRegion(wasm, keep, BALL_BRACKET, -tileInset);
  const braF = tile(braRegion, IDENT, shellLow);
  const braU = keep(braF.transform(mat4Of(ROT180_UF)));

  // Crowns: the measured 3-tooth half-cog tile on each side of the edge ridge, without the hub disc.
  const hubDisc = keep(wasm.CrossSection.circle(BALL.crown.hub, 40));
  const crownF = keep(polyRegion(wasm, keep, BALL_CROWN, -tileInset - BALL.crown.inset).subtract(hubDisc));
  const crownU = keep(crownF.rotate(180));
  const crownUSolid = tile(crownU, UF_FRAME, shellCrown);
  const crownFSolid = tile(crownF, UF_FRAME, shellCrown);

  const envelope: ShapeEnvelope = { solid: sphere, faces: [], curvedZones: [], coreRadius: rCore, outerRadius: 1.34 };
  return {
    centre,
    corner,
    base,
    cog,
    tiles: {
      centre: [{ solid: centreTile, face: 'F' }],
      corner: [
        { solid: crossF, face: 'F' },
        { solid: crossR, face: 'R' },
        { solid: crossU, face: 'U' },
      ],
      base: [
        { solid: braF, face: 'F' },
        { solid: braU, face: 'U' },
      ],
      cog: [
        { solid: crownFSolid, face: 'F' },
        { solid: crownUSolid, face: 'U' },
      ],
    },
    envelope,
    core,
  };
}

/** Exact world-space solved solids of the Gear Ball (bodies only; used by the zero-overlap tests). */
export function buildBallSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): Gear3SolidSet {
  const pr = buildProtos(wasm, keep);
  const parts: Manifold[] = [];
  const cogs: (Manifold | null)[] = new Array(model.edges.length).fill(null);
  for (const p of model.pieces) {
    const homeM = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    const proto = p.kind === 'corner' ? pr.corner : p.kind === 'centre' ? pr.centre : pr.base;
    parts.push(keep(proto.transform(homeM)));
    if (p.kind === 'edge') cogs[p.edgeIndex] = keep(pr.cog.transform(homeM));
  }
  return { parts, cogs, core: pr.core, envelope: pr.envelope };
}

/**
 * World-space solved tile solids (the coloured plates) of every piece and cog, for the plate-vs-black-part sweeps in the
 * tests. Plates are allowed to overhang the body underneath, but must never pass through another piece's black parts.
 */
export function buildBallTileSolids(
  wasm: ManifoldToplevel,
  keep: Keep,
  model: Gear3Model,
): { parts: Manifold[][]; cogs: (Manifold[] | null)[] } {
  const pr = buildProtos(wasm, keep);
  const parts: Manifold[][] = [];
  const cogs: (Manifold[] | null)[] = new Array(model.edges.length).fill(null);
  for (const p of model.pieces) {
    const homeM = mat4Of(CUBE_GROUP.elements[p.homeOri]);
    const key = p.kind === 'corner' ? 'corner' : p.kind === 'centre' ? 'centre' : 'base';
    parts.push(pr.tiles[key].map((t) => keep(t.solid.transform(homeM))));
    if (p.kind === 'edge') cogs[p.edgeIndex] = pr.tiles.cog.map((t) => keep(t.solid.transform(homeM)));
  }
  return { parts, cogs };
}

/** Face colour of the tile that sits on prototype face `protoFace` of `piece` (rotated into its home slot). */
function tileColor(piece: Gear3Piece, protoFace: Face): string {
  const n: Record<Face, Vec3> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], L: [-1, 0, 0], R: [1, 0, 0] };
  const m = CUBE_GROUP.elements[piece.homeOri];
  return BALL_COLORS[faceOfDir(mat3Vec(m, n[protoFace]))];
}

/** Three.js-ready meshes for the Gear Ball: 26 piece bodies, 12 rotating cogs, core, and the 78 coloured tiles. */
export function buildBallGeometry(wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  return scoped((keep) => {
    const pr = buildProtos(wasm, keep);

    const bodyOf = (solid: Manifold, crease: number): Omit<PiecePartGeometry, 'stickers'> => {
      const mesh = solid.getMesh();
      return { body: buildCreasedBodyData(mesh, crease), pick: rawPickData(mesh), volume: solid.volume() };
    };
    const tilesOf = (list: readonly { solid: Manifold; face: Face }[]): { face: Face; data: ReturnType<typeof buildCreasedBodyData> }[] =>
      list.map((t) => ({ face: t.face, data: buildCreasedBodyData(t.solid.getMesh(), 38) }));

    const cache = {
      centre: { ...bodyOf(pr.centre, 40), tiles: tilesOf(pr.tiles.centre) },
      corner: { ...bodyOf(pr.corner, 40), tiles: tilesOf(pr.tiles.corner) },
      base: { ...bodyOf(pr.base, 40), tiles: tilesOf(pr.tiles.base) },
      cog: { ...bodyOf(pr.cog, 44), tiles: tilesOf(pr.tiles.cog) },
    };

    const assemble = (key: keyof typeof cache, piece: Gear3Piece): PiecePartGeometry => {
      const c = cache[key];
      const stickers: StickerMesh[] = c.tiles.map((t) => ({ ...t.data, color: tileColor(piece, t.face) }));
      return { body: c.body, pick: c.pick, volume: c.volume, stickers };
    };

    const parts = model.pieces.map((p) => assemble(p.kind === 'corner' ? 'corner' : p.kind === 'centre' ? 'centre' : 'base', p));
    const cogs: (PiecePartGeometry | null)[] = model.edges.map((e) => assemble('cog', e));
    const core = buildCreasedBodyData(pr.core.getMesh(), 60);
    return { parts, cogs, core };
  });
}
