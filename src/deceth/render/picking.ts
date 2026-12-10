import * as THREE from 'three';
import { distance } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { EDGES, EDGE_HANDLE, type EdgeName } from '../geometry';
import type { DecethState, Layer } from '../state';
import type { DecethVisual } from './meshes';

export interface DecethPickHandlers {
  onHover(edge: EdgeName | null, clientX: number, clientY: number): void;
  /** A click/tap on a grip. `alternate` = right button or Shift (the other direction). */
  onTurn(edge: EdgeName, alternate: boolean): void;
}

/**
 * Click-to-turn. A piece belongs to several grips; the one whose edge midpoint is nearest the
 * clicked point wins. Membership is recomputed when the state or the layer changes.
 */
export class DecethPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: EdgeName | null = null;
  private membership = new Map<number, EdgeName[]>();

  constructor(
    private readonly stage: Stage,
    private readonly visuals: readonly DecethVisual[],
    private readonly getState: () => DecethState,
    private readonly getLayer: () => Layer,
    private readonly handlers: DecethPickHandlers,
  ) {
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  /** Call after the displayed state or the layer changes. */
  invalidate(): void {
    this.membership.clear();
  }

  private edgesOf(pieceId: number): EdgeName[] {
    let list = this.membership.get(pieceId);
    if (!list) {
      const st = this.getState();
      const layer = this.getLayer();
      list = EDGES.filter((e) => st.contains(pieceId, e, layer));
      this.membership.set(pieceId, list);
    }
    return list;
  }

  partAt(clientX: number, clientY: number): EdgeName | null {
    const el = this.stage.renderer.domElement;
    const r = el.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(
      this.visuals.map((v) => v.group),
      true,
    );
    const hit = hits.find((h) => typeof h.object.userData.pieceId === 'number');
    if (!hit) return null;
    const local = this.stage.root.worldToLocal(hit.point.clone());
    const p: [number, number, number] = [local.x, local.y, local.z];
    let best: EdgeName | null = null;
    let bestD = Infinity;
    for (const e of this.edgesOf(hit.object.userData.pieceId as number)) {
      const d = distance(p, EDGE_HANDLE[e]);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const e = this.partAt(clientX, clientY);
    if (e) this.handlers.onTurn(e, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  private setHovered(e: EdgeName | null, x: number, y: number) {
    this.hovered = e;
    this.stage.renderer.domElement.style.cursor = e ? 'pointer' : '';
    this.handlers.onHover(e, x, y);
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const edge = this.partAt(e.clientX, e.clientY);
    if (edge !== this.hovered || edge) this.setHovered(edge, e.clientX, e.clientY);
  };
}
