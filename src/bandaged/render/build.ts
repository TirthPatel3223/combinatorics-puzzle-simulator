/** Triangles of every piece: rounded plastic, then its stickers and what is printed on them. */

import { ShapeUtils, Vector2 } from 'three';
import { cross } from '../../puzzle/vec';
import { type P2, type Plane2, Mesher, insetConvex, plate, roundCorners, roundedPoly, to3 } from '../geom';
import { type OwnFace, colourThrough, flatFace } from '../../render/through';
import type { Model } from '../model';
import type { Piece } from '../spec';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** Colour of each vertex: a number of the palette, -1 plastic, -3 a dark groove. */
  readonly paint: Int8Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
}

/** Height of one layer of print. */
const PRINT = 0.004;

/** A flat outline, convex or not, with holes. */
function flat(out: Mesher, plane: Plane2, outline: readonly P2[], holes: readonly (readonly P2[])[], h: number, color: number): void {
  const v = (list: readonly P2[]) => list.map(([x, y]) => new Vector2(x, y));
  const outer = v(outline);
  if (ShapeUtils.isClockWise(outer)) outer.reverse();
  const inner = holes.map((q) => {
    const w = v(q);
    return ShapeUtils.isClockWise(w) ? w : w.reverse();
  });
  const n = cross(plane.u, plane.v);
  const at = [...outer, ...inner.flat()].map((p) => out.vertex(to3(plane, [p.x, p.y], h), n, color));
  for (const [a, b, c] of ShapeUtils.triangulateShape(outer, inner)) out.indices.push(at[a], at[b], at[c]);
}

/** The outer faces of some pieces, each plane once. */
function facesOf(pieces: readonly Pick<Piece, 'cells'>[]): OwnFace[] {
  const own = new Map<string, OwnFace>();
  for (const { cells } of pieces) for (const cell of cells) for (const { n, d, tag } of cell) if (tag >= 0) own.set([...n, d].map((x) => Math.round(x * 1e4) + 0).join() + `/${tag}`, flatFace(n, d, tag));
  return [...own.values()];
}

export function buildPieces(model: Model): BuiltPiece[] {
  const { look } = model.spec;
  const { gap, radius, border, corner, lift } = look;
  const sink = look.sink ?? 0;
  /** Pieces that show no face have the colours of the faces over them. */
  const all = look.paint ? facesOf(model.pieces) : [];
  return model.pieces.map((piece): BuiltPiece => {
    const shape = new Mesher();
    if (!piece.ghost) for (const c of piece.body ?? piece.cells) roundedPoly(shape, c, { gap, radius, sink }, (f) => (look.paint && f.tag >= 0 ? f.tag : -1));
    piece.solid?.(shape, look);
    const { colors: paint, ...rest } = shape;
    const own = look.paint ? facesOf([piece]) : [];
    const body = look.paint ? colourThrough({ ...rest, paint }, own.length ? own : all) : { ...rest, paint };
    const top = new Mesher();
    // Half buttons and the like have tiles on coloured plastic too.
    if (!look.paint) {
      for (const t of piece.tiles) {
        for (const outline of [t.outline, ...(t.more ?? [])]) {
          const shape = t.exact ? outline : insetConvex(outline, t.border ?? border);
          if (!shape) continue;
          plate(top, t.plane, t.exact ? shape : roundCorners(shape, corner), -sink - 0.01, lift, Math.min(0.02, lift * 0.7), t.color);
        }
      }
    }
    for (const a of piece.arts ?? []) flat(top, a.plane, a.outline, a.holes ?? [], lift + PRINT * (1 + (a.layer ?? 0)), a.color);
    const shift = body.paint.length;
    return {
      positions: Float32Array.from([...body.positions, ...top.positions]),
      normals: Float32Array.from([...body.normals, ...top.normals]),
      indices: Uint32Array.from([...body.indices, ...top.indices.map((i) => i + shift)]),
      paint: Int8Array.from([...body.paint, ...top.colors]),
      stickersFrom: body.indices.length,
    };
  });
}
