import { defineConfig } from 'vitest/config';

/** Runs the Time Machine's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/timemachine/*.gen.ts'],
    testTimeout: 600_000,
  },
});
