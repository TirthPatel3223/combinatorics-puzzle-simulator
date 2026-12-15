import { defineConfig } from 'vitest/config';

/** Runs the Son-Mum mesh exporter (not part of the normal test suite). */
export default defineConfig({
  test: { environment: 'node', include: ['tools/sonmum4v3/*.gen.ts'], testTimeout: 600_000 },
});
