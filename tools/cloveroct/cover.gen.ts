/** Which sets of cuts meet at random points: every point must be in exactly one piece. npx vitest run -c tools/cloveroct/vitest.config.ts cover */
import { it } from 'vitest';
import { CORE_RADIUS } from '../../src/cloveroct/config';
import { AXES, bodyValue, NEIGHBOURS } from '../../src/cloveroct/geometry';
import { PIECES, PIECE_COUNT, SHAPES, STICKER_COUNT, inCap, inShape } from '../../src/cloveroct/pieces';
import { seededRng } from '../../src/cloveroct/rng';
import { type Vec3, length, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

it('cover', () => {
  console.log(PIECE_COUNT, STICKER_COUNT, SHAPES.map((s, k) => `${s.name} ${PIECES.filter((p) => p.shape === k).length}`).join(', '), 'neighbours', NEIGHBOURS[0].length);
  const rng = seededRng(4);
  const bad = new Map<string, number>();
  let tested = 0;
  while (tested < 40000) {
    const p: Vec3 = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
    const r = length(p);
    if (bodyValue(p) > 1 || r < CORE_RADIUS) continue;
    tested++;
    const own = PIECES.filter(({ shape, orientation }) => {
      return inShape(SHAPES[shape], mat3Vec(mat3Transpose(orientation), p));
    });
    if (own.length === 1) continue;
    const k = `${own.map((o) => SHAPES[o.shape].name).sort().join('+') || 'none'} discs ${AXES.filter((a) => inCap(p, a)).length} depth ${bodyValue(p) > 0.9 ? 'surface' : r < 0.55 ? 'deep' : 'mid'}`;
    bad.set(k, (bad.get(k) ?? 0) + 1);
  }
  console.log([...bad].sort((a, b) => b[1] - a[1]).slice(0, 20));
});
