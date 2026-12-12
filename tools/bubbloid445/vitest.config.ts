import { defineConfig } from 'vitest/config';

/** Runs the Bubbloid 4×4×5's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/bubbloid445/*.gen.ts'],
    testTimeout: 600_000,
  },
});
