import { defineConfig } from 'vitest/config';

/** Runs standalone 3D mesh export & favicon SVG generation for Pitcher Insanity Cube (excluded from normal `npm test`). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/insanity/*.gen.ts'],
    testTimeout: 120_000,
  },
});
