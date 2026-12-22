/** Every adapter module in adapters/, loaded one by one. */
import type { AnyAdapter } from './adapter';

type AdapterModule = { adapter?: AnyAdapter; adapters?: AnyAdapter[] };
// lazy: one adapter that fails to load (someone else's work in progress) must not stop the others
const modules = import.meta.glob(['./adapters/*.ts', '!./adapters/*.test.ts']) as Record<string, () => Promise<AdapterModule>>;

export async function allAdapters(log: (msg: string) => void = console.log): Promise<AnyAdapter[]> {
  const out: AnyAdapter[] = [];
  for (const [file, load] of Object.entries(modules)) {
    try {
      const mod = await load();
      if (mod.adapter) out.push(mod.adapter);
      if (mod.adapters) out.push(...mod.adapters);
    } catch (err) {
      log(`  (skipped ${file}: it does not load: ${(err as Error).message})`);
    }
  }
  return out;
}
