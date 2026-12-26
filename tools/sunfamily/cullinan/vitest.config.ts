import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { root: process.cwd(), include: ['tools/sunfamily/cullinan/*.gen.ts'], testTimeout: 1_800_000 },
});
