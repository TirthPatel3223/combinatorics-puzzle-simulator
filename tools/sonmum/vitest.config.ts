import { defineConfig } from 'vitest/config';

/** Runs the Son-Mum tool scripts (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/sonmum/*.gen.ts'],
    testTimeout: 600_000,
  },
});
