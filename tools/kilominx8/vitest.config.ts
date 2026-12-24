import { defineConfig } from 'vitest/config';

/** Runs the 8×8 Kilominx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/kilominx8/*.gen.ts'],
    testTimeout: 600_000,
  },
});
