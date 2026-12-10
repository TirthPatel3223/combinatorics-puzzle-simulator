import * as THREE from 'three';
import { getMixupSpec, MIXUP_CATALOG, type MixupId } from '../../src/mixup/catalog';
import { type SliceId } from '../../src/mixup/geometry';
import { axisTurnAngleMat3, rotateVec3 } from '../../src/mixup/orient';
import { buildAllPieceMeshSpecs, SCENE_HALF_EXTENT } from '../../src/mixup/render/pieces';
import { MixupState } from '../../src/mixup/state';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';

export interface ExportedMeshPiece {
  readonly id: number;
  readonly kind: string;
  readonly bodyTris: number[][];
  readonly stickers: {
    readonly face: string;
    readonly tris: number[][];
  }[];
}

export interface ExportedMixupPose {
  readonly id: MixupId;
  readonly tag: string;
  readonly halfExtent: number;
  readonly pieces: ExportedMeshPiece[];
}

function geoToTris(geo: THREE.BufferGeometry, mat: Mat3, scaleInv: number): number[][] {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const tris: number[][] = [];
  for (let t = 0; t < triCount; t++) {
    const tri: number[] = [];
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
      const p = rotateVec3(mat, [
        pos.getX(vi) * scaleInv,
        pos.getY(vi) * scaleInv,
        pos.getZ(vi) * scaleInv,
      ]);
      tri.push(p[0], p[1], p[2]);
    }
    tris.push(tri);
  }
  return tris;
}

export function exportPose(
  id: MixupId,
  tag: string,
  preMoves: readonly { slice: SliceId; steps: number }[] = [],
  midSweep?: { slice: SliceId; angleDeg: number },
): ExportedMixupPose {
  const spec = getMixupSpec(id);
  const st = MixupState.solved(spec);
  for (const m of preMoves) {
    st.turn(m.slice, m.steps);
  }

  let sweepIds = new Set<number>();
  let sweepMat: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  if (midSweep) {
    const check = st.checkTurn(midSweep.slice, 1);
    if (!check.ok) throw new Error(`Sweep blocked for ${id} ${tag}`);
    sweepIds = new Set(check.movingIndices);
    sweepMat = axisTurnAngleMat3(
      check.slice.axis,
      (check.slice.cwSign * midSweep.angleDeg * Math.PI) / 180,
    );
  }

  const specs = buildAllPieceMeshSpecs(st.pieces);
  const invScale = 1 / SCENE_HALF_EXTENT;
  const pieces: ExportedMeshPiece[] = st.pieces.map((p, i) => {
    const baseM = st.getPieceMatrix(i);
    const m = sweepIds.has(i) ? mat3Mul(sweepMat, baseM) : baseM;
    return {
      id: p.id,
      kind: p.kind,
      bodyTris: geoToTris(specs[i].bodyGeo, m, invScale),
      stickers: specs[i].stickers.map((s) => ({
        face: s.face,
        tris: geoToTris(s.geometry, m, invScale),
      })),
    };
  });

  for (const ms of specs) {
    ms.bodyGeo.dispose();
    ms.pickGeo.dispose();
    for (const s of ms.stickers) s.geometry.dispose();
  }

  return { id, tag, halfExtent: 1, pieces };
}

export function exportAllLayoverPoses(): ExportedMixupPose[] {
  const poses: ExportedMixupPose[] = [];
  for (const spec of MIXUP_CATALOG) {
    poses.push(exportPose(spec.id, 'solved'));
  }
  // Turned mid-turn poses matching reference photographs
  poses.push(exportPose('3x3-mixup', 'turn45', [], { slice: 'E', angleDeg: 45 }));
  poses.push(exportPose('3x3x4-mixup', 'turn45', [], { slice: 'Eu', angleDeg: 45 }));
  poses.push(exportPose('4x4-mixup-edge-split', 'turn45', [], { slice: 'Eu', angleDeg: 45 }));
  poses.push(exportPose('3x3-mixup-plus', 'turn45', [], { slice: 'E', angleDeg: 45 }));
  poses.push(exportPose('4x4-mixup-plus', 'turn45', [], { slice: 'E', angleDeg: 45 }));
  poses.push(exportPose('3x3-mixup-30deg', 'turn30', [], { slice: 'S', angleDeg: -30 }));
  return poses;
}
