import { defineConfig } from 'vitest/config';

/**
 * Runs the generic engine exporter (tools/export/engine), not part of the normal test suite.
 *
 *   PUZZLE=megaminx npx vitest run --config tools/export/engine/vitest.config.ts
 *   PUZZLE=all ...                      every adapter in tools/export/engine/adapters
 *   adapter self-tests only (fast):     npx vitest run --config tools/export/engine/vitest.config.ts adapters
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/export/engine/*.gen.ts', 'tools/export/engine/adapters/*.test.ts'],
    testTimeout: 24 * 3600 * 1000,
    hookTimeout: 24 * 3600 * 1000,
    pool: 'forks',
    fileParallelism: false,
    execArgv: [`--max-old-space-size=${process.env.HEAP_MB ?? 12288}`],
  },
});
