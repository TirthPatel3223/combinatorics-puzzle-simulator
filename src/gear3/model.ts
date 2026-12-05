import type { Vec3 } from '../puzzle/vec';
import type { Gear3Spec } from './catalog';
import {
  type Axis,
  CENTRE_SLOTS,
  CORNER_SLOTS,
  EDGE_SLOTS,
  type Face,
  FACES,
  FACE_AXIS,
} from './geometry';

export type PieceKind = 'corner' | 'centre' | 'edge';

export interface Gear3Piece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly slotIndex: number;
  readonly name: string;
  /** Home coordinate vector in {-1, 0, +1}³. */
  readonly homePos: Vec3;
  /** Home element of CUBE_GROUP (maps prototype to this piece's solved pose). */
  readonly homeOri: number;
  /** True only for geared edge pieces (whose cog spins 60°/300° relative to the edge base). */
  readonly geared: boolean;
  /** Index into the 12-element spin array (`0..11`) for edges, `-1` otherwise. */
  readonly edgeIndex: number;
}

export interface Gear3Model {
  readonly spec: Gear3Spec;
  readonly pieces: readonly Gear3Piece[];
  readonly corners: readonly Gear3Piece[];
  readonly centres: readonly Gear3Piece[];
  readonly edges: readonly Gear3Piece[];
  /** True when `axis` has geared middle-slice edges (so turns on its two faces are 180°-only and drive the middle slice). */
  readonly axisGeared: Readonly<Record<Axis, boolean>>;
  /** True when `face` allows 90° quarter turns (U and D on Gear Cube Extreme / Ultimate). */
  readonly faceAllowsQuarter: Readonly<Record<Face, boolean>>;
}

export function buildGear3Model(spec: Gear3Spec): Gear3Model {
  const pieces: Gear3Piece[] = [];
  const corners: Gear3Piece[] = [];
  const centres: Gear3Piece[] = [];
  const edges: Gear3Piece[] = [];

  for (const c of CORNER_SLOTS) {
    const p: Gear3Piece = {
      id: pieces.length,
      kind: 'corner',
      slotIndex: c.id,
      name: c.name,
      homePos: c.pos,
      homeOri: c.homeOri,
      geared: false,
      edgeIndex: -1,
    };
    pieces.push(p);
    corners.push(p);
  }

  for (const c of CENTRE_SLOTS) {
    const p: Gear3Piece = {
      id: pieces.length,
      kind: 'centre',
      slotIndex: c.id,
      name: c.face,
      homePos: c.normal,
      homeOri: c.homeOri,
      geared: false,
      edgeIndex: -1,
    };
    pieces.push(p);
    centres.push(p);
  }

  for (const e of EDGE_SLOTS) {
    // On Gear Cube Extreme / Ultimate (`allGeared === false`), the 4 equatorial E-slice edges (`y === 0`)
    // are standard non-geared edges; the 8 U/D edges remain geared!
    const geared = spec.allGeared || e.sliceAxis !== 'Y';
    const p: Gear3Piece = {
      id: pieces.length,
      kind: 'edge',
      slotIndex: e.id,
      name: e.name,
      homePos: e.pos,
      homeOri: e.homeOri,
      geared,
      edgeIndex: e.id,
    };
    pieces.push(p);
    edges.push(p);
  }

  const axisGeared: Record<Axis, boolean> = {
    X: true,
    Y: spec.allGeared,
    Z: true,
  };

  const faceAllowsQuarter = {} as Record<Face, boolean>;
  for (const f of FACES) {
    faceAllowsQuarter[f] = !axisGeared[FACE_AXIS[f]];
  }

  return { spec, pieces, corners, centres, edges, axisGeared, faceAllowsQuarter };
}
