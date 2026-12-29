import { defineConfig } from 'vitest/config';

/** Runs the OS Cube's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/oscube/*.gen.ts'],
    testTimeout: 600_000,
  },
});
