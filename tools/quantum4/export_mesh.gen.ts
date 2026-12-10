import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { test } from 'vitest';
import { FACE_COLORS, type FaceId } from '../../src/quantum4/config';
import { QUANTUM_PIECES } from '../../src/quantum4/pieces';
import { buildAllPieceMeshSpecs, buildStickerWorldPolygons } from '../../src/quantum4/render/pieces';
import { QuantumState } from '../../src/quantum4/state';
import { loadManifoldKernel } from '../../src/render/manifold';

function serializeState(
  outDir: string,
  name: string,
  state: QuantumState,
  specs: ReturnType<typeof buildAllPieceMeshSpecs>,
): void {
  const bodies: Array<{ kind: string; verts: number[][]; tris: number[][] }> = [];
  const stickers: Array<{
    face: FaceId;
    color: number;
    kind: string;
    poly3d: number[][];
    tris3d: number[][][];
  }> = [];

  const vTmp = new THREE.Vector3();

  for (let i = 0; i < QUANTUM_PIECES.length; i++) {
    const piece = QUANTUM_PIECES[i];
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

test('export Quantum Cube V4 3D meshes for photo layover verification', async () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(here, '../../dev-assets/quantum4/mesh_export');
  mkdirSync(outDir, { recursive: true });

  const mod = await loadManifoldKernel();
  const specs = buildAllPieceMeshSpecs(QUANTUM_PIECES, mod);

  const solved = new QuantumState(QUANTUM_PIECES);
  serializeState(outDir, 'quantum4_solved', solved, specs);

  const setup = solved.clone();
  setup.applyMut({ kind: 'face', axis: 'F', steps: 1 });
  setup.applyMut({ kind: 'face', axis: 'B', steps: -1 });
  serializeState(outDir, 'quantum4_fp_bm', setup, specs);

  const jumbled = setup.clone();
  jumbled.applyMut({ kind: 'edge', axis: 'UR', stop: 'q+' });
  serializeState(outDir, 'quantum4_jumble', jumbled, specs);
});
