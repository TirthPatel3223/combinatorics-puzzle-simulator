import { SCRAMBLE_LENGTH } from './config';
import { CORNERS } from './geometry';
import type { Move } from './notation';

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
const AMOUNTS = [1, -1, 2, -2, 3, -3, 4] as const;

/**
 * Random turns. Nothing on this puzzle ever blocks, so that is how it is mixed by hand. The same corner never
 * comes twice in a row, nor again right after its opposite, whose turns commute with it.
 */
export function generateScramble(seed: number, length = SCRAMBLE_LENGTH): Move[] {
  const rnd = mulberry32(seed);
  const out: Move[] = [];
  while (out.length < length) {
    const i = Math.floor(rnd() * 6);
    const last = out.at(-1);
    const l = last ? CORNERS.indexOf(last.corner) : -1;
    const l2 = out.length > 1 ? CORNERS.indexOf(out[out.length - 2].corner) : -1;
    if (i === l || (i === l2 && (i ^ 1) === l)) continue;
    out.push({ corner: CORNERS[i], amount: AMOUNTS[Math.floor(rnd() * AMOUNTS.length)] });
  }
  return out;
}
