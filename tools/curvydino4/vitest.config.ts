import { defineConfig } from 'vitest/config';

/** Runs the AJ 4x4 Curvy Dinominx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/curvydino4/*.gen.ts'],
    testTimeout: 600_000,
  },
});
