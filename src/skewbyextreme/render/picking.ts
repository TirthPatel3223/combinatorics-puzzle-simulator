import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { distance } from '../../puzzle/vec';
import { HANDLE, TURNS, type TurnName } from '../geometry';
import type { ExtremeState } from '../state';
import { type ExtremeVisual, PICK_LAYER } from './meshes';

export interface ExtremePickHandlers {
  onHover(edge: TurnName | null, clientX: number, clientY: number): void;
  /** A click/tap on an edge part. `alternate` = right button or Shift (the other direction). */
  onTurn(edge: TurnName, alternate: boolean): void;
}

/**
 * Click-to-turn for the 12 edges and 8 corners. A piece belongs to several turning parts; the one
 * whose edge midpoint or corner is nearest the clicked point wins. Membership is recomputed when the state changes.
 */
/** Pieces on a turn's side of its cut, whether or not it can turn now. */
export function mostlyMoving(st: ExtremeState, t: TurnName): readonly number[] {
  const check = st.turnCheck(t);
  return check.ok ? check.moving : [...check.moving, ...check.blockers];
}

export class ExtremePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: TurnName | null = null;
  private membership: Map<number, TurnName[]> | null = null;

  constructor(
    private readonly stage: Stage,
    private visuals: readonly ExtremeVisual[],
    private readonly getState: () => ExtremeState,
    private readonly handlers: ExtremePickHandlers,
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  setVisuals(visuals: readonly ExtremeVisual[]): void {
    this.visuals = visuals;
    this.invalidate();
    this.clearHover();
  }

  /** Call after the displayed state changes. */
  invalidate(): void {
    this.membership = null;
  }

  private turnsOf(pieceId: number): TurnName[] {
    if (!this.membership) {
      const st = this.getState();
      const map = new Map<number, TurnName[]>();
      for (const e of TURNS) {
        for (const i of mostlyMoving(st, e)) {
          const list = map.get(i);
          if (list) list.push(e);
          else map.set(i, [e]);
        }
      }
      this.membership = map;
    }
    return this.membership.get(pieceId) ?? [];
  }

  partAt(clientX: number, clientY: number): TurnName | null {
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
    let best: TurnName | null = null;
    let bestD = Infinity;
    for (const e of this.turnsOf(hit.object.userData.pieceId as number)) {
      const d = distance(p, HANDLE[e]);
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

  /** Re-run hover handling at the last pointer position (after a turn changed what is under it). */
  get hoveredTurn(): TurnName | null {
    return this.hovered;
  }

  private setHovered(e: TurnName | null, x: number, y: number) {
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
