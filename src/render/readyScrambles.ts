import { geometryFile, geometryKey } from './bakedFiles';

/**
 * Some scrambles take a second or more to find. `npm run bake` finds a few dozen of them for each such puzzle, with the very same
 * code, and stores them as `<puzzle>.scrambles-<hash>.geo`. The first click on Scramble plays one of those at once; the engines
 * that find scrambles in a worker have a new one ready by the next click, the others go on with the stored ones first.
 *
 * What a generator returns must be plain data (JSON) for this.
 */
const pools = new Map<string, unknown[]>();

const pageKey = (): string => {
  const params = new URLSearchParams(location.search);
  return geometryKey(params.get('puzzle') ?? 'cuboids', params);
};

/** Fetches the stored scrambles of a puzzle, if it has any. */
export async function loadScrambles(key: string): Promise<void> {
  const file = pools.has(key) ? null : geometryFile(`${key}.scrambles`);
  if (!file) return;
  try {
    pools.set(key, JSON.parse(new TextDecoder().decode(await file)) as unknown[]);
  } catch (e) {
    console.warn('The stored scrambles did not load:', e);
  }
}

/** A stored scramble that has not been played on this page, or null. `make` is how `engine` finds a new one. */
export function readyScramble<T>(engine: string, make: () => T): T | null {
  if (import.meta.env.DEV && '__bakeScrambles' in globalThis) {
    Object.assign(globalThis, { __scrambler: { engine, make } });
    return null;
  }
  if (typeof location === 'undefined') return null;
  const key = pageKey();
  const pool = pools.get(key);
  if (pool?.length) return pool.splice(Math.floor(Math.random() * pool.length), 1)[0] as T;
  // The app may have changed to another puzzle without a new page.
  void loadScrambles(key);
  return null;
}

/** For engines without a worker: a stored scramble, or a new one when they are used up. */
export const scrambleNow = <T>(engine: string, make: () => T): T => readyScramble(engine, make) ?? make();
