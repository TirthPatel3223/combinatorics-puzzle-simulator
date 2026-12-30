import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/hungarian/**/*.gen.ts'], testTimeout: 600000 } });
