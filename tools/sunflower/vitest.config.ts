import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 30000,
    include: ['tools/sunflower/**/*.test.ts', 'tools/sunflower/**/*.gen.ts'],
  },
});
