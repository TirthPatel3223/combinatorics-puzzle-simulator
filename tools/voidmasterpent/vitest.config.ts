import { defineConfig } from 'vitest/config';

/** Runs this puzzle's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/voidmasterpent/*.gen.ts'],
    testTimeout: 600_000,
  },
});
