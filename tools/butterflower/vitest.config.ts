import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/butterflower/**/*.test.ts', 'tools/butterflower/**/*.gen.ts'],
  },
});
