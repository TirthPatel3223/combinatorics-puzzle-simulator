import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/son-mum/meshes';

it('export Son-Mum V2 solved and 45 deg poses as triangle JSON for the layover tool', () => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/solved.json`, JSON.stringify(exportPose('son-mum-v2', 'solved')));
  writeFileSync(`${OUT}/e45.json`, JSON.stringify(exportPose('son-mum-v2', 'e45', [{ slice: 'E', steps: 1 }])));
  writeFileSync(`${OUT}/m45r.json`, JSON.stringify(exportPose('son-mum-v2', 'm45r', [{ slice: 'M', steps: 1 }, { slice: 'R', steps: 1 }])));
});
