import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { AXIS_INDEX, FACE_AXIS, type FaceId, boxCenter, boxSize, normalToFace } from '../geometry';
import { discFace } from '../circles';
import { drawnBox } from '../model';
import type { CuboidState } from '../state';
import { faceOnRay } from './bigCube';
import { type CuboidVisual, PICK_LAYER } from './meshes';

export interface CuboidPickHandlers {
  onHover(token: string | null, clientX: number, clientY: number): void;
  /** Click/tap on the puzzle. `alternate` = right button or Shift (counterclockwise). */
  onTurn(token: string, alternate: boolean): void;
}

/**
 * Generalized click-to-turn picker for every cuboid model (1×2×3 through 3×3×9 and Extended 3×5×7):
 *
 *   - Raycasts against the invisible sharp-box pick layer so hits land cleanly on exact faces.
 *   - Computes which face of the piece's rectangular box was hit by normalizing the hit offset by
 *     the piece's half-extents (accurate even on 3×1×1 bars and 3×3×3 corners).
 *   - Selects the outermost slice on that face's axis & side containing the clicked piece (so
 *     clicking an outer cap targets `U`, clicking an exposed inner layer targets `2U`/`3U`, etc.).
 *   - If that face's axis has no cuts (e.g. clicking the flat top face of a 1×3×3 Floppy),
 *     falls back to the outermost cut containing the piece on the other axes!
 */
export class CuboidPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: string | null = null;
  private targets: THREE.Object3D[] = [];
  private pending: { x: number; y: number } | null = null;

  constructor(
    private readonly stage: Stage,
    visuals: readonly CuboidVisual[],
    private readonly getState: () => CuboidState,
    private readonly handlers: CuboidPickHandlers,
  ) {
    this.setVisuals(visuals);
    this.raycaster.layers.set(PICK_LAYER);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', this.onLeave);
  }

  setVisuals(visuals: readonly CuboidVisual[]): void {
    this.targets = visuals.map((v) => v.group);
    this.clearHover();
  }

  invalidate(): void {
    /* queried live from getState() */
  }

  dispose(): void {
    const el = this.stage.renderer.domElement;
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerleave', this.onLeave);
  }

  tokenAt(clientX: number, clientY: number): string | null {
    const el = this.stage.renderer.domElement;
    const r = el.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const { model } = this.getState();
    if (model.spec.shape) {
      // A big cube never changes shape, so the face alone says which layer a click turns.
      const ray = this.raycaster.ray.clone().applyMatrix4(this.stage.root.matrixWorld.clone().invert());
      return faceOnRay(model, ray.origin, ray.direction.normalize());
    }
    const hit = this.raycaster
      .intersectObjects(this.targets, true)
      .find((h) => typeof h.object.userData.pieceId === 'number');
    if (!hit) return null;

    const pieceId = hit.object.userData.pieceId as number;
    const st = this.getState();
    const box = st.boxes[pieceId];
    const s = st.model.halfUnitScale;
    const drawn = drawnBox(st.model, box);
    const [cx, cy, cz] = boxCenter(drawn);
    const [hx, hy, hz] = boxSize(drawn).map((d) => Math.max(1e-6, d * s * 0.5));

    const local = this.stage.root.worldToLocal(hit.point.clone());
    const nx = (local.x - cx * s) / hx;
    const ny = (local.y - cy * s) / hy;
    const nz = (local.z - cz * s) / hz;
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    let hitFace: FaceId;
    if (ay >= ax && ay >= az) hitFace = normalToFace([0, ny >= 0 ? 1 : -1, 0]);
    else if (ax >= ay && ax >= az) hitFace = normalToFace([nx >= 0 ? 1 : -1, 0, 0]);
    else hitFace = normalToFace([0, 0, nz >= 0 ? 1 : -1]);

    const { axis, sign } = FACE_AXIS[hitFace];
    const ai = AXIS_INDEX[axis];

    // 1. Prefer the outermost slice on `(axis, sign)` that contains `box`.
    const axisSlices = st.catalog.byAxis[axis].filter((sl) => sl.side === sign);
    axisSlices.sort((a, b) => a.depth - b.depth);
    const inCircle = discFace(st, pieceId);
    for (const sl of axisSlices) {
      // A click on a circle turns the circle, a click beside it the layer.
      if (sl.slot) {
        if (sl.slot === inCircle) return sl.token;
        continue;
      }
      if (sign === 1 ? box[ai * 2] >= sl.cut : box[ai * 2 + 1] <= sl.cut) {
        return sl.token;
      }
    }

    // 2. Fallback (e.g. clicking the flat top/bottom of a 1×N×M floppy, or clicking the exposed inner
    //    side of a shifted piece): pick the outermost slice across all axes containing `box`,
    //    breaking ties by proximity of the click point toward that slice's face.
    let bestToken: string | null = null;
    let bestScore = -Infinity;
    for (const sl of st.catalog.primary) {
      if (sl.slot) continue;
      const sai = AXIS_INDEX[sl.axis];
      const inside = sl.side === 1 ? box[sai * 2] >= sl.cut : box[sai * 2 + 1] <= sl.cut;
      if (!inside) continue;
      // Prefer shallowest depth (outermost slice) and largest normalized coordinate toward sl's face.
      const coord = sl.axis === 'X' ? local.x : sl.axis === 'Y' ? local.y : local.z;
      const score = -sl.depth * 10 + sl.side * coord;
      if (score > bestScore) {
        bestScore = score;
        bestToken = sl.token;
      }
    }

    return bestToken;
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const t = this.tokenAt(clientX, clientY);
    if (t) this.handlers.onTurn(t, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  get hoveredToken(): string | null {
    return this.hovered;
  }

  private setHovered(t: string | null, x: number, y: number) {
    this.hovered = t;
    this.stage.renderer.domElement.style.cursor = t ? 'pointer' : '';
    this.handlers.onHover(t, x, y);
  }

  private onLeave = () => this.clearHover();

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const first = this.pending === null;
    this.pending = { x: e.clientX, y: e.clientY };
    if (!first) return;
    requestAnimationFrame(() => {
      const p = this.pending!;
      this.pending = null;
      const t = this.tokenAt(p.x, p.y);
      if (t !== this.hovered || t) this.setHovered(t, p.x, p.y);
    });
  };
}
