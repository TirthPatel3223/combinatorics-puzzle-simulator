import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { root: process.cwd(), include: ['tools/twins-skewb/*.gen.ts'], testTimeout: 600_000 },
});
