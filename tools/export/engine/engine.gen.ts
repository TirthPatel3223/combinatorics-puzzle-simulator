/**
 * Export puzzles through their EngineAdapter (adapter.ts) with the generic harness (harness.ts).
 *
 *   PUZZLE=megaminx npx vitest run --config tools/export/engine/vitest.config.ts engine
 *   PUZZLE=megaminx,elite-skewb ...     several;  PUZZLE=all ...  every adapter
 * Budgets: MAX_SHAPES (default 200000), MAX_SECONDS (default 3600), ARRIVAL_CHECKS (2000), CHECK_WALKS (20),
 * WALK_LENGTH (200). Output: tools/export/out/engine/<id>/ (or EXPORT_DIR/<id>), with result.json (the summary) in it.
 *
 * An adapter module in adapters/ exports `adapter` (one puzzle) or `adapters` (a catalog of several).
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import type { AnyAdapter } from './adapter';
import { exportEngine } from './harness';

const OUT = process.env.EXPORT_DIR ?? join(__dirname, '../out/engine');
const num = (k: string, d: number): number => (process.env[k] ? Number(process.env[k]) : d);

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

it('exports the requested puzzles', async () => {
  const want = (process.env.PUZZLE ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!want.length) throw new Error('set PUZZLE=<id>[,<id>...] or PUZZLE=all');
  const adapters = await allAdapters();
  const chosen = want.includes('all') ? adapters : adapters.filter((a) => want.includes(a.id));
  const missing = want.filter((w) => w !== 'all' && !adapters.some((a) => a.id === w));
  if (missing.length) throw new Error(`no adapter for ${missing.join(', ')}; have ${adapters.map((a) => a.id).join(', ')}`);
  mkdirSync(OUT, { recursive: true });
  const logFile = join(OUT, 'export.log');
  const log = (msg: string) => {
    console.log(msg);
    appendFileSync(logFile, msg + '\n');
  };
  for (const a of chosen) {
    let result: unknown;
    log(`${new Date().toISOString()} exporting ${a.id} (${a.title})`);
    try {
      result = exportEngine(a, {
        out: join(OUT, a.id),
        maxShapes: num('MAX_SHAPES', 200_000),
        maxSeconds: num('MAX_SECONDS', 3600),
        arrivalChecks: num('ARRIVAL_CHECKS', 2000),
        checkWalks: num('CHECK_WALKS', 20),
        walkLength: num('WALK_LENGTH', 200),
        seed: num('SEED', 20261216),
        log,
      });
    } catch (err) {
      log(`  ${a.id}: FAILED: ${(err as Error).stack ?? err}`);
      result = { id: a.id, error: String((err as Error).message ?? err) };
    }
    mkdirSync(join(OUT, a.id), { recursive: true });
    writeFileSync(join(OUT, a.id, 'result.json'), JSON.stringify(result, null, 1));
  }
});
