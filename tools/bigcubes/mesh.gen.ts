/**
 * Writes the meshes the app draws for the big cubes, solved, to fit-out/bigcubes/mesh-<name>.bin for layover.py: the triangles on
 * the front, right and top that carry a sticker's colour. "Stickers" are the app's stickers; "tiles" are the coloured face of
 * the piece's body, which is what a stickerless cube shows. Also some deliberately wrong shapes, as a check of the check.
 *
 *   npx vitest run --config tools/bigcubes/vitest.config.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { FACE_NORMAL, type FaceId } from '../../src/cuboids/geometry';
import { buildCuboidModel } from '../../src/cuboids/model';
import { type CubeShape, cubeShape } from '../../src/cuboids/proportions';
import { buildBigCubeAssets, pieceKinds } from '../../src/cuboids/render/bigCube';

const OUT = join(__dirname, '../../fit-out/bigcubes');
const SEEN: FaceId[] = ['F', 'R', 'U'];

function dump(name: string, n: number, shape: CubeShape): void {
  const spec = { ...getCuboidSpec(`${n}x${n}x${n}`), shape, outerLayer: shape.outer };
  const model = buildCuboidModel(spec);
  const { root } = buildBigCubeAssets(model);
  const kinds = pieceKinds(model);
  const rows: number[] = []; // 9 coordinates, face, column, row, 0 tile / 1 sticker
  const m = new THREE.Matrix4();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const normal = new THREE.Vector3();
  for (const mesh of root!.children as THREE.InstancedMesh[]) {
    const kind = kinds[mesh.userData.unit];
    const pos = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex()!;
    kind.pieces.forEach((id, i) => {
      const piece = model.pieces[id];
      const faces = piece.stickers.map((s) => s.face).filter((f) => SEEN.includes(f));
      if (!faces.length) return;
      mesh.getMatrixAt(i, m);
      for (let t = 0; t < index.count; t += 3) {
        v.forEach((p, k) => p.fromBufferAttribute(pos, index.getX(t + k)).applyMatrix4(m));
        normal.crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
        // the face it looks towards most
        const f = (Object.keys(FACE_NORMAL) as FaceId[]).reduce((a, b) => (normal.dot(new THREE.Vector3(...FACE_NORMAL[b])) > normal.dot(new THREE.Vector3(...FACE_NORMAL[a])) ? b : a));
        if (!faces.includes(f)) continue;
        const [x, y, z] = piece.gridIdx;
        const [col, row] = f === 'F' ? [x, y] : f === 'R' ? [n - 1 - z, y] : [x, n - 1 - z];
        for (const p of v) rows.push(p.x, p.y, p.z);
        rows.push(SEEN.indexOf(f), col, row, mesh.name === 'sticker' ? 1 : 0);
      }
    });
  }
  // in inner layers, as in fit.py
  const unit = 2 * model.halfUnitScale;
  for (let i = 0; i < rows.length; i += 13) for (let k = 0; k < 9; k++) rows[i + k] /= unit;
  writeFileSync(join(OUT, `mesh-${name}.bin`), new Uint8Array(new Float32Array(rows).buffer));
}

it('writes the meshes', () => {
  mkdirSync(OUT, { recursive: true });
  for (let n = 10; n <= 21; n++) {
    const shape = cubeShape(n);
    dump(`${n}`, n, shape);
    dump(`${n}-even`, n, { ...shape, outer: 1.2 });
    dump(`${n}-thin`, n, { ...shape, outer: shape.outer * 0.8 });
    if (shape.pillow < 1) dump(`${n}-flat`, n, { outer: shape.outer, pillow: 1, round: 0 });
  }
  // the pillowed MoYu 15×15×15 is not in the app: a check that the shape of the 17, 19 and 21 fits a cube it was not made from
  dump('15-pillow', 15, { outer: 0.65 * 6.5, pillow: 0.806, round: 0 });
  dump('15-pillow-thin', 15, { outer: 0.52 * 6.5, pillow: 0.806, round: 0 });
  dump('15-pillow-flat', 15, { outer: 0.65 * 6.5, pillow: 1, round: 0 });
  dump('15-pillow-even', 15, { outer: 1.2, pillow: 0.95, round: 0 });
});
