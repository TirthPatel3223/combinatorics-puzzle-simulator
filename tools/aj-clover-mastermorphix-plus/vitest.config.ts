import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tools/aj-clover-mastermorphix-plus/**/*.gen.ts'],
  },
});
