import { defineConfig } from 'vitest/config';

/** Runs standalone 3D mesh export for Quantum Cube V4 photo-layover verification (excluded from normal `npm test`). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/quantum4/*.gen.ts'],
    testTimeout: 120_000,
  },
});
