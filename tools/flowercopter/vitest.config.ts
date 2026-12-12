import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/flowercopter/**/*.gen.ts'],
    testTimeout: 120_000,
  },
});
