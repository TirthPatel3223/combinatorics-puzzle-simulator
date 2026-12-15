import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { parseMoves } from '../../src/mixup/notation';
import { MixupState } from '../../src/mixup/state';

it('dbg wing sep', () => {
  const spec = { ...getMixupSpec('son-mum-v2'), straddleTol: 0.065 };
  const s = MixupState.solved(spec);
  const seq = parseMoves("S3' U R2 B2 S3' U B' S E3'".replace(/3'/g, "3'"), s.sliceMap);
  // the search printed S-3 U1 R2 B2 S-3 U1 B-1 S1 E-3
  const mv = [['S', -3], ['U', 1], ['R', 2], ['B', 2], ['S', -3], ['U', 1], ['B', -1], ['S', 1], ['E', -3]] as const;
  for (const [id, st] of mv) {
    const ok = s.tryTurn(id as never, st);
    const apart: string[] = [];
    const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
    s.pieces.forEach((p, i) => { if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) apart.push(p.label); });
    console.log(id + st, ok, 'wings apart:', apart.join(','));
  }
  void seq;
  const w = s.pieces.findIndex((p) => p.label.startsWith('Wing') && !(s.getOrientationIndex(s.pieces.indexOf(p)) === s.getOrientationIndex(s.pieces.findIndex((q) => q.label === 'Edge-' + p.label.split('-')[1].slice(0, 2)))));
  if (w >= 0) {
    const p = s.pieces[w];
    const b = s.pieces.findIndex((q) => q.label === 'Edge-' + p.label.split('-')[1].slice(0, 2));
    const r = (i: number) => s.worldVertices(i).reduce((a, v) => ({ x: [Math.min(a.x[0], v[0]), Math.max(a.x[1], v[0])], y: [Math.min(a.y[0], v[1]), Math.max(a.y[1], v[1])], z: [Math.min(a.z[0], v[2]), Math.max(a.z[1], v[2])] }), { x: [9, -9], y: [9, -9], z: [9, -9] });
    console.log(p.label, JSON.stringify(r(w)), '\n', s.pieces[b].label, JSON.stringify(r(b)));
  }
});
