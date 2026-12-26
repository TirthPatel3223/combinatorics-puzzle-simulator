import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tools/octahedra/*.gen.ts'], testTimeout: 600_000 },
});
