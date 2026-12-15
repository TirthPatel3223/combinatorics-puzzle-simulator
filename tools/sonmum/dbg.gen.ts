import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';

it('dbg', () => {
  const d = 0.2778, D = (1 - d) / Math.SQRT2;
  const spec = { ...getMixupSpec('son-mum-v2'), tCut: d, tOut: D };
  const s = MixupState.solved(spec);
  const c = s.pieces.find((p) => p.label === 'Corner-UFR')!;
  console.log('corner min coord', Math.min(...c.poly.vertices.map((v) => v[0])), 'expected D', D);
  const t = s.clone(); t.turn('E', 1);
  const m = t.checkTurn('M', 1);
  console.log('M after E1 ok?', m.ok, m.ok ? '' : m.blockers.map((i) => t.pieces[i].label).join(','));
  const r = t.checkTurn('R', 1);
  console.log('R after E1 ok?', r.ok, r.ok ? '' : r.blockers.map((i) => t.pieces[i].label).slice(0, 12).join(','));
  // x' extents of the rotated F-centre column cells
  for (const lab of ['Center-F', 'SonEdge-F-U', 'SonEdge-F-R', 'SonEdge-F-L', 'SonCorner-F-RU']) {
    const i = t.pieces.findIndex((p) => p.label === lab);
    if (i < 0) continue;
    const vs = t.worldVertices(i).map((v) => v[0]);
    console.log(lab, 'x range', Math.min(...vs).toFixed(3), Math.max(...vs).toFixed(3));
  }
});
