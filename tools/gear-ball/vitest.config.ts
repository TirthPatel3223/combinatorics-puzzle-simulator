import { defineConfig } from 'vitest/config';

/** Runs the Gear Ball layover tooling (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/gear-ball/*.gen.ts'],
    testTimeout: 600_000,
  },
});
