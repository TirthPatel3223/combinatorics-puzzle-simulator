import { defineConfig } from 'vitest/config';

/** Runs the DaYan 7x7 Skewb's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/dayan-7x7-skewb/*.gen.ts'],
    testTimeout: 600_000,
  },
});
