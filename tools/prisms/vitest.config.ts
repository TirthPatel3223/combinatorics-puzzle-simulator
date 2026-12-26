import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/prisms/**/*.gen.ts'], testTimeout: 600000 } });
