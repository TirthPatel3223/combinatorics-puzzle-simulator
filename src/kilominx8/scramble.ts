/**
 * Scrambling: random face and slice turns, played move by move from solved and listed line by line.
 * Each turn is one of the 12 faces' outer (R), second (2R), third (3R) or fourth layer (4R), turned one
 * or two fifths either way. Turns about one axis commute, so a run of turns about one axis never turns the same
 * layer twice (it would merge into one turn); the slice turns are what move the centre pieces. Nothing
 * ever blocks, so no search is needed; tools/kilominx8/mixing.gen.ts measures how far it mixes and
 * sets the number of lines.
 */

import { TIMING } from './config';
import { FACE_COUNT, type Move, opposite } from './geometry';

export type Rng = () => number;

export const MOVES_PER_LINE = 10;

const AMOUNTS = [1, -1, 2, -2] as const;
/** Layers a scramble turns: the face and its three slices. */
export const SCRAMBLED_LAYERS = 4;

/** The axis a face turns about: the lower of the face and its opposite. */
const axisOf = (f: number): number => Math.min(f, opposite(f));

export function scrambleLines(rng: Rng = Math.random, lines: number = TIMING.scrambleLines): Move[][] {
  const out: Move[][] = [];
  let axis = -1;
  /** Layers ("face:layer") already turned in the current run about `axis`. */
  let used = new Set<string>();
  for (let l = 0; l < lines; l++) {
    const line: Move[] = [];
    for (let j = 0; j < MOVES_PER_LINE; j++) {
      let face: number;
      let layer: number;
      do {
        face = Math.floor(rng() * FACE_COUNT);
        layer = Math.floor(rng() * SCRAMBLED_LAYERS);
      } while (axisOf(face) === axis && used.has(`${face}:${layer}`));
      if (axisOf(face) !== axis) {
        axis = axisOf(face);
        used = new Set();
      }
      used.add(`${face}:${layer}`);
      line.push({ face, k: AMOUNTS[Math.floor(rng() * AMOUNTS.length)], layer });
    }
    out.push(line);
  }
  return out;
}

export const scrambleMoves = (rng: Rng = Math.random, lines?: number): Move[] => scrambleLines(rng, lines).flat();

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
