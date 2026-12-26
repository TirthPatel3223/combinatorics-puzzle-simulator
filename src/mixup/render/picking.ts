import * as THREE from 'three';
import { type FaceId, ALL_FACES } from '../config';
import { FACES, type SliceId, type SliceSpec } from '../geometry';
import { type MixupState } from '../state';
import { type MixupPieceVisual, PICK_LAYER, setHighlighted } from './meshes';
import { SCENE_HALF_EXTENT } from './pieces';

export type ClickLayerMode = 'auto' | 'outer' | 'middle';

export interface MixupPickResult {
  readonly face: FaceId;
  readonly pieceId: number;
  readonly sliceId: SliceId;
}

export class MixupPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();

  hoveredSlice: SliceId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly MixupPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  reset(visuals: readonly MixupPieceVisual[]): void {
    this.clearHover();
    this.visuals = visuals;
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  private raycastHit(
    clientX: number,
    clientY: number,
    state: MixupState,
    clickMode: ClickLayerMode,
  ): MixupPickResult | null {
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

    const hitNormalWorld = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const invRoot = this.root.quaternion.clone().invert();
    const hitNormalRoot = hitNormalWorld.applyQuaternion(invRoot);

    let bestFace: FaceId = 'F';
    let bestDot = -Infinity;
    for (const fid of ALL_FACES) {
      const [nx, ny, nz] = FACES[fid].normal;
      const d = hitNormalRoot.x * nx + hitNormalRoot.y * ny + hitNormalRoot.z * nz;
      if (d > bestDot) {
        bestDot = d;
        bestFace = fid;
      }
    }

    // Hit point in normalized [-1, 1]^3 root space
    const localPt = this.root.worldToLocal(hit.point.clone()).divideScalar(SCENE_HALF_EXTENT);
    const pt: readonly [number, number, number] = [localPt.x, localPt.y, localPt.z];
    if (state.spec.octa) {
      const inside = state.slices.filter((s) => state.pieceInSlice(pieceId, s));
      const middle = inside.filter((s) => s.stepOrder !== 4).sort((a, b) => Math.abs(pt[a.axis]) - Math.abs(pt[b.axis]));
      // On a sloping face the outer layer meant is the one whose tip the pointer is nearest to.
      const outer = inside.filter((s) => s.stepOrder === 4).sort((a, b) => Math.abs(pt[b.axis]) - Math.abs(pt[a.axis]));
      const slice = (clickMode === 'middle' ? middle[0] : undefined) ?? outer[0] ?? middle[0];
      return { face: bestFace, pieceId, sliceId: slice.id };
    }
    const sliceId = this.chooseSliceForHit(state, pieceId, bestFace, pt, clickMode);
    return { face: bestFace, pieceId, sliceId };
  }

  private chooseSliceForHit(
    state: MixupState,
    pieceId: number,
    face: FaceId,
    pt: readonly [number, number, number],
    clickMode: ClickLayerMode,
  ): SliceId {
    const faceAxis = FACES[face].axis;
    const centroid = state.worldCentroid(pieceId);

    // Collect non-face-axis slices that contain this piece's centroid
    const midSlicesForPiece = (preferThinInner: boolean): SliceSpec[] => {
      const midIds: SliceId[] = ['M', 'E', 'S'];
      const thinIds: SliceId[] = ['Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb'];
      const allMid = state.slices.filter((s) => {
        if (s.axis === faceAxis) return false;
        const isMid = midIds.includes(s.id);
        const isThin = thinIds.includes(s.id);
        if (!isMid && !isThin) return false;
        if (preferThinInner && state.spec.layers[s.axis] === 4 && !isThin) return false;
        if (!preferThinInner && !isMid) return false;
        const c = centroid[s.axis];
        return c >= s.lo - 1e-4 && c <= s.hi + 1e-4;
      });
      return allMid;
    };

    if (clickMode === 'outer') {
      return face;
    }

    if (clickMode === 'middle') {
      const thinCandidates = midSlicesForPiece(true);
      const wideCandidates = thinCandidates.length > 0 ? thinCandidates : midSlicesForPiece(false);
      if (wideCandidates.length === 1) return wideCandidates[0].id;
      if (wideCandidates.length > 1) {
        // Pick whichever middle slice axis has the clicked point closest to 0 (or smaller offset inside slab)
        let best = wideCandidates[0];
        let bestAbs = Math.abs(pt[best.axis]);
        for (const cand of wideCandidates) {
          const d = Math.abs(pt[cand.axis]);
          if (d < bestAbs) {
            bestAbs = d;
            best = cand;
          }
        }
        return best.id;
      }
      return face;
    }

    // Auto mode:
    // - Corners -> face (90°)
    // - 1-axis middle edge (lies inside exactly 1 perpendicular middle slice, outside the other):
    //   wait: edge stickers on an outer face still naturally turn `face`, UNLESS the user clicks a piece
    //   inside the middle? Even better:
    //   - Edge-band outer pieces on `face` -> turn `face` (90°)
    //   - Clicking any center-slot piece (both perpendicular axes in [-tCut, +tCut]) ALSO turns `face`?
    //   Wait: how to turn middle slices intuitively in Auto mode?
    //   Notice if we click near the middle band of an adjacent edge strip when in Middle mode OR
    //   if a piece is only on one perpendicular middle band (`|coord| <= tCut`), let's make:
    //   Auto: clicking a piece turns `face` (`U/D/F/B/L/R`) if the piece belongs to `face`'s slab (centroid[faceAxis]*sign >= tCut),
    //   otherwise (exposed inner-band piece on 45°-rotated slice) turns the middle slice containing it!
    const fSpec = state.sliceMap.get(face);
    if (fSpec) {
      const c = centroid[fSpec.axis];
      if (c >= fSpec.lo - 1e-4 && c <= fSpec.hi + 1e-4) {
        return face;
      }
    }
    const fallbacks = midSlicesForPiece(state.spec.layers.includes(4));
    if (fallbacks.length > 0) return fallbacks[0].id;
    return face;
  }

  pick(
    clientX: number,
    clientY: number,
    state: MixupState,
    clickMode: ClickLayerMode,
  ): MixupPickResult | null {
    return this.raycastHit(clientX, clientY, state, clickMode);
  }

  hover(
    clientX: number,
    clientY: number,
    state: MixupState,
    clickMode: ClickLayerMode,
    stepSign = 1,
  ): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY, state, clickMode);
    if (!hit) return;

    const check = state.checkTurn(hit.sliceId, stepSign);
    this.hoveredSlice = hit.sliceId;
    this.hoveredBlocked = !check.ok;
    const targets = check.ok ? check.movingIndices : check.blockers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !check.ok);
      this.highlightedIds.add(id);
    }
    this.domElement.style.cursor = check.ok ? 'pointer' : 'not-allowed';
  }

  highlightSlice(sliceId: SliceId, state: MixupState): void {
    this.clearHover();
    const check = state.checkTurn(sliceId, 1);
    this.hoveredSlice = sliceId;
    this.hoveredBlocked = !check.ok;
    const targets = check.ok ? check.movingIndices : check.blockers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !check.ok);
      this.highlightedIds.add(id);
    }
  }

  clearHover(): void {
    for (const id of this.highlightedIds) {
      if (this.visuals[id]) setHighlighted(this.visuals[id], false, false);
    }
    this.highlightedIds.clear();
    this.hoveredSlice = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
