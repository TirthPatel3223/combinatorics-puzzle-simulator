import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { buildMixupPieces } from '../../src/mixup/pieces';

it('dump Son-Mum U face polygons', () => {
  const spec = getMixupSpec('son-mum-v2');
  const pieces = buildMixupPieces(spec);
  console.log('parts', pieces.length, 'stickers', pieces.reduce((a, p) => a + p.stickers.length, 0));
  const out: { kind: string; label: string; poly: number[][] }[] = [];
  for (const p of pieces) {
    const f = p.poly.faces.find((f) => f.plane.n[1] > 0.999 && Math.abs(f.plane.d - 1) < 1e-6);
    if (!f || p.stickers.length === 0) continue;
    out.push({ kind: p.kind, label: p.label, poly: f.verts.map((i) => [p.poly.vertices[i][0], -p.poly.vertices[i][2]]) });
  }
  writeFileSync('C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/son-mum/sm_face.json', JSON.stringify(out));
});
