/**
 * Finding the pieces of some puzzles from their cuts takes a second or more: the solid is sampled spot by spot. `npm run bake`
 * does it once and stores what was found next to the geometry, in `<puzzle>.model-<hash>.geo` (JSON).
 *
 * An engine wraps the slow part in `stored('name', …)` and the making of a puzzle in `forPuzzle(id, …)`. The page calls
 * `loadModel(id)` first (loadModel.ts) and passes `storedModel(id)` on to its scramble worker. Without a file, or when the engine's code has changed since, everything is worked out as before.
 */
export type Parts = Record<string, unknown>;
const loaded = new Map<string, Parts>();
let current: { readonly key: string; readonly used: Set<string> } | null = null;

/** The baker's view of it: every part that was worked out. */
export type Recorder = (key: string, part: string, value: unknown) => void;
let recorder: Recorder | null = null;
export const recordParts = (r: Recorder | null): void => {
  recorder = r;
};

const TYPED = { Float64Array, Int32Array } as const;
/** Ten digits: the engines tell points and planes apart by a ten-millionth at the closest. */
const digits = (x: number): number => Number(x.toPrecision(10)) + 0;
/** JSON for plain values and those two kinds of array. */
export const encodeParts = (parts: Parts): string =>
  JSON.stringify(parts, (_, v: unknown) => {
    for (const [name, Kind] of Object.entries(TYPED)) if (v instanceof Kind) return { $: name, v: Array.from(v) };
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw new Error('A number that JSON cannot hold');
      return digits(v);
    }
    if (typeof v === 'function') throw new Error('A function cannot be stored');
    return v;
  });
export const decodeParts = (text: string): Parts =>
  // Looking at every number takes far longer than reading them.
  !text.includes('{"$":') ? (JSON.parse(text) as Parts) :
  JSON.parse(text, (_, v: unknown) => {
    const o = v as { $?: keyof typeof TYPED; v: number[] } | null;
    return o && typeof o === 'object' && o.$ ? TYPED[o.$].from(o.v) : v;
  }) as Parts;

/** Where to look for a model that nobody has provided yet: the tests read the files from the disk (tests/setup.ts). */
let source: ((key: string) => Parts | undefined) | null = null;
export const modelsFrom = (look: typeof source): void => {
  source = look;
};

export const storedModel = (key: string): Parts | undefined => {
  if (source && !loaded.has(key)) provideModel(key, source(key));
  return loaded.get(key);
};
export const provideModel = (key: string, parts: Parts | undefined): void => void (parts && loaded.set(key, parts));

/** What `make` finds with `stored` belongs to this puzzle. */
export function forPuzzle<T>(key: string, make: () => T): T {
  const outer = current;
  current = { key, used: new Set() };
  try {
    return make();
  } finally {
    current = outer;
  }
}

/** The value of `make`, from the puzzle's file if it is there. It must depend on nothing but the puzzle. */
export function stored<T>(part: string, make: () => T): T {
  if (!current) return make();
  const { key, used } = current;
  if (used.has(part)) throw new Error(`${key}: two parts are called ${part}`);
  used.add(part);
  const known = recorder ? undefined : storedModel(key);
  if (known && Object.hasOwn(known, part)) return known[part] as T;
  const value = make();
  recorder?.(key, part, value);
  return value;
}

/** Numbers as short as the pieces need them: a millionth of the puzzle's size is far below any gap. */
export const short = (x: number): number => Math.round(x * 1e6) / 1e6 + 0;
