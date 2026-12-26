import { defineConfig } from 'vitest/config';

/** CONE, APEX and MARGIN build another model, as a control for the photo layover. */
const { CONE, APEX, MARGIN } = process.env;

export default defineConfig({
  plugins: [
    {
      name: 'wrong-cone',
      transform(code, id) {
        if (!id.endsWith('src/cloveroctahedron/config.ts')) return;
        let out = code;
        if (CONE) out = out.replace(/CONE_ANGLE = [\d.]+/, `CONE_ANGLE = ${CONE}`);
        if (APEX) out = out.replace(/APEX = [\d.]+/, `APEX = ${APEX}`);
        if (MARGIN) out = out.replace(/stickerMarginMm: [\d.]+/, `stickerMarginMm: ${MARGIN}`);
        return out;
      },
    },
  ],
  test: {
    // The cache on disk does not see the variables above, and is shared with every other tool and test.
    fsModuleCache: false,
    include: ['tools/cloveroctahedron/**/*.gen.ts'],
  },
});
