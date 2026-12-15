import { defineConfig } from 'vitest/config';

/** Runs Skewb Mixup I render tools (not part of the normal test suite). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/skewbmixup1/*.gen.ts'],
    testTimeout: 600_000,
  },
});
