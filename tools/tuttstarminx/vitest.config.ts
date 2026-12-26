import { defineConfig } from 'vitest/config';

/** Runs the Tutt-Starminx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/tuttstarminx/*.gen.ts'],
    testTimeout: 600_000,
  },
});
