import { defineConfig } from 'vitest/config';

/** Runs the Petaminx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/petaminx/*.gen.ts'],
    testTimeout: 600_000,
  },
});
