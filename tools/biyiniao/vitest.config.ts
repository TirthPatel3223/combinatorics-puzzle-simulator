import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/biyiniao/**/*.test.ts', 'tools/biyiniao/**/*.gen.ts'],
  },
});
