import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { test } from 'vitest';
import { FACE_COLORS, type FaceId, type SunVariantId } from '../../src/sun/config';
import { SUN_PIECES_BY_VARIANT } from '../../src/sun/pieces';
import { buildStickerWorldPolygons, buildAllPieceMeshSpecs } from '../../src/sun/render/pieces';
import { SunState } from '../../src/sun/state';

function serializeState(
  outDir: string,
  name: string,
  variant: SunVariantId,
  state: SunState,
  specs: ReturnType<typeof buildAllPieceMeshSpecs>,
) {
  const pieces = SUN_PIECES_BY_VARIANT[variant];
  const bodies: Array<{ kind: string; verts: number[][]; tris: number[][] }> = [];
  const stickers: Array<{
    face: FaceId;
    color: number;
    kind: string;
    poly3d: number[][];
    tris3d: number[][][];
  }> = [];

  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    const spec = specs[i];
    const m = state.orientation(piece.id);
    const mat4 = new THREE.Matrix4().set(
      m[0], m[1], m[2], 0,
      m[3], m[4], m[5], 0,
      m[6], m[7], m[8], 0,
      0, 0, 0, 1,
    );

    const bPos = spec.bodyGeo.getAttribute('position');
    const bIdx = spec.bodyGeo.getIndex();
    const bVerts: number[][] = [];
    const vTmp = new THREE.Vector3();
    for (let k = 0; k < bPos.count; k++) {
      vTmp.fromBufferAttribute(bPos, k).applyMatrix4(mat4);
      bVerts.push([vTmp.x, vTmp.y, vTmp.z]);
    }
    const bTris: number[][] = [];
    if (bIdx) {
      for (let k = 0; k < bIdx.count; k += 3) {
        bTris.push([bIdx.getX(k), bIdx.getX(k + 1), bIdx.getX(k + 2)]);
      }
    } else {
      for (let k = 0; k < bPos.count; k += 3) {
        bTris.push([k, k + 1, k + 2]);
      }
    }
    bodies.push({ kind: piece.kind, verts: bVerts, tris: bTris });

    const worldPolys = buildStickerWorldPolygons(piece);
    for (let si = 0; si < piece.stickers.length; si++) {
      const st = piece.stickers[si];
      const sg = spec.stickerGeos[si];
      const sPos = sg.getAttribute('position');
      const sIdx = sg.getIndex()!;
      const tris3d: number[][][] = [];
      for (let k = 0; k < sIdx.count; k += 3) {
        const tri: number[][] = [];
        for (let c = 0; c < 3; c++) {
          vTmp.fromBufferAttribute(sPos, sIdx.getX(k + c)).applyMatrix4(mat4);
          tri.push([vTmp.x, vTmp.y, vTmp.z]);
        }
        tris3d.push(tri);
      }
      const poly3d = worldPolys[si].map((pt) => {
        vTmp.set(pt[0], pt[1], pt[2]).applyMatrix4(mat4);
        return [vTmp.x, vTmp.y, vTmp.z];
      });
      stickers.push({
        face: st.face,
        color: FACE_COLORS[st.face],
        kind: piece.kind,
        poly3d,
        tris3d,
      });
    }
  }

  writeFileSync(
    resolve(outDir, `${name}.json`),
    JSON.stringify({ name, pieceCount: bodies.length, stickerCount: stickers.length, bodies, stickers }),
  );
}

test('export sun cube and bandaged sun cube 3D meshes for photo layover verification', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(here, '../../dev-assets/sun/mesh_export');
  mkdirSync(outDir, { recursive: true });

  const sunSpecs = buildAllPieceMeshSpecs(SUN_PIECES_BY_VARIANT.standard);
  serializeState(outDir, 'sun_solved', 'standard', SunState.solved('standard'), sunSpecs);
  const sunFPlus = SunState.solved('standard');
  sunFPlus.apply({ face: 'F', steps: 1 });
  serializeState(outDir, 'sun_f_plus', 'standard', sunFPlus, sunSpecs);

  const banSpecs = buildAllPieceMeshSpecs(SUN_PIECES_BY_VARIANT.bandaged);
  serializeState(outDir, 'bandaged_solved', 'bandaged', SunState.solved('bandaged'), banSpecs);
  const banFPlus = SunState.solved('bandaged');
  banFPlus.apply({ face: 'F', steps: 1 });
  serializeState(outDir, 'bandaged_f_plus', 'bandaged', banFPlus, banSpecs);
});
