/**
 * Writes the app's own meshes of the 2×2×6 SQ2 as triangles for the photo layover (layover.py), in the same form as
 * tools/super-cuboids/dump.gen.ts: float32 rows of 15 with three corners, kind (0 plastic, 1 sticker on a side, 2 on an end), rgb,
 * piece and sticker number. The control has the layers cut at the wrong heights.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { parseSequence } from '../../src/camosq2/notation';
import { placeAll } from '../../src/camosq2/render/animator';
import { buildVisuals } from '../../src/camosq2/render/meshes';
import { CamoState } from '../../src/camosq2/state';

const OUT = 'fit-out/super-cuboids';
const JOBS = JSON.parse(process.env.JOBS ?? '[]') as [string, string][];

/** Layers of 0.5, 0.5 and 0.5 become 0.62, 0.26 and 0.62. */
function wrong(y: number): number {
  const a = Math.abs(y);
  const b = a < 0.5 ? a * 1.24 : a < 1 ? 0.62 + (a - 0.5) * 0.52 : 0.88 + (a - 1) * 1.24;
  return Math.sign(y) * b;
}

it('writes the meshes', () => {
  mkdirSync(OUT, { recursive: true });
  for (const [name, text] of JOBS) {
    const { root, visuals } = buildVisuals();
    const s = CamoState.solved();
    if (text) for (const m of parseSequence(text)) s.apply(m);
    placeAll(visuals, s);
    root.updateMatrixWorld(true);
    for (const bad of [false, true]) {
      const rows: number[] = [];
      const p = new THREE.Vector3();
      let stickers = 0;
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshPhysicalMaterial;
        const sticker = mesh.name.startsWith('sticker');
        const kind = sticker ? (mesh.name.endsWith('y') ? 2 : 1) : 0;
        const id = sticker ? stickers++ : -1;
        const rgb = sticker ? mat.color.clone().convertLinearToSRGB() : new THREE.Color(0.02, 0.02, 0.025);
        const pos = mesh.geometry.getAttribute('position');
        const idx = mesh.geometry.index;
        const n = idx ? idx.count : pos.count;
        for (let t = 0; t < n; t += 3) {
          for (let k = 0; k < 3; k++) {
            p.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(mesh.matrixWorld);
            rows.push(p.x, bad ? wrong(p.y) : p.y, p.z);
          }
          rows.push(kind, rgb.r, rgb.g, rgb.b, (mesh.parent?.userData.piece as number | undefined) ?? -1, id);
        }
      });
      const data = Buffer.from(new Float32Array(rows).buffer);
      for (const end of ['', '-fit']) writeFileSync(`${OUT}/${name}${bad ? '-bad' : ''}${end}.bin`, data);
      writeFileSync(`${OUT}/${name}${bad ? '-bad' : ''}.json`, '[]');
    }
  }
});
