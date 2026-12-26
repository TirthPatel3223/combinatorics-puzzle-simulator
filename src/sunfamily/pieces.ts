/**
 * The pieces: the Sunminx's eleven shapes (src/sunminx/pieces.ts), dealt out to the slots of another
 * core. Around each face there is a petal in every slot and a kite between every two; an edge between
 * two neighbours; a corner piece where three faces meet, and four of them where four faces meet, whose
 * third stickers make the small hollow pyramid.
 */

import { type Mat3, mat3Mul } from '../puzzle/vec';
import { FACES as SUN_FACES, BALL_CENTRES, BALL_RADIUS } from '../sunminx/geometry';
import { PIECES as SUN_PIECES, type PieceKind, SHAPES, shapeSamples } from '../sunminx/pieces';
import { mat3Vec } from '../puzzle/vec';
import { type Geometry, SLOTS, slotTurn } from './geometry';

export { SHAPES, shapeSamples } from '../sunminx/pieces';
export type { PieceKind } from '../sunminx/pieces';

export interface SunPiece {
  readonly shape: number;
  /** Home: the canonical shape turned by `home`, in the chart of `face`. */
  readonly face: number;
  readonly home: Mat3;
  /** Face whose colour each sticker has, in the order of the shape's faces. */
  readonly colors: readonly number[];
  /** Set on the four pieces of a four-face corner: which one. */
  readonly cluster: number;
}

const shapeIndex = (name: string): number => SHAPES.findIndex((s) => s.name === name);
export const shapeKind = (shape: number): PieceKind => SHAPES[shape].kind;

/** The hidden Sunminx pieces inside the layers of both U and F and no other: those of the edge U-F. */
const HIDDEN_OF_EDGE = SUN_PIECES.filter((p) => {
  if (SHAPES[p.shape].kind !== 'hidden') return false;
  const c = mat3Vec(p.home, shapeSamples()[p.shape].centre);
  const inside = SUN_FACES.map((_, f) => f).filter(
    (f) => Math.hypot(c[0] - BALL_CENTRES[f][0], c[1] - BALL_CENTRES[f][1], c[2] - BALL_CENTRES[f][2]) < BALL_RADIUS,
  );
  return inside.join() === '0,1';
});

export function createPieces(g: Geometry): readonly SunPiece[] {
  const out: SunPiece[] = [];
  const add = (name: string, face: number, slots: number, colors: number[], cluster = -1) =>
    out.push({ shape: shapeIndex(name), face, home: slotTurn(slots), colors, cluster });
  const has = (f: number, slot: number) => g.faces[f].neighbours.some((x) => x.slot === ((slot % SLOTS) + SLOTS) % SLOTS);

  g.faces.forEach((face, f) => {
    add('centre', f, 0, [f]);
    for (let s = 0; s < SLOTS; s++) {
      // the canonical petals sit in slots 0 (beside an edge) and 5
      if (has(f, s)) add('sliver-shallow', f, s, [f]);
      else add('sliver-deep', f, s - 5, [f]);
      // the kite between slots s and s + 1; the canonical ones are beside neighbours in slots 4 and 6
      if (has(f, s)) add('kite-b', f, s - 4, [f]);
      else if (has(f, s + 1)) add('kite-a', f, s + 1 - 6, [f]);
      else {
        // At a four-face corner either hand fits. Taking them in turn around the corner makes 60 of each.
        const next = face.neighbours.find((x) => x.slot === (s + 2) % SLOTS)!.face;
        const c = g.clusters.find((k) => k.faces.includes(f) && k.faces.includes(next) && k.faces.includes(face.neighbours.find((x) => x.slot === (s + SLOTS - 1) % SLOTS)!.face))!;
        const hand = g.spec.clusterKites?.[face.name] ?? (c.faces.indexOf(f) % 2 ? 'a' : 'b');
        if (hand === 'a') add('kite-a', f, s + 1 - 6, [f]);
        else add('kite-b', f, s - 4, [f]);
      }
    }
    for (const { face: h, slot } of face.neighbours) {
      if (h < f) continue;
      add('edge', f, slot - 8, [f, h]);
      for (const p of HIDDEN_OF_EDGE) out.push({ shape: p.shape, face: f, home: mat3Mul(slotTurn(slot), p.home), colors: [], cluster: -1 });
    }
  });
  for (const [f, a, b] of g.corners) add('corner', f, g.slotOf(f, a) - 4, [f, a, b]);
  g.clusters.forEach((c, i) => {
    c.faces.forEach((f, k) => {
      const next = c.faces[(k + 1) % 4];
      const before = c.faces[(k + 3) % 4];
      const s = g.slotOf(f, next);
      // the hollow face is two slots from `next`, on the side of `before`
      const up = (g.slotOf(f, before) - s + SLOTS) % SLOTS === 3;
      if (up) add('corner', f, s - 4, [f, next, c.color], i);
      else add('corner', f, s - 6, [f, c.color, next], i);
    });
  });
  const kites = (name: string) => out.filter((p) => p.shape === shapeIndex(name)).length;
  if (kites('kite-a') !== 60 || kites('kite-b') !== 60) throw new Error(`${g.spec.id}: ${kites('kite-a')} and ${kites('kite-b')} kites, expected 60 of each hand`);
  return out;
}
