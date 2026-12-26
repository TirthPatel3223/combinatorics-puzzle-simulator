import { defineConfig } from 'vitest/config';

/** Writes the meshes for the photo layover (not part of the normal test suite). */
export default defineConfig({
  test: { environment: 'node', include: ['tools/bigcubes/*.gen.ts'], testTimeout: 600_000 },
});
