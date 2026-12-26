import { defineConfig } from 'vitest/config';

/** Runs the Teraminx's tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/teraminx/*.gen.ts'],
    testTimeout: 600_000,
  },
});
