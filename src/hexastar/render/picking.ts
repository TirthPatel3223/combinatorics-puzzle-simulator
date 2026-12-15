import * as THREE from 'three';
import { CUT_B } from '../config';
import { AXES, AXIS_ORDER, type AxisId, isSliceId } from '../geometry';
import type { HexState } from '../state';
import { PICK_LAYER, type HexPieceVisual, setHighlighted } from './meshes';

export interface PickResult {
  readonly axis: AxisId;
  readonly pieceId: number;
}

/** Score how strongly a click at `localPoint` (unit direction `localDir`) selects `axis`. */
function axisPickScore(axis: AxisId, localPoint: THREE.Vector3, localDir: THREE.Vector3): number {
  const a = AXES[axis];
  const n = new THREE.Vector3(a.normal[0], a.normal[1], a.normal[2]);
  if (isSliceId(axis)) {
    // A click directly inside the narrow star-band (-CUT_B < n . p < +CUT_B) favours its slice M_k.
    const dist = Math.abs(n.dot(localPoint));
    return dist <= CUT_B + 0.02 ? 0.86 - dist : -1;
  }
  return n.dot(localDir);
}

export class HexPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();
  private flashTimer = 0;

  hoveredAxis: AxisId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly HexPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  private raycastHit(clientX: number, clientY: number, state?: HexState): PickResult | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    if (hits.length === 0) return null;
    const hit = hits[0];
    const pieceId = hit.object.userData.pieceId as number | undefined;
    if (pieceId === undefined) return null;

    const invRoot = this.root.quaternion.clone().invert();
    const localPoint = hit.point.clone().applyQuaternion(invRoot);
    const localDir = localPoint.clone().normalize();

    // Candidate parts: the turnable ones that carry this piece; else any part that does (so it shows as blocked).
    const carries = (axis: AxisId): { ok: boolean; has: boolean } => {
      if (!state) return { ok: true, has: true };
      const chk = state.checkTurn(axis);
      return {
        ok: chk.ok,
        has: chk.ok ? chk.moving.includes(pieceId) : chk.straddlers.includes(pieceId) || chk.moving.includes(pieceId),
      };
    };
    let best: AxisId | null = null;
    let bestScore = -Infinity;
    for (const pass of [0, 1]) {
      for (const axis of AXIS_ORDER) {
        const c = carries(axis);
        if (!c.has || (pass === 0 && !c.ok)) continue;
        const score = axisPickScore(axis, localPoint, localDir);
        if (score > bestScore) {
          bestScore = score;
          best = axis;
        }
      }
      if (best) break;
    }
    return best ? { pieceId, axis: best } : null;
  }

  pick(clientX: number, clientY: number, state?: HexState): PickResult | null {
    return this.raycastHit(clientX, clientY, state);
  }

  hover(clientX: number, clientY: number, state: HexState): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY, state);
    if (hit) this.highlightAxis(hit.axis, state);
  }

  highlightAxis(axis: AxisId | null, state: HexState): void {
    this.clearHover();
    if (!axis) return;
    const check = state.checkTurn(axis);
    this.hoveredAxis = axis;
    this.hoveredBlocked = !check.ok;
    const targets = check.ok ? check.moving : check.straddlers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !check.ok);
      this.highlightedIds.add(id);
    }
    this.domElement.style.cursor = check.ok ? 'pointer' : 'not-allowed';
  }

  flashBlocked(ids: readonly number[]): void {
    window.clearTimeout(this.flashTimer);
    for (const id of ids) {
      setHighlighted(this.visuals[id], true, true);
      this.highlightedIds.add(id);
    }
    this.flashTimer = window.setTimeout(() => this.clearHover(), 420);
  }

  clearHover(): void {
    for (const id of this.highlightedIds) setHighlighted(this.visuals[id], false, false);
    this.highlightedIds.clear();
    this.hoveredAxis = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
