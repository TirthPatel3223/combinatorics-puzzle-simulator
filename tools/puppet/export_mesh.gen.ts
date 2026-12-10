import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { FACE_COLORS, PUPPET_VARIANTS, type PuppetVariantId } from '../../src/puppet/config';
import { PUPPET_PIECES } from '../../src/puppet/pieces';
import { buildPuppetGeometry } from '../../src/puppet/render/pieces';
import { PuppetState, TURN_AXIS_SPEC } from '../../src/puppet/state';
import { loadManifoldKernel } from '../../src/render/manifold';

function serializePuppetState(
  outDir: string,
  name: string,
  variant: PuppetVariantId,
  state: PuppetState,
  specs: ReturnType<typeof buildPuppetGeometry>['specs'],
  midTurn?: { moving: ReadonlySet<number>; axisIdx: 0 | 1 | 2; angleRad: number },
) {
  const pieces = PUPPET_PIECES[variant];
  const C = PUPPET_VARIANTS[variant].coreCenter;
  const bodies: Array<{ kind: string; name: string; verts: number[][]; tris: number[][] }> = [];
  const stickers: Array<{
    face: string;
    color: number;
    kind: string;
    exterior: boolean;
    poly3d: number[][];
    tris3d: number[][][];
  }> = [];

  const extraRot = new THREE.Matrix4();
  if (midTurn) {
    const ax = new THREE.Vector3(
      midTurn.axisIdx === 0 ? 1 : 0,
      midTurn.axisIdx === 1 ? 1 : 0,
      midTurn.axisIdx === 2 ? 1 : 0,
    );
    extraRot.makeRotationAxis(ax, midTurn.angleRad);
  }

  const vTmp = new THREE.Vector3();
  const cVec = new THREE.Vector3(C[0], C[1], C[2]);

  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    const spec = specs[i];
    const m = state.matrix(piece.id);
    const mat4 = new THREE.Matrix4().set(
      m[0], m[1], m[2], 0,
      m[3], m[4], m[5], 0,
      m[6], m[7], m[8], 0,
      0, 0, 0, 1,
    );
    if (midTurn && midTurn.moving.has(piece.id)) {
      mat4.premultiply(extraRot);
    }

    const toWorld = (x: number, y: number, z: number): [number, number, number] => {
      vTmp.set(x, y, z).applyMatrix4(mat4).add(cVec);
      return [vTmp.x, vTmp.y, vTmp.z];
    };

    const bPos = spec.bodyGeo.getAttribute('position') as THREE.BufferAttribute;
    const bIdx = spec.bodyGeo.getIndex()!;
    const bVerts: number[][] = [];
    for (let k = 0; k < bPos.count; k++) {
      bVerts.push(toWorld(bPos.getX(k), bPos.getY(k), bPos.getZ(k)));
    }
    const bTris: number[][] = [];
    for (let k = 0; k < bIdx.count; k += 3) {
      bTris.push([bIdx.getX(k), bIdx.getX(k + 1), bIdx.getX(k + 2)]);
    }
    bodies.push({ kind: piece.kind, name: piece.name, verts: bVerts, tris: bTris });

    for (let si = 0; si < piece.stickers.length; si++) {
      const st = piece.stickers[si];
      const sg = spec.stickerGeos[si];
      const sPos = sg.getAttribute('position') as THREE.BufferAttribute;
      const sIdx = sg.getIndex()!;
      const tris3d: number[][][] = [];
      for (let k = 0; k < sIdx.count; k += 3) {
        const tri: number[][] = [];
        for (let c = 0; c < 3; c++) {
          const vi = sIdx.getX(k + c);
          tri.push(toWorld(sPos.getX(vi), sPos.getY(vi), sPos.getZ(vi)));
        }
        tris3d.push(tri);
      }
      // Nominal polygon vertices in world space (for crisp outline overlay)
      const poly3d = st.verts3d.map((pt) => toWorld(pt[0] - C[0], pt[1] - C[1], pt[2] - C[2]));
      stickers.push({
        face: st.face,
        color: FACE_COLORS[st.face],
        kind: piece.kind,
        exterior: st.exterior,
        poly3d,
        tris3d,
      });
    }
  }

  writeFileSync(
    resolve(outDir, `${name}.json`),
    JSON.stringify({ name, variant, pieceCount: bodies.length, stickerCount: stickers.length, bodies, stickers }),
  );
}

it('exports V1 and V2 3D meshes for layover verification', async () => {
  const outDir = resolve(__dirname, '../../dev-assets/puppet/mesh_export');
  mkdirSync(outDir, { recursive: true });

  const wasm = await loadManifoldKernel();

  const geom1 = buildPuppetGeometry(wasm, 'v1', true);
  const s1 = PuppetState.solved('v1');
  serializePuppetState(outDir, 'v1_solved', 'v1', s1, geom1.specs);

  // V1 R 90 deg CW
  const s1r = PuppetState.solved('v1');
  s1r.apply(s1r.checkTurn('R', 1, 'auto').move, false);
  serializePuppetState(outDir, 'v1_r90', 'v1', s1r, geom1.specs);

  const geom2 = buildPuppetGeometry(wasm, 'v2', true);
  const s2 = PuppetState.solved('v2');
  serializePuppetState(outDir, 'v2_solved', 'v2', s2, geom2.specs);

  // V2 E2 + U mid-turn 225 deg (matches MY-Puppet-20.jpg color-for-color & piece-for-piece!)
  const s2u = PuppetState.solved('v2');
  s2u.apply(s2u.checkTurn('E', 2, 'slice').move, false);
  const chkU = s2u.checkTurn('U', 1, 'outer');
  serializePuppetState(outDir, 'v2_u45', 'v2', s2u, geom2.specs, {
    moving: new Set(chkU.moving),
    axisIdx: TURN_AXIS_SPEC.U.axisIdx,
    angleRad: (-225 * Math.PI) / 180,
  });

  // V2 S-slice mid-turn ~32 deg (MY-Puppet-05.jpg shows S-slice rotated ~32 deg!)
  const chkS = s2.checkTurn('S', 1, 'slice');
  serializePuppetState(outDir, 'v2_s32', 'v2', s2, geom2.specs, {
    moving: new Set(chkS.moving),
    axisIdx: TURN_AXIS_SPEC.S.axisIdx,
    angleRad: (-32 * Math.PI) / 180,
  });
});
