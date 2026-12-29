import { GRIPS, type Turn, cycle } from './state';

/** Nothing on this ball ever blocks, and plain turns reach every arrangement, so random turns mix it. How many it takes: docs/masterball.md. */
export const SCRAMBLE_TURNS = 40;

/** Random turns, none of which undoes, repeats or only adds to the one before. */
export function scramble(random: () => number = Math.random, turns = SCRAMBLE_TURNS): Turn[] {
  const below = (n: number) => Math.floor(random() * n);
  const out: Turn[] = [];
  /** Layers turned since the last flip: they do not get in each other's way, so a second turn of one would be wasted. */
  let layers: number[] = [];
  let flipped = -1;
  while (out.length < turns) {
    const grip = below(2) ? below(4) : 4 + below(8);
    const { layer, from } = GRIPS[grip];
    if (layer !== undefined) {
      if (layers.includes(grip)) continue;
      layers.push(grip);
      flipped = -1;
      const k = 1 + below(cycle(grip) - 1);
      out.push({ grip, steps: 2 * k > cycle(grip) ? k - cycle(grip) : k });
    } else {
      // The same half again, or the opposite one, which would only turn the whole ball over.
      if (flipped >= 0 && (from! - flipped) % 4 === 0) continue;
      flipped = from!;
      layers = [];
      out.push({ grip, steps: 1 });
    }
  }
  return out;
}
