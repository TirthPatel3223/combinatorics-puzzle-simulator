import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tools/andromeda/**/*.test.ts', 'tools/andromeda/**/*.gen.ts'] } });
