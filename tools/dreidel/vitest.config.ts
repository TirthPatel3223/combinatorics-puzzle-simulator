import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { root: process.cwd(), include: ['tools/dreidel/*.gen.ts'], testTimeout: 600_000 },
});
