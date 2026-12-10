import { defineConfig } from 'vitest/config';

/** Runs standalone 3D mesh export for Sun Cube photo-layover verification (excluded from normal `npm test`). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/sun/*.gen.ts'],
    testTimeout: 120_000,
  },
});
