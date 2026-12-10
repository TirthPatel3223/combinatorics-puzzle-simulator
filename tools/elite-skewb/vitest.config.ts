import { defineConfig } from 'vitest/config';

/** Runs the Elite Skewb's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/elite-skewb/*.gen.ts'],
    testTimeout: 600_000,
  },
});
