import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['tools/gearocta/*.gen.ts'], testTimeout: 600_000 },
});
