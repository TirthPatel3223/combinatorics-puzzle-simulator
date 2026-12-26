import { defineConfig } from 'vitest/config';

/** Runs the Master CTO tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/master-cto/*.gen.ts'],
    testTimeout: 600_000,
  },
});
