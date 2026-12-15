import * as THREE from 'three';
import { dot } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { CORNERS, type TurnName } from '../geometry';
import type { PolarisState } from '../state';
import { type PolarisVisual, PICK_LAYER } from './meshes';

export type PolarisTurnMode = 'auto' | 'corner' | 'skewb';

export interface PolarisPickHandlers {
  onHover(turn: TurnName | null, clientX: number, clientY: number): void;
  onTurn(turn: TurnName, alternate: boolean): void;
}

/** Pieces on a turn's side of its cut (even when blocked by unskewed corners). */
export function mostlyMoving(st: PolarisState, t: TurnName): readonly number[] {
  const check = st.turnCheck(t);
  return check.ok ? check.moving : [...check.moving, ...check.blockers];
}

/**
 * Click-to-turn raycaster for the 8 corner caps (60° twists) and 8 Skewb axes (120° turns).
 * In `auto` mode: clicking a corner or edge triangle turns its enclosing 60° corner cap;
 * clicking a star center turns the nearest 120° Skewb axis.
 */
export class PolarisPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: TurnName | null = null;
  private mode: PolarisTurnMode = 'auto';

  constructor(
    private readonly stage: Stage,
    private readonly puzzleGroup: THREE.Group,
    private visuals: readonly PolarisVisual[],
    private readonly getState: () => PolarisState,
    private readonly handlers: PolarisPickHandlers,
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  setMode(mode: PolarisTurnMode): void {
    this.mode = mode;
    this.clearHover();
  }

  setVisuals(visuals: readonly PolarisVisual[]): void {
    this.visuals = visuals;
    this.clearHover();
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

    const pieceId = hit.object.userData.pieceId as number;
    const st = this.getState();
    const piece = st.model.pieces[pieceId];
    const local = this.puzzleGroup.worldToLocal(hit.point.clone());
    const p: [number, number, number] = [local.x, local.y, local.z];

    let bestCorner = 0;
    let bestDot = -Infinity;
    for (let i = 0; i < CORNERS.length; i++) {
      const d = dot(p, CORNERS[i].sign);
      if (d > bestDot) {
        bestDot = d;
        bestCorner = i;
      }
    }

    if (this.mode === 'skewb' || (this.mode === 'auto' && piece.kind === 'center')) {
      return CORNERS[bestCorner].name;
    }

    const seat = st.cornerSeatOf(pieceId);
    return seat >= 0 ? CORNERS[seat].twistName : CORNERS[bestCorner].twistName;
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const t = this.partAt(clientX, clientY);
    if (t) this.handlers.onTurn(t, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  private setHovered(turn: TurnName | null, x: number, y: number): void {
    if (turn === null && this.hovered === null) return;
    this.hovered = turn;
    this.handlers.onHover(turn, x, y);
  }

  private readonly onMove = (e: PointerEvent) => {
    if (e.buttons !== 0 || e.pointerType !== 'mouse') {
      this.clearHover();
      return;
    }
    this.setHovered(this.partAt(e.clientX, e.clientY), e.clientX, e.clientY);
  };
}
