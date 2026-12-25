/**
 * Scrambling: random face and slice turns, played move by move from solved and listed. There are 18
 * layers: the twelve faces (R) and the middle layer of each of the six axes (2R), each turned one or two
 * fifths either way. Turns about one axis commute, so a run of turns about one axis never turns the same
 * layer twice (it would merge into one turn). Nothing ever blocks, so no search is needed;
 * tools/voidmasterpent/mixing.gen.ts measures how far it mixes and sets the length.
 */

import { TIMING } from './config';
import { FACE_COUNT, type Move, opposite } from './geometry';

export type Rng = () => number;

const AMOUNTS = [1, -1, 2, -2] as const;

/** The axis a face turns about: the lower of the face and its opposite. */
export const axisOf = (f: number): number => Math.min(f, opposite(f));

/** The 18 layers that can turn: every face, and every axis's middle named by its lower face. */
export const LAYERS: readonly { readonly face: number; readonly layer: number }[] = [
  ...Array.from({ length: FACE_COUNT }, (_, face) => ({ face, layer: 0 })),
  ...Array.from({ length: FACE_COUNT }, (_, face) => face)
    .filter((f) => axisOf(f) === f)
    .map((face) => ({ face, layer: 1 })),
];

export function scrambleMoves(rng: Rng = Math.random, length: number = TIMING.scrambleMoves): Move[] {
  const out: Move[] = [];
  let axis = -1;
  /** Layers ("face:layer") already turned in the current run about `axis`. */
  let used = new Set<string>();
  while (out.length < length) {
    const { face, layer } = LAYERS[Math.floor(rng() * LAYERS.length)];
    const key = `${face}:${layer}`;
    if (axisOf(face) === axis && used.has(key)) continue;
    if (axisOf(face) !== axis) {
      axis = axisOf(face);
      used = new Set();
    }
    used.add(key);
    out.push({ face, k: AMOUNTS[Math.floor(rng() * AMOUNTS.length)], layer });
  }
  return out;
}

/** A small seeded generator for tests and reproducible scrambles. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}
