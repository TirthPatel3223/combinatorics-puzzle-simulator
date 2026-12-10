import { defineConfig } from 'vitest/config';

/** Runs the Duo Axis Cube tool scripts (search, mesh export, favicon); not part of `npm test`. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/duoaxis/*.gen.ts'],
    testTimeout: 300_000,
  },
});
