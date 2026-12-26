import { geometryFile } from './bakedFiles';
import { unpackGeometry } from './geometryFile';

type Sink = (group: string, key: string, bytes: Uint8Array, triangles: { before: number; after: number }) => void;

/**
 * The geometry that `build` makes, from its ready-made file if there is one. Cutting the pieces takes a second or more in the browser,
 * so `npm run bake` does it once and stores the result in public/geometry.
 *
 * `group` names the engine: its files count as long as the code behind them is unchanged (tools/bake/groups.mjs), and vite leaves
 * out those of a changed engine. Then, and when a file does not load, the pieces are cut here as before.
 * `key` is the puzzle's id in the page address (see `geometryKey`), or null for a variation nobody stores.
 */
export async function baked<T>(group: string, key: string | null, build: () => Promise<T>): Promise<T> {
  const sink = import.meta.env.DEV ? (globalThis as { __bake?: Sink }).__bake : undefined;
  if (import.meta.env.DEV && sink && key !== null) {
    Object.assign(globalThis, { __baking: true });
    const triangles = { before: 0, after: 0 };
    const { packGeometry } = await import('./geometryPack');
    const bytes = await packGeometry(await build(), triangles);
    sink(group, key, bytes, triangles);
    return unpackGeometry(bytes) as T;
  }
  const file = key === null ? null : geometryFile(key);
  if (file) {
    try {
      return unpackGeometry(await file) as T;
    } catch (e) {
      console.warn('Cutting the pieces here, their stored geometry did not load:', e);
    }
  }
  return build();
}
