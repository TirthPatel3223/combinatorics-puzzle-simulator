import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { CUBIE_UNIT } from '../config';
import { AXIS_INDEX, FACE_AXIS, type FaceId, faceFromNormal } from '../geometry';
import { CAP_TOKEN_FOR_FACE, CORE_OUTER_TOKEN_FOR_FACE, type MoveToken } from '../moves';
import type { CrazyBadState } from '../state';
import { type CrazyBadVisual, PICK_LAYER } from './meshes';

export interface CrazyBadPickHandlers {
  onHover(token: MoveToken | null, clientX: number, clientY: number): void;
  /** A click/tap on the puzzle. `alternate` = right button or Shift (counterclockwise). */
  onTurn(token: MoveToken, alternate: boolean): void;
}

/**
 * Click-to-turn picker for the CrazyBad 4×4×5 Cuboid:
 *
 *   - Raycasts against the invisible sharp-box pick layer so every click lands cleanly on one
 *     exact orthogonal face of a cubie.
 *   - Clicking the top face (+Y) of any cap piece (iy = +5) targets `U` (showing live red
 *     bandaging feedback whenever fewer than 16 caps are on top!).
 *   - Clicking the exposed +Y top face of a core piece (iy = +3, revealed when caps leave top)
 *     targets `Uw` (the always-free top 4×4×4 core layer).
 *   - Clicking the outer face of a cap piece when all 16 caps have been gathered onto another face
 *     (`D`, `R`, `L`, `F`, `B`) targets that face's unlocked cap layer (`Dc`, `Rc`, `Lc`, `Fc`, `Bc`).
 *   - Clicking any other exterior face (`D`, `R`, `L`, `F`, `B`) targets that face's outer layer.
 */
export class CrazyBadPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: MoveToken | null = null;
  private readonly targets: THREE.Object3D[];

  constructor(
    private readonly stage: Stage,
    visuals: readonly CrazyBadVisual[],
    private readonly getState: () => CrazyBadState,
    private readonly handlers: CrazyBadPickHandlers,
  ) {
    this.targets = visuals.map((v) => v.group);
    this.raycaster.layers.set(PICK_LAYER);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  invalidate(): void {
    /* grid positions are queried live from getState() */
  }

  tokenAt(clientX: number, clientY: number): MoveToken | null {
    const el = this.stage.renderer.domElement;
    const r = el.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hit = this.raycaster
      .intersectObjects(this.targets, true)
      .find((h) => typeof h.object.userData.pieceId === 'number');
    if (!hit) return null;

    const pieceId = hit.object.userData.pieceId as number;
    const st = this.getState();
    const gp = st.pos[pieceId];

    // Determine which orthogonal face of the hit cubie was clicked (in puzzle-local coords).
    const local = this.stage.root.worldToLocal(hit.point.clone());
    const halfStep = CUBIE_UNIT * 0.5;
    const dx = local.x - gp[0] * halfStep;
    const dy = local.y - gp[1] * halfStep;
    const dz = local.z - gp[2] * halfStep;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    const az = Math.abs(dz);
    let hitFace: FaceId;
    if (ay >= ax && ay >= az) hitFace = faceFromNormal([0, dy >= 0 ? 1 : -1, 0]);
    else if (ax >= ay && ax >= az) hitFace = faceFromNormal([dx >= 0 ? 1 : -1, 0, 0]);
    else hitFace = faceFromNormal([0, 0, dz >= 0 ? 1 : -1]);

    // Check whether the clicked face is on a cap layer (±5 along hitFace's axis).
    const { axis, sign } = FACE_AXIS[hitFace];
    const axIdx = AXIS_INDEX[axis];
    const isOuterCapSurface = gp[axIdx] === 5 * sign;

    if (hitFace === 'U') {
      // Top cap pieces target U (shows red bandaging when incomplete); exposed top core pieces target Uw.
      return isOuterCapSurface ? 'U' : 'Uw';
    }

    // If all 16 cap pieces are assembled on `hitFace` and the user clicks that cap face, turn its cap layer!
    if (isOuterCapSurface && st.activeCapFace() === hitFace) {
      return CAP_TOKEN_FOR_FACE[hitFace];
    }

    // Otherwise, clicking a side/bottom exterior face turns that face's outer layer (R, L, F, B, D).
    // If clicking an inner exposed side of a protruding piece (so gp is NOT in the outer slice of hitFace),
    // pick the closest outer face the piece actually lies in.
    const outerToken = CORE_OUTER_TOKEN_FOR_FACE[hitFace];
    if (gp[axIdx] * sign >= 3) return outerToken;

    // Fallback for clicking the exposed inner black side wall of a protruding cap piece:
    // if the piece sits at ±5 on some axis, target that cap's face (U if +Y, else that face's outer turn).
    if (gp[1] === 5) return 'U';
    if (gp[1] === -5) return st.activeCapFace() === 'D' ? 'Dc' : 'D';
    if (gp[0] === 5) return st.activeCapFace() === 'R' ? 'Rc' : 'R';
    if (gp[0] === -5) return st.activeCapFace() === 'L' ? 'Lc' : 'L';
    if (gp[2] === 5) return st.activeCapFace() === 'F' ? 'Fc' : 'F';
    if (gp[2] === -5) return st.activeCapFace() === 'B' ? 'Bc' : 'B';

    return outerToken;
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const t = this.tokenAt(clientX, clientY);
    if (t) this.handlers.onTurn(t, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  get hoveredToken(): MoveToken | null {
    return this.hovered;
  }

  private setHovered(t: MoveToken | null, x: number, y: number) {
    this.hovered = t;
    this.stage.renderer.domElement.style.cursor = t ? 'pointer' : '';
    this.handlers.onHover(t, x, y);
  }

  private pending: { x: number; y: number } | null = null;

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
