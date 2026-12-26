import { FACE_COUNT, type Move, opposite } from '../petaminx/geometry';

/**
 * Random turns of the faces and of every slice, played from solved. No layer is turned twice while only turns about its
 * own axis came between, as those would be one turn. The number of turns grows with the number of layers: each layer is
 * turned about six times (tools/dodeca/bigmix.gen.ts measures what that does).
 */
export const PER_LAYER = 6;
export const scrambleLength = (cuts: number): number => cuts * FACE_COUNT * PER_LAYER;
const AMOUNTS = [1, -1, 2, -2] as const;
export function scrambleMoves(cuts: number, rng: () => number = Math.random, count = scrambleLength(cuts)): Move[] {
  const out: Move[] = [];
  let axis = -1;
  let used = new Set<number>();
  while (out.length < count) {
    const face = Math.floor(rng() * FACE_COUNT);
    const layer = Math.floor(rng() * cuts);
    const a = Math.min(face, opposite(face));
    if (a !== axis) used = new Set();
    else if (used.has(face * 100 + layer)) continue;
    axis = a;
    used.add(face * 100 + layer);
    out.push({ face, k: AMOUNTS[Math.floor(rng() * 4)], layer });
  }
  return out;
}
