import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tools/jumble/**/*.gen.ts'], testTimeout: 1_800_000 },
});
