import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/bauhinia2/**/*.gen.ts'],
  },
});
