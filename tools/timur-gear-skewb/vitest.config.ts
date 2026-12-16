import { defineConfig } from 'vitest/config';

/** Runs the Timur Gear Skewb's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/timur-gear-skewb/*.gen.ts'],
    testTimeout: 600_000,
  },
});
