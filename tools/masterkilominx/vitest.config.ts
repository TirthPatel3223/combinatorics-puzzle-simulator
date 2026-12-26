import { defineConfig } from 'vitest/config';

/** Runs the Master Kilominx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/masterkilominx/*.gen.ts'],
    testTimeout: 600_000,
  },
});
