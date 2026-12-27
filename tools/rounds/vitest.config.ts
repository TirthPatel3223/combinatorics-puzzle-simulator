import { defineConfig } from 'vitest/config';
import { bakedGeometry } from '../bake/plugin.mjs';
export default defineConfig({ plugins: [bakedGeometry()], test: { include: ['tools/rounds/**/*.gen.ts'], testTimeout: 600000 } });
