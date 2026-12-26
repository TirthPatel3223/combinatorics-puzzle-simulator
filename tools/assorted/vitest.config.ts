import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/assorted/**/*.gen.ts'], testTimeout: 600000 } });
