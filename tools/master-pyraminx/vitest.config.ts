import { defineConfig } from 'vitest/config';

/** Runs the Master Pyraminx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/master-pyraminx/*.gen.ts'],
    testTimeout: 600_000,
  },
});
