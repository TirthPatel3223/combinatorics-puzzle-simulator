import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/bandaged/**/*.gen.ts'], testTimeout: 600000 } });
