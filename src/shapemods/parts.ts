/** Faces in several colours. What a vertex is painted with is a number: a face of the body, or beyond those, a part of one. */

import type { Vec3 } from '../puzzle/vec';
import type { Face, Part, Spec } from './spec';
import { gap } from './surface';

/** The part of a face a point lies in, or null on a face of one colour. */
const partAt = (f: Face, p: Vec3): Part | null => f.parts?.find(({ on }) => on.every(([s, side]) => gap(s, p) * side > 0)) ?? null;

export const colorAt = (f: Face, p: Vec3): number => (partAt(f, p) ?? f).color;

export interface Patch {
  readonly paint: number;
  /** Null for a whole face. */
  readonly part: Part | null;
}

/** The areas of a face, each with its number. */
export function patchesOf({ body }: Spec, face: number): Patch[] {
  const { parts } = body[face];
  if (!parts) return [{ paint: face, part: null }];
  const from = body.length + body.slice(0, face).reduce((n, f) => n + (f.parts?.length ?? 0), 0);
  return parts.map((part, i) => ({ paint: from + i, part }));
}

/** The colour of every number. */
export const paletteOf = ({ body, colors }: Spec): string[] => [...body, ...body.flatMap((f) => f.parts ?? [])].map((f) => colors[f.color]);

/** How many areas of a face show at some points on it. */
export const patchCount = (f: Face, points: readonly Vec3[]): number => (f.parts ? new Set(points.map((p) => partAt(f, p))).size : 1);
