import { defineConfig } from 'vitest/config';

/** Runs the Bubbloid's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/bubbloid/*.gen.ts'],
    testTimeout: 600_000,
  },
});
