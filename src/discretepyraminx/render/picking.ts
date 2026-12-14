import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { EDGE_OF_FACE } from '../geometry';
import type { DiscreteState } from '../state';
import type { PieceVisual } from './meshes';

/** What the pointer is on: a bar (by edge index) or a core cell (by octant). */
export type PickTarget =
  | { readonly kind: 'bar'; readonly edge: number; readonly piece: 'blade' | 'wing'; readonly id: number }
  | { readonly kind: 'core'; readonly octant: number; readonly cell: number }
  | { readonly kind: 'dot'; readonly index: number };

export interface DiscretePickHandlers {
  /** The piece under the pointer, or null. */
  onHover(target: PickTarget | null, clientX: number, clientY: number): void;
  /** A click/tap on a piece. `alternate` = right button or Shift (the other direction). */
  onTurn(target: PickTarget, alternate: boolean): void;
}

const sameTarget = (a: PickTarget | null, b: PickTarget | null) =>
  a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));

/** Click-to-turn: a half edge turns the bar it is on (45 degrees); a core cell turns its half of the core (90 degrees). */
export class DiscretePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: PickTarget | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly halves: readonly PieceVisual[],
    private readonly wings: readonly PieceVisual[],
    private readonly cells: readonly PieceVisual[],
    /** Extra targets in front of the pieces (the plane finder's dots; userData.dot = index). */
    private readonly extra: () => readonly THREE.Object3D[],
    private readonly getState: () => DiscreteState,
    private readonly handlers: DiscretePickHandlers,
  ) {
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  invalidate(): void {}

  targetAt(clientX: number, clientY: number): PickTarget | null {
    const el = this.stage.renderer.domElement;
    const r = el.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const groups = [...this.halves, ...this.wings, ...this.cells].map((v) => v.group);
    const hits = this.raycaster.intersectObjects([...groups, ...this.extra()], true);
    const hit = hits.find((h) => ['half', 'wing', 'cell'].includes(h.object.userData.kind as string) || h.object.userData.dot !== undefined);
    if (!hit) return null;
    if (hit.object.userData.dot !== undefined) return { kind: 'dot', index: hit.object.userData.dot as number };
    const st = this.getState();
    const id = hit.object.userData.id as number;
    if (hit.object.userData.kind === 'cell') return { kind: 'core', octant: st.cells.indexOf(id), cell: id };
    if (hit.object.userData.kind === 'wing') return { kind: 'bar', edge: EDGE_OF_FACE[st.wings[id].face], piece: 'wing', id };
    return { kind: 'bar', edge: EDGE_OF_FACE[st.halves[id].face], piece: 'blade', id };
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const t = this.targetAt(clientX, clientY);
    if (t) this.handlers.onTurn(t, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  private setHovered(t: PickTarget | null, x: number, y: number) {
    this.hovered = t;
    this.stage.renderer.domElement.style.cursor = t ? 'pointer' : '';
    this.handlers.onHover(t, x, y);
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const t = this.targetAt(e.clientX, e.clientY);
    if (!sameTarget(t, this.hovered) || t) this.setHovered(t, e.clientX, e.clientY);
  };
}
