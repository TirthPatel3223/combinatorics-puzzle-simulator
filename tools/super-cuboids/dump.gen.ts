/**
 * Writes the app's own meshes of a cuboid, in a given position, as triangles for the photo layover (layover.py).
 *
 *   JOBS='[["3x3x4-super","","solved"]]' npx vitest run -c tools/super-cuboids/vitest.config.ts dump
 *
 * A job is [cuboid id, moves, name] with an optional fourth entry of extra partial turns, [[slice token, degrees], ...], made after
 * the moves, and a fifth that replaces fields of the spec (used for the control with wrong dimensions). Output: fit-out/super-cuboids/
 * <name>.bin, float32 rows of 15: three corners, kind (0 plastic, 1 sticker, 2 sticker in a circle, 3 beside a circle), rgb, piece, number
 * of the sticker. <name>-fit.bin has the same stickers on plastic without rounding, which is faster to draw. Lengths are in cubies.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { type CuboidSpec, getCuboidSpec } from '../../src/cuboids/catalog';
import { buildCuboidModel } from '../../src/cuboids/model';
import { parseAlgorithm } from '../../src/cuboids/notation';
import { buildCuboidSceneAssets, setPieceTransform } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { CuboidState } from '../../src/cuboids/state';

const OUT = 'fit-out/super-cuboids';
const JOBS = JSON.parse(process.env.JOBS ?? '[]') as [string, string, string, [string, number][]?, Partial<CuboidSpec>?][];
const AXES = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };

it('writes the meshes', () => {
  mkdirSync(OUT, { recursive: true });
  for (const [id, alg, name, partial = [], over = {}] of JOBS) {
    const spec = { ...getCuboidSpec(id), ...over };
    if (getCuboidSpec(id).id !== id) throw new Error(`no cuboid ${id}`);
    const model = buildCuboidModel(spec);
    const st = CuboidState.solved(model);
    const p = parseAlgorithm(alg, st.catalog);
    if (!p.ok) throw new Error(p.error);
    st.applyAll(p.moves);
    // Which pieces every partial turn takes along, so that the layover can find out the angle.
    const turns = partial.map(([token]) => ({ axis: st.sliceFor(token).axis, pieces: st.movingPieces(token) }));
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify(turns));
    for (const rounded of [true, false]) {
    const geo = buildCuboidGeometry(model, rounded);
    const assets = buildCuboidSceneAssets(model, geo);
    for (const v of assets.visuals) setPieceTransform(v, model, st.boxes[v.pieceId], st.ori[v.pieceId]);
    for (const [token, deg] of partial) {
      const check = st.checkMove(token, 2);
      if (!check.ok) throw new Error(`${name} ${token}: ${check.reason}`);
      const q = new THREE.Quaternion().setFromAxisAngle(AXES[st.sliceFor(token).axis], (deg * Math.PI) / 180);
      for (const i of check.moving) {
        const g = assets.visuals[i].group;
        g.position.applyQuaternion(q);
        g.quaternion.premultiply(q);
      }
    }
    const rows: number[] = [];
    // 1 whole sticker, 2 inside a circle, 3 beside one.
    const kindOf = (piece: number, k: number) => {
      const disc = spec.framed ? undefined : model.pieces[piece].circle?.stickerDisc[k];
      const onCircle = model.pieces[piece].circle?.centre !== undefined;
      return disc === 'in' || onCircle ? 2 : disc === 'out' ? 3 : 1;
    };
    const a = new THREE.Vector3();
    let stickers = 0;
    const add = (mesh: THREE.Mesh, kind: number, rgb: THREE.Color, piece: number) => {
      const id = kind ? stickers++ : -1;
      mesh.updateWorldMatrix(true, false);
      const pos = mesh.geometry.getAttribute('position');
      const idx = mesh.geometry.index!;
      for (let t = 0; t < idx.count; t += 3) {
        for (let k = 0; k < 3; k++) {
          a.fromBufferAttribute(pos, idx.getX(t + k)).applyMatrix4(mesh.matrixWorld).divideScalar(geo.cubiePitch);
          rows.push(a.x, a.y, a.z);
        }
        rows.push(kind, rgb.r, rgb.g, rgb.b, piece, id);
      }
    };
    for (const v of assets.visuals) {
      v.group.children.forEach((c) => {
        const m = c as THREE.Mesh;
        const mat = m.material as THREE.MeshPhysicalMaterial;
        if (mat === v.bodyMat) add(m, 0, new THREE.Color(0.02, 0.02, 0.025), v.pieceId);
        else if (v.stickerMats.includes(mat)) add(m, kindOf(v.pieceId, v.stickerMats.indexOf(mat)), mat.color.clone().convertLinearToSRGB(), v.pieceId);
      });
    }
    if (assets.coreMesh) add(assets.coreMesh, 0, new THREE.Color(0.01, 0.01, 0.01), -1);
    writeFileSync(`${OUT}/${name}${rounded ? '' : '-fit'}.bin`, Buffer.from(new Float32Array(rows).buffer));
    console.log(name, rounded ? 'full' : 'fit', 'triangles', rows.length / 15);
    }
  }
});
