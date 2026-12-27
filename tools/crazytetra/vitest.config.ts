import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/crazytetra/**/*.gen.ts'], testTimeout: 600000 } });
