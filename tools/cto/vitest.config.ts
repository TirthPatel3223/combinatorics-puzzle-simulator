import { defineConfig } from 'vitest/config';

/** Runs the CTO tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/cto/*.gen.ts'],
    testTimeout: 600_000,
  },
});
