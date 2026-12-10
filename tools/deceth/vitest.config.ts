import { defineConfig } from 'vitest/config';

/** Runs the DeCETH mesh export used by layover.py (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/deceth/*.gen.ts'],
    testTimeout: 600_000,
  },
});
