/**
 * Scrambles of the Nautilus. Turning layers at random and then the slice mixes it badly: its 1956 arrangements hang together by a
 * thread in places, and after an even number of half turns the middle layer is always as it was. So, as in official Square-1
 * scrambles, an arrangement is drawn first, all of them alike, and then a way there is played. Only the wedges' widths count.
 */

/** A layer: its wedges in order round the axis; a wedge is its number, plus TURNED once it lies upside down. */
type Layer = readonly number[];
type Layers = readonly [Layer, Layer, Layer];
const TURNED = 100;
const CELLS = 36;
const HALF = CELLS / 2;

const own = (w: number) => w % TURNED;
/** Upside down, and so in the opposite order. */
const over = (half: Layer): Layer => half.map((w) => (w >= TURNED ? w - TURNED : w + TURNED)).reverse();
/** The same for every position of a layer. */
const settled = (l: Layer): Layer => { const at = l.reduce((b, w, i) => (own(w) < own(l[b]) ? i : b), 0); return [...l.slice(at), ...l.slice(0, at)]; };
const keyOf = (s: Layers) => s.map((l) => settled(l).join()).join('|');

/** The half turn: the first halves of the outer layers change places, that of the middle layer turns over where it is. */
const flipped = ([u, e, d]: readonly (readonly [Layer, Layer])[]): Layers => [[...over(d[0]), ...u[1]], [...over(e[0]), ...e[1]], [...over(u[0]), ...d[1]]];

export interface CoilWalk {
  /** How many half turns every arrangement is from solved, positions of the layers aside. */
  readonly depths: readonly number[];
  /** A random arrangement and a way there: for each half turn how far the layers turn before it, in tens of degrees, and how far after the last. */
  draw(rng: () => number): { readonly rounds: readonly (readonly number[])[]; readonly end: readonly number[] };
}

/**
 * `widths` are in tens of degrees, in the order of rising angle; the first wedge starts at `from`. `ways` is +1 for a layer whose turns
 * raise the angle. `rounds` half turns are played, or one more.
 */
export function coilWalk(widths: readonly number[], from: number, ways: readonly [number, number, number], rounds: number): CoilWalk {
  const N = widths.length;
  const wide = (w: number) => widths[own(w) % N];
  const start = [0, 1, 2].map((k) => widths.map((_, i) => k * N + i)) as unknown as Layers;

  /** Every straight line across a layer, from either end: the wedges on its two sides. */
  const halves = (l: Layer): (readonly [Layer, Layer])[] => l.flatMap((_, i) => {
    const round = [...l.slice(i), ...l.slice(0, i)];
    let sum = 0;
    let n = 0;
    while (sum < HALF) sum += wide(round[n++]);
    return sum === HALF ? [[round.slice(0, n), round.slice(n)] as const] : [];
  });
  /** All arrangements, each with those one half turn away. */
  const places = new Map([[keyOf(start), 0]]);
  const all: Layers[] = [start];
  const next: number[][] = [];
  for (const at of all) {
    const near = new Set<number>();
    const [us, es, ds] = at.map(halves);
    for (const u of us) for (const e of es) for (const d of ds) {
      const to = flipped([u, e, d]);
      const key = keyOf(to);
      if (!places.has(key)) { places.set(key, all.length); all.push(to); }
      near.add(places.get(key)!);
    }
    next.push([...near]);
  }
  /** How many half turns every arrangement is away from number `s`. */
  const away = (s: number) => {
    const far = all.map(() => -1);
    far[s] = 0;
    const queue = [s];
    for (const i of queue) for (const j of next[i]) if (far[j] < 0) { far[j] = far[i] + 1; queue.push(j); }
    return far;
  };
  const depths = away(0);
  /** Fewer than three half turns are no scramble. */
  const goals = depths.flatMap((d, i) => (d >= 3 ? [i] : []));

  return {
    depths,
    draw(rng) {
      const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
      const goal = pick(goals);
      const far = away(goal);
      // Every half turn changes an arrangement's side, odd or even; so the number of them must fit.
      const total = [rounds, rounds + 1].find((n) => (n - depths[goal]) % 2 === 0)!;
      let layers = start;
      let at = [from, from, from];
      const out: number[][] = [];
      for (let left = total; left > 0; left--) {
        /** Per layer: the turns that bring an edge to the slice on both sides, with the halves that makes. */
        const open = layers.map((l, k) => halves(l).map((h) => {
          let edge = at[k];
          for (const w of l) { if (w === h[0][0]) break; edge += wide(w); }
          const turn = (((-edge * ways[k]) % CELLS) + CELLS) % CELLS;
          return { turn: turn > HALF ? turn - CELLS : turn, h };
        }));
        const plans = open[0].flatMap((u) => open[1].flatMap((e) => open[2].flatMap((d) => {
          // Without a layer turning the slice would undo itself.
          if (out.length && !u.turn && !e.turn && !d.turn) return [];
          const to = flipped([u.h, e.h, d.h]);
          return far[places.get(keyOf(to))!] < left ? [{ turns: [u.turn, e.turn, d.turn], to }] : [];
        })));
        const plan = pick(plans);
        out.push(plan.turns);
        layers = plan.to;
        // The first half now starts where the slice stands.
        at = [0, 0, 0];
      }
      return { rounds: out, end: at.map(() => Math.floor(rng() * CELLS) - HALF + 1) };
    },
  };
}
