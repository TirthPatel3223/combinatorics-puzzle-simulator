import { type Plane, halfSpace, insetPlane, samePlane } from '../puzzle/planes';
import { type ConvexPolyhedron, polygonArea, polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Mat3, type Vec3, add, dot, scale } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { SQRT2, SQRT3 } from './config';
import { axisTurnMat3, rotateVec3 } from './orient';
import { type PieceDef, type PieceKind, type StickerDef } from './pieces';

/**
 * WitEden Octahedral Mixups: the cells of a 3x3 Mixup mechanism (Oskar, Plus or 30 degree), cut out of another outer
 * solid. Lengths are in half edges of the mechanism's cube (33 mm); y is the vertical axis.
 *
 *   greenhill  |x|+|y| <= sqrt2, |z|+|y| <= sqrt2      flat octahedron whose belt is the square of the edge bisectors
 *   steep      |x|+k|y| <= h, |z|+k|y| <= h           the IV: a little steeper and smaller than the I
 *   trajber    |x|+|y|+|z| <= 2 sqrt2 - 1              regular octahedron with a layer axis through every vertex
 *   capped     greenhill cut off by the cube's sides   the "Pyramid Pillow" (III)
 */
export type OctaSolid = 'greenhill' | 'steep' | 'trajber' | 'capped';

export interface OctaShape {
  readonly solid: OctaSolid;
  readonly mech: 'oskar' | 'plus' | '30deg';
  /** IV: the middle layer is moulded one 45 degree step round, so its edges sit at the sides and its centres at the belt corners. */
  readonly belt45?: boolean;
  /** Half width of an edge's middle strip as |a - b| (Plus), or of a 30 degree strip. */
  readonly strip?: number;
  /** I Plus: beyond the cube's face the strip widens to everything past this plane on both axes. */
  readonly boxFrom?: number;
  /** Plastic showing round each sticker, mm, measured on the photos. */
  readonly borderMm: number;
}

/** Centre to vertex of the regular octahedron: an edge turned 45 degrees then meets the centre slot (tools/octa/fit.py: 1.83). */
export const OCTA_V = 2 * SQRT2 - 1;

/**
 * The IV's solid. On three photos k = 0.931, 0.933, 0.919 and h = 1.355, 1.355, 1.339 with the cuts fixed, while the same
 * fit gives 1.00 and 1.41 on the I's three photos; the belt seam left free as well gives h = 1.36 (docs/octahedral-mixups.md).
 */
export const OCTA_IV = { k: 0.927, h: 1.354 } as const;

const C = {
  white: 0xf6f6f4,
  pink: 0xf56fb8,
  red: 0xd0192b,
  blue: 0x1c9be6,
  orange: 0xf26a1b,
  green: 0x1f8a45,
  yellow: 0xf2cf1d,
  purple: 0x5a38a8,
} as const;

export interface OctaFace {
  readonly plane: Plane;
  readonly color: number;
}

/** The coloured faces. Round the top: blue, white, pink, red; below them purple, orange, green, yellow (from the photos). */
export function octaFaces(solid: OctaSolid): readonly OctaFace[] {
  const f = (n: Vec3, d: number, color: number): OctaFace => ({ plane: halfSpace(n, d), color });
  if (solid === 'trajber') {
    const V = OCTA_V;
    return [
      f([-1, 1, 1], V, C.white), f([1, 1, 1], V, C.pink), f([1, 1, -1], V, C.red), f([-1, 1, -1], V, C.blue),
      f([-1, -1, 1], V, C.orange), f([1, -1, 1], V, C.green), f([1, -1, -1], V, C.yellow), f([-1, -1, -1], V, C.purple),
    ];
  }
  const { k, h } = solid === 'steep' ? OCTA_IV : { k: 1, h: SQRT2 };
  const slopes = [
    f([0, k, 1], h, C.white), f([1, k, 0], h, C.pink), f([0, k, -1], h, C.red), f([-1, k, 0], h, C.blue),
    f([0, -k, 1], h, C.orange), f([1, -k, 0], h, C.green), f([0, -k, -1], h, C.yellow), f([-1, -k, 0], h, C.purple),
  ];
  if (solid !== 'capped') return slopes;
  // The III's sides: orange, green and blue are seen on photos; red is the one left over.
  return [...slopes, f([0, 0, 1], 1, C.orange), f([1, 0, 0], 1, C.green), f([0, 0, -1], 1, C.red), f([-1, 0, 0], 1, C.blue)];
}

/** Distance from the centre to the farthest point. */
export function octaRadius(solid: OctaSolid): number {
  return solid === 'greenhill' ? 2 : solid === 'steep' ? SQRT2 * OCTA_IV.h : solid === 'capped' ? Math.hypot(1, 1, SQRT2 - 1) : OCTA_V;
}

/** Whole-puzzle scale on screen: the farthest tip gets the reach of a cube's corner, the capped solid stays as it is. */
export const octaScale = (solid: OctaSolid): number => Math.min(1, 1.74 / octaRadius(solid));

/** Camera angles [azimuth, elevation]: a layer axis towards the viewer, a coloured face straight on, an edge of the solid. */
export const OCTA_VIEWS: Readonly<Record<OctaSolid, Readonly<Record<'corner' | 'face' | 'edge', readonly [number, number]>>>> = {
  trajber: { corner: [-18, 22], face: [-45, 35.264], edge: [-45, 0] },
  greenhill: { corner: [36, 22], face: [0, 45], edge: [0, 0] },
  steep: { corner: [36, 22], face: [0, 42.8], edge: [0, 0] },
  capped: { corner: [36, 26], face: [0, 45], edge: [45, 0] },
};

interface Part {
  readonly planes: readonly Plane[];
  readonly bare?: boolean;
}
interface Cell {
  readonly kind: PieceKind;
  readonly label: string;
  readonly parts: readonly Part[];
  readonly belt: boolean;
}

const E: readonly Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const NAMES = [['L', 'R'], ['D', 'U'], ['B', 'F']] as const;
const face = (axis: number, sign: number) => NAMES[axis][sign > 0 ? 1 : 0];
/** sum of k_i * v_i. */
const lin = (...t: readonly (readonly [number, Vec3])[]): Vec3 => t.reduce<Vec3>((a, [k, v]) => add(a, scale(v, k)), [0, 0, 0]);

function cells(spec: MixupSpec, shape: OctaShape): Cell[] {
  const d = spec.tCut;
  const { mech } = shape;
  const out: Cell[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const s = [sx, sy, sz];
    out.push({ kind: 'corner', label: `Corner-${face(1, sy)}${face(2, sz)}${face(0, sx)}`, belt: false, parts: [{ planes: s.map((v, i) => halfSpace(scale(E[i], -v), -d)) }] });
  }
  // Centres: a pyramid whose walls turn onto the walls of the neighbouring slot in one middle step.
  const slope = mech === '30deg' ? SQRT3 : 1;
  const foot = mech === '30deg' ? 2 * d : SQRT2 * d;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const planes: Plane[] = [];
    for (let m = 0; m < 3; m++) if (m !== a) for (const t of [-1, 1]) {
      planes.push(halfSpace(scale(E[m], t), d), halfSpace(lin([slope * t, E[m]], [-s, E[a]]), -foot));
    }
    out.push({ kind: 'center', label: `Center-${face(a, s)}`, belt: a !== 1, parts: [{ planes }] });
  }
  for (let c = 0; c < 3; c++) {
    const ia = (c + 1) % 3;
    const ib = (c + 2) % 3;
    for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const A = scale(E[ia], sa);
      const B = scale(E[ib], sb);
      const slot = `${face(ia, sa)}${face(ib, sb)}`;
      const belt = c === 1;
      const box = [halfSpace(scale(A, -1), -d), halfSpace(scale(B, -1), -d), halfSpace(E[c], d), halfSpace(scale(E[c], -1), d)];
      // Clears the crossing middle layers while the edge stands in a centre slot (as on the cubes).
      const clear = [-1, 1].map((t) => halfSpace(lin([-1 / SQRT2, A], [-1 / SQRT2, B], [t, E[c]]), -SQRT2 * d));
      const push = (kind: PieceKind, tag: string, ...parts: Part[]) => void out.push({ kind, label: `${tag}-${slot}`, parts, belt });
      if (mech === 'oskar') push('edge', 'Edge', { planes: [...box, ...clear] });
      else if (mech === 'plus') {
        const w = shape.strip!;
        const o = shape.boxFrom;
        const band: Plane[] = [...box, ...clear, halfSpace(lin([1, A], [-1, B]), w), halfSpace(lin([-1, A], [1, B]), w)];
        // The widened part only shows on the belt, where the outer solid reaches past the cube.
        if (o !== undefined && belt) {
          push('plus-outer-edge', 'OuterEdge', { planes: [...box, halfSpace(scale(A, -1), -o), halfSpace(scale(B, -1), -o)] }, { planes: band, bare: true });
        } else push('plus-outer-edge', 'OuterEdge', { planes: band });
        for (const [P, Q, fp] of [[A, B, face(ia, sa)], [B, A, face(ib, sb)]] as const) {
          push('plus-inner-edge', `InnerEdge-${fp}`, { planes: [...box, halfSpace(lin([-1, P], [1, Q]), -w), ...(o !== undefined && belt ? [halfSpace(Q, o)] : [])] });
        }
      } else {
        const w = shape.strip!;
        for (const [P, Q, fp] of [[A, B, face(ia, sa)], [B, A, face(ib, sb)]] as const) {
          push('strip30-inner', `InnerThin-${fp}`, { planes: [...box, halfSpace(lin([-1, P], [SQRT3, Q]), -w), ...[-1, 1].map((t) => halfSpace(lin([-1, P], [SQRT3 * t, E[c]]), -w))] });
          push('strip30-med', `Med-${fp}`, {
            planes: [...box, halfSpace(lin([-1, P], [SQRT3, Q]), w), halfSpace(lin([1, P], [-SQRT3, Q]), w), halfSpace(lin([-SQRT3, P], [1, Q]), -w), ...[-1, 1].map((t) => halfSpace(lin([-SQRT3 / 2, P], [-0.5, Q], [SQRT3 * t, E[c]]), -w))],
          });
        }
        push('strip30-outer', 'Mid', { planes: [...box, halfSpace(lin([1, A], [-SQRT3, B]), -w), halfSpace(lin([-SQRT3, A], [1, B]), -w)] });
      }
    }
  }
  if (!shape.belt45) return out;
  const turn: Mat3 = axisTurnMat3(1, 3);
  return out.map((cell) => (cell.belt ? { ...cell, parts: cell.parts.map((p) => ({ ...p, planes: p.planes.map((q) => ({ n: rotateVec3(turn, q.n), d: q.d })) })) } : cell));
}

/** The part of a piece without a sticker is drawn this much below the outside, so that the two never share a surface. */
const SUNK = 0.012;

/** Every convex part of an octahedral Mixup; the parts of one piece share a `group`. */
export function buildOctaPieces(spec: MixupSpec, gapUnit: number): readonly PieceDef[] {
  const shape = spec.octa!;
  const faces = octaFaces(shape.solid);
  const out: PieceDef[] = [];
  let group = 0;
  for (const cell of cells(spec, shape)) {
    const grouped = cell.parts.length > 1;
    for (const part of cell.parts) {
      const outer = faces.map((f) => f.plane);
      const poly = polyhedronFromPlanes([...outer, ...part.planes], 1e-9);
      if (!poly) throw new Error(`Empty octahedral Mixup piece ${cell.label}`);
      const solidPoly: ConvexPolyhedron | null = polyhedronFromPlanes([...outer.map((p) => (part.bare ? insetPlane(p, SUNK) : p)), ...part.planes.map((p) => insetPlane(p, gapUnit))], 1e-11);
      if (!solidPoly) throw new Error(`Degenerate octahedral Mixup piece ${cell.label}`);
      const stickers: StickerDef[] = [];
      if (!part.bare) for (const f of faces) {
        const pf = poly.faces.find((g) => samePlane(g.plane, f.plane, 1e-7));
        if (!pf || polygonArea(pf.verts.map((v) => poly.vertices[v]), pf.plane.n) < 1e-4) continue;
        stickers.push({ face: 'U', color: f.color, normal: f.plane.n, planeOffset: f.plane.d });
      }
      out.push({ id: out.length, kind: cell.kind, label: cell.label, poly, solidPoly, stickers, ...(grouped ? { group } : {}) });
    }
    if (grouped) group++;
  }
  return out;
}

/** True when a plane of a piece is one of the solid's outer faces. */
export function isOctaOuter(solid: OctaSolid, p: Plane): boolean {
  return octaFaces(solid).some((f) => dot(f.plane.n, p.n) > 1 - 1e-7 && Math.abs(f.plane.d - p.d) < 1e-6);
}
