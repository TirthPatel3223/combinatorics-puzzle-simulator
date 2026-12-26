import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/icosa/**/*.gen.ts'], testTimeout: 600000 } });
