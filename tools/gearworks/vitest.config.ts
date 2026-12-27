import { defineConfig } from 'vitest/config';
/** Runs the generators in this folder: npx vitest run --config tools/gearworks/vitest.config.ts */
export default defineConfig({ test: { include: ['tools/gearworks/*.gen.ts'], testTimeout: 110_000 } });
