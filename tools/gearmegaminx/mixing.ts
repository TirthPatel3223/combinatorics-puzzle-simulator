import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { NEIGHBOURS, gearMegaminxScramble, mixing } from '../../src/gearmegaminx/scramble';
import { mulberry32 } from '../../src/puzzle/moves';

/** Averages over many seeds; `raw` leaves out the redrawing of weak scrambles. */
export function measure(seeds: number, raw = false) {
  const kinds = Object.keys(NEIGHBOURS);
  const all = Array.from({ length: seeds }, (_, i) => {
    const rng = mulberry32(i + 1);
    return mixing(Gear3State.solved(MODEL).applyAll(raw ? generateGear3Scramble(MODEL, rng) : gearMegaminxScramble(rng)));
  });
  const mean = (f: (m: (typeof all)[number]) => number) => +(all.reduce((a, m) => a + f(m), 0) / seeds).toFixed(3);
  return {
    together: Object.fromEntries(kinds.map((k) => [k, mean((m) => m.together[k] / NEIGHBOURS[k].length)])) as Record<string, number>,
    chunkMean: mean((m) => m.chunk),
    chunkMax: Math.max(...all.map((m) => m.chunk)),
    calmestMean: mean((m) => m.calmest),
    calmestMax: Math.max(...all.map((m) => m.calmest)),
  };
}
