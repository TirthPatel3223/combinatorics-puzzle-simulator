import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/shuangfeiyan/**/*.test.ts', 'tools/shuangfeiyan/**/*.gen.ts'],
  },
});
