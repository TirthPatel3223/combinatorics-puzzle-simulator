import { defineConfig } from 'vitest/config';

/** Runs the generators in tools/rungs, which are not part of the normal test suite. */
export default defineConfig({
  test: { environment: 'node', include: ['tools/rungs/*.gen.ts'], testTimeout: 120_000 },
});
