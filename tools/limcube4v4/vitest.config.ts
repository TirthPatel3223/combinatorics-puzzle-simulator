import { defineConfig } from 'vitest/config';

/** Runs the LimCube 4x4 Mixup IV mesh exporter (not part of the normal test suite). */
export default defineConfig({
  test: { environment: 'node', include: ['tools/limcube4v4/*.gen.ts'], testTimeout: 600_000 },
});
