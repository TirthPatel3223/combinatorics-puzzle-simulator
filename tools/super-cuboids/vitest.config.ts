import { defineConfig } from 'vitest/config';

/** Runs the mesh exporter of the photo layovers (not part of the normal test suite). */
export default defineConfig({ test: { environment: 'node', include: ['tools/super-cuboids/*.gen.ts'], testTimeout: 300_000 } });
