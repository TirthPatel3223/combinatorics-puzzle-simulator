import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tools/voidpent/**/*.gen.ts'], testTimeout: 600_000 },
});
