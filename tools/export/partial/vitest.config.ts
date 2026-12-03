import { defineConfig } from 'vitest/config';

/**
 * Runs the shape-graph exporter for jumbling and bandaged puzzles (tools/export/partial), not part of the
 * normal test suite. The breadth-first search can take hours, so the timeout is long; it is kept apart
 * from tools/export/vitest.config.ts (10-minute timeout, run with every Tangram export).
 *
 *   VARIANT=curvy-copter npx vitest run --config tools/export/partial/vitest.config.ts shapes
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/export/partial/*.gen.ts'],
    testTimeout: 24 * 3600 * 1000,
    hookTimeout: 24 * 3600 * 1000,
    pool: 'forks',
    // one file at a time: each export uses all the memory it is given
    fileParallelism: false,
    // the memo tables live on the JavaScript heap (HEAP_MB to change it)
    execArgv: [`--max-old-space-size=${process.env.HEAP_MB ?? 16384}`],
  },
});
