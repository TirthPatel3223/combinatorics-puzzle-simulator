import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { EDGE_OF_FACE } from '../geometry';
import type { DiscreteState } from '../state';
import type { PieceVisual } from './meshes';

export interface DiscretePickHandlers {
  /** Edge under the pointer (index into EDGES) or null. */
  onHover(edge: number | null, clientX: number, clientY: number): void;
  /** A click/tap on a piece. `alternate` = right button or Shift (the other direction). */
  onTurn(edge: number, alternate: boolean): void;
}

/** Click-to-turn: a half edge turns the bar it is on (45 degrees); a core cell does nothing. */
export class DiscretePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: number | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly halves: readonly PieceVisual[],
    private readonly getState: () => DiscreteState,
    private readonly handlers: DiscretePickHandlers,
  ) {
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  invalidate(): void {}

  edgeAt(clientX: number, clientY: number): number | null {
    const el = this.stage.renderer.domElement;
    const r = el.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(
      this.halves.map((v) => v.group),
      true,
    );
    const hit = hits.find((h) => h.object.userData.kind === 'half');
    if (!hit) return null;
    const slot = this.getState().halves[hit.object.userData.id as number];
    return EDGE_OF_FACE[slot.face];
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const e = this.edgeAt(clientX, clientY);
    if (e !== null) this.handlers.onTurn(e, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  private setHovered(e: number | null, x: number, y: number) {
    this.hovered = e;
    this.stage.renderer.domElement.style.cursor = e !== null ? 'pointer' : '';
    this.handlers.onHover(e, x, y);
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const edge = this.edgeAt(e.clientX, e.clientY);
    if (edge !== this.hovered || edge !== null) this.setHovered(edge, e.clientX, e.clientY);
  };
}
