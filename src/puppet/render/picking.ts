import * as THREE from 'three';
import { FACE_ORDER, SLICE_ORDER, type TurnAxisId } from '../config';
import { FACE_NORMALS } from '../pieces';
import { type LayerMode, type PuppetState, TURN_AXIS_SPEC } from '../state';
import { type PuppetPieceVisual, PICK_LAYER, setHighlighted } from './meshes';

export interface PuppetPickResult {
  readonly axis: TurnAxisId;
  readonly pieceId: number;
}

export class PuppetPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();

  hoveredAxis: TurnAxisId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly PuppetPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  private raycastHit(
    clientX: number,
    clientY: number,
    state: PuppetState,
    layerMode: LayerMode,
  ): PuppetPickResult | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    if (hits.length === 0) return null;

    const hit = hits[0];
    const pieceId = hit.object.userData.pieceId as number | undefined;
    if (pieceId === undefined || !hit.face) return null;

    const invRoot = this.root.quaternion.clone().invert();
    const hitLocal = this.root.worldToLocal(hit.point.clone());
    const hitNormalLocal = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld)
      .applyQuaternion(invRoot)
      .normalize();

    const C = state.coreCenter;
    let bestAxis: TurnAxisId | null = null;
    let bestScore = -Infinity;

    if (layerMode === 'slice') {
      for (const sl of SLICE_ORDER) {
        const spec = TURN_AXIS_SPEC[sl];
        const layers = state.pieceAxisLayers(pieceId, spec.axisIdx);
        if (!layers.includes(0)) continue;
        // Prefer slice whose plane lies near the click point (perpendicular to hitNormalLocal)
        const n = spec.outward;
        const nAlign = Math.abs(hitNormalLocal.x * n[0] + hitNormalLocal.y * n[1] + hitNormalLocal.z * n[2]);
        const dSlice = Math.abs(
          (hitLocal.x - C[0]) * n[0] + (hitLocal.y - C[1]) * n[1] + (hitLocal.z - C[2]) * n[2],
        );
        const chk = state.checkTurn(sl, 1, 'slice');
        const score = (chk.ok ? 0.25 : 0) - nAlign * 0.8 - dSlice * 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestAxis = sl;
        }
      }
      if (bestAxis) return { axis: bestAxis, pieceId };
    }

    for (const face of FACE_ORDER) {
      const n = FACE_NORMALS[face];
      const align = hitNormalLocal.x * n[0] + hitNormalLocal.y * n[1] + hitNormalLocal.z * n[2];
      const spec = TURN_AXIS_SPEC[face];
      const layers = state.pieceAxisLayers(pieceId, spec.axisIdx);
      const inFace = layers.includes(spec.defaultLayer);
      const chk = state.checkTurn(face, 1, layerMode);
      const score = align * 1.0 + (inFace ? 0.3 : -0.4) + (chk.ok ? 0.1 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestAxis = face;
      }
    }

    return bestAxis ? { axis: bestAxis, pieceId } : null;
  }

  pick(
    clientX: number,
    clientY: number,
    state: PuppetState,
    layerMode: LayerMode,
  ): PuppetPickResult | null {
    return this.raycastHit(clientX, clientY, state, layerMode);
  }

  hover(clientX: number, clientY: number, state: PuppetState, layerMode: LayerMode): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY, state, layerMode);
    if (!hit) return;
    this.highlightAxis(hit.axis, state, layerMode);
    this.domElement.style.cursor = this.hoveredBlocked ? 'not-allowed' : 'pointer';
  }

  highlightAxis(axis: TurnAxisId | null, state: PuppetState, layerMode: LayerMode): void {
    this.clearHover();
    if (!axis) return;
    const chk = state.checkTurn(axis, 1, layerMode);
    this.hoveredAxis = axis;
    this.hoveredBlocked = !chk.ok;
    const targets = chk.ok ? chk.moving : chk.blockers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !chk.ok);
      this.highlightedIds.add(id);
    }
  }

  clearHover(): void {
    for (const id of this.highlightedIds) setHighlighted(this.visuals[id], false, false);
    this.highlightedIds.clear();
    this.hoveredAxis = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
