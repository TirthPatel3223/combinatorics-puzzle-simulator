import { SCRAMBLE_LENGTH } from './config';
import { CORNERS } from './geometry';
import { type Move, SPIN } from './notation';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Random turns, as the puzzle is mixed by hand (nothing on it ever blocks), never twice about the same diagonal. The gears are
 * run by hand up to three teeth somewhere on the way, since turns alone leave their common play where it was.
 */
export function generateScramble(seed: number, length = SCRAMBLE_LENGTH): Move[] {
  const rnd = mulberry32(seed);
  const out: Move[] = [];
  let last = -1;
  while (out.length < length) {
    const corner = Math.floor(rnd() * CORNERS.length);
    if (CORNERS[corner].diagonal === last) continue;
    last = CORNERS[corner].diagonal;
    out.push({ corner, dir: rnd() < 0.5 ? 1 : -1 });
  }
  const teeth = Math.floor(rnd() * 6) - 2;
  const at = 4 + Math.floor(rnd() * (length - 8));
  out.splice(at, 0, ...Array.from({ length: Math.abs(teeth) }, (): Move => ({ corner: SPIN, dir: teeth > 0 ? 1 : -1 })));
  return out;
}
