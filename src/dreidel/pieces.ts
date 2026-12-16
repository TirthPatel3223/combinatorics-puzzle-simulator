import { OrientationTable } from '../curvy/orient';
import { generateGroup } from '../puzzle/group';
import { type Mat3, type Vec3, mat3Vec } from '../puzzle/vec';
import type { FaceId } from './config';
import {
  type Constraint,
  FACES,
  FACE_NORMAL,
  cellDepth,
  constraintsOf,
  faceOf,
  signature,
} from './geometry';

/**
 * The 123 pieces of the Dreidel (122 visible, 1 hidden core), all convex cells of the cut
 * arrangement: 6 centres, 12 edge kites, 8 corner caps and 3 x 8 + ... unit pieces (13 per corner
 * unit, cap included), and the core cube. Under the 24 cube rotations they fall into 8 shapes.
 *
 * Found by classifying a point grid by signature, so no list is typed in: tools/dreidel/pieces.py
 * made the same count (123 cells, 29 stickers on a face) independently.
 */

export type PieceKind = 'core' | 'centre' | 'kite' | 'cap' | 'bit' | 'triangle' | 'sliver' | 'wing';

export interface Shape {
  readonly index: number;
  readonly kind: PieceKind;
  readonly signature: string;
  readonly constraints: readonly Constraint[];
  /** A point well inside the cell. */
  readonly seed: Vec3;
  /** Interior points for straddle and collision tests (shape frame). */
  readonly samples: Float64Array;
  /** Bounding sphere of the cell (shape frame). */
  readonly centre: Vec3;
  readonly radius: number;
  /** Cube faces (shape frame) on which the cell shows a sticker. */
  readonly stickerFaces: readonly FaceId[];
}

export interface Sticker {
  /** Face in the shape's own frame. */
  readonly face: FaceId;
  /** Colour = the cube face the sticker sits on when solved. */
  readonly color: FaceId;
}

export interface DreidelPiece {
  readonly id: number;
  readonly shape: number;
  readonly kind: PieceKind;
  /** Cube rotation that takes the shape's cell to this piece's home cell. */
  readonly home: Mat3;
  readonly signature: string;
  readonly stickers: readonly Sticker[];
}

export interface DreidelModel {
  readonly shapes: readonly Shape[];
  readonly pieces: readonly DreidelPiece[];
  /** Interned orientations shared by every state of this model. */
  readonly table: OrientationTable;
  readonly cubeRotations: readonly Mat3[];
  /** Index of the one piece that never moves (the core). */
  readonly coreId: number;
}

const R90X: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const R90Y: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
export const CUBE_ROTATIONS: readonly Mat3[] = generateGroup([R90X, R90Y]).elements;

const GRID = 44;
const FACE_GRID = 160;
const MAX_SAMPLES = 110;

function classify(): {
  volume: Map<string, Vec3[]>;
  faces: Map<string, Set<FaceId>>;
  facePoints: Map<string, Vec3[]>;
} {
  const volume = new Map<string, Vec3[]>();
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      for (let k = 0; k < GRID; k++) {
        const p: Vec3 = [
          ((i + 0.5) / GRID) * 2 - 1,
          ((j + 0.5) / GRID) * 2 - 1,
          ((k + 0.5) / GRID) * 2 - 1,
        ];
        const key = signature(p);
        const list = volume.get(key);
        if (list) list.push(p);
        else volume.set(key, [p]);
      }
    }
  }
  const faces = new Map<string, Set<FaceId>>();
  const facePoints = new Map<string, Vec3[]>();
  const tally = new Map<string, Map<FaceId, number>>();
  for (const f of FACES) {
    const n = FACE_NORMAL[f];
    const a = n[0] !== 0 ? 0 : n[1] !== 0 ? 1 : 2;
    const [u, v] = [0, 1, 2].filter((x) => x !== a);
    for (let i = 0; i < FACE_GRID; i++) {
      for (let j = 0; j < FACE_GRID; j++) {
        const q: [number, number, number] = [0, 0, 0];
        q[a] = n[a];
        q[u] = ((i + 0.5) / FACE_GRID) * 2 - 1;
        q[v] = ((j + 0.5) / FACE_GRID) * 2 - 1;
        const key = signature(q);
        let m = tally.get(key);
        if (!m) tally.set(key, (m = new Map()));
        m.set(f, (m.get(f) ?? 0) + 1);
        if ((i * 7 + j * 3) % 5 === 0) {
          const list = facePoints.get(key);
          if (list) list.push(q);
          else facePoints.set(key, [q]);
        }
      }
    }
  }
  for (const [key, m] of tally) {
    // A cell touching a face only along an edge shows no sticker there: demand a real area.
    faces.set(key, new Set([...m].filter(([, n]) => n >= 12).map(([f]) => f)));
  }
  return { volume, faces, facePoints };
}

const centroid = (pts: readonly Vec3[]): Vec3 => {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
    z += p[2];
  }
  return [x / pts.length, y / pts.length, z / pts.length];
};

function kindOf(sig: string, faces: number): PieceKind {
  if (sig === 'o111') return 'core';
  if (sig[0] === 'o') return faces === 1 ? 'centre' : 'kite';
  if (faces === 3) return 'cap';
  if (faces === 2) return 'wing';
  return 'bit';
}

let cached: DreidelModel | null = null;

export function buildModel(): DreidelModel {
  if (cached) return cached;
  const { volume, faces, facePoints } = classify();
  const sigs = [...volume.keys()].sort();

  const shapes: Shape[] = [];
  const pieces: DreidelPiece[] = [];
  const assigned = new Map<string, number>();

  for (const sig of sigs) {
    if (assigned.has(sig)) continue;
    const pts = volume.get(sig)!;
    const seed = centroid(pts);
    // The centroid of a convex cell is inside it.
    const stickerFaces = FACES.filter((f) => faces.get(sig)?.has(f));
    const constraints = constraintsOf(sig);
    if (cellDepth(constraints, seed) <= 0) throw new Error(`seed of ${sig} is outside its cell`);

    const pool = [...pts, ...(facePoints.get(sig) ?? [])];
    const step = Math.max(1, Math.ceil(pool.length / MAX_SAMPLES));
    const chosen = pool.filter((_, i) => i % step === 0);
    const samples = new Float64Array(chosen.length * 3);
    chosen.forEach((p, i) => samples.set(p, i * 3));
    const c = centroid(pool);
    const radius = Math.max(...pool.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]))) + 0.04;

    const shape: Shape = {
      index: shapes.length,
      kind: kindOf(sig, stickerFaces.length),
      signature: sig,
      constraints,
      seed,
      samples,
      centre: c,
      radius,
      stickerFaces,
    };
    shapes.push(shape);

    for (const g of CUBE_ROTATIONS) {
      const key = signature(mat3Vec(g, seed));
      if (assigned.has(key)) continue;
      assigned.set(key, pieces.length);
      pieces.push({
        id: pieces.length,
        shape: shape.index,
        kind: shape.kind,
        home: g,
        signature: key,
        stickers: stickerFaces.map((f) => ({ face: f, color: faceOf(mat3Vec(g, FACE_NORMAL[f]))! })),
      });
    }
  }
  if (pieces.length !== sigs.length) throw new Error(`orbit bookkeeping: ${pieces.length} pieces, ${sigs.length} cells`);
  const coreId = pieces.findIndex((p) => p.kind === 'core');
  cached = { shapes, pieces, table: new OrientationTable(), cubeRotations: CUBE_ROTATIONS, coreId };
  return cached;
}

export const sampleCount = (s: Shape): number => s.samples.length / 3;
