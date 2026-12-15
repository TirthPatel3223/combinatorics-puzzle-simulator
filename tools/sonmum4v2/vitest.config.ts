import { defineConfig } from 'vitest/config';

/** Runs the Son-Mum 4x4 V2 exploration / export tools (not part of the normal test suite). */
export default defineConfig({
  test: { environment: 'node', include: ['tools/sonmum4v2/*.gen.ts'], testTimeout: 900_000 },
});
