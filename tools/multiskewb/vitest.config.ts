import { defineConfig } from 'vitest/config';

/** Runs the Multi-Skewb's render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/multiskewb/*.gen.ts'],
    testTimeout: 600_000,
  },
});
