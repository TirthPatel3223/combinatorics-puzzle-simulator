/**
 * Sticker frames (centre, normal) of the three Copter puzzles, whose solver models hold no geometry. Their sticker order is
 * the app's: piece by piece, sticker by sticker. Read by export_rungs.py.
 *
 * Run: npx vitest run --config tools/rungs/vitest.config.ts      Output: tools/rungs/out/copter-frames.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { FACE_NORMAL as CURVY_NORMAL } from '../../src/curvy/geometry';
import { buildModel as buildCurvy } from '../../src/curvy/pieces';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';
import { FACE_NORMAL } from '../../src/skewbycopter/geometry';
import { buildModel as buildSkewby } from '../../src/skewbycopter/pieces';

/** Mean of the points that lie on the cube face with normal n. */
function centreOn(points: readonly Vec3[], n: Vec3): Vec3 {
  const on = points.filter((p) => Math.abs(dot(p, n) - 1) < 1e-6);
  if (!on.length) throw new Error('no points on the sticker');
  return [0, 1, 2].map((k) => on.reduce((s, p) => s + p[k], 0) / on.length) as unknown as Vec3;
}

it('writes the Copter sticker frames', () => {
  const curvy = (id: 'cc' | 'plus') => {
    const model = buildCurvy(id);
    return model.pieces.flatMap((p) => {
      const s = model.shapes[p.shape].samples;
      const pts = Array.from({ length: s.count }, (_, i): Vec3 => [s.pts[3 * i], s.pts[3 * i + 1], s.pts[3 * i + 2]]);
      return p.stickers.map((st) => [
        ...mat3Vec(p.home, centreOn(pts, CURVY_NORMAL[st.face])),
        ...mat3Vec(p.home, CURVY_NORMAL[st.face]),
      ]);
    });
  };
  const skewby = buildSkewby();
  const out = {
    curvy_copter_home: curvy('cc'),
    curvy_copter_plus_home: curvy('plus'),
    skewby_copter_plus_home: skewby.pieces.flatMap((p) =>
      p.stickers.map((st) => [
        ...mat3Vec(p.home, centreOn(skewby.shapes[p.shape].hull, FACE_NORMAL[st.face])),
        ...mat3Vec(p.home, FACE_NORMAL[st.face]),
      ]),
    ),
  };
  mkdirSync(join(__dirname, 'out'), { recursive: true });
  writeFileSync(join(__dirname, 'out/copter-frames.json'), JSON.stringify(out));
});
