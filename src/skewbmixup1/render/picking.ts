import * as THREE from 'three';
import { dot, mat3Vec } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { VARIANT_INFO } from '../config';
import { CORNERS, type TurnName, isCircleTurn } from '../geometry';
import type { Mixup1State } from '../state';
import { type Mixup1Visual, PICK_LAYER } from './meshes';

export type Mixup1TurnMode = 'auto' | 'skewb' | 'half';

export interface PickTarget {
  readonly turn: TurnName;
  readonly degrees: number;
}

export interface Mixup1PickHandlers {
  onHover(target: PickTarget | null, clientX: number, clientY: number): void;
  onTurn(target: PickTarget, alternate: boolean): void;
}

/** Pieces associated with a turn (including blockers if a Skewb cut is blocked). */
export function mostlyMoving(st: Mixup1State, t: TurnName, degrees?: number): readonly number[] {
  const steps60 = isCircleTurn(t) ? 3 : degrees ? Math.round(degrees / 60) : 2;
  const check = st.turnCheck(t, steps60);
  return check.ok ? check.moving : [...check.moving, ...check.blockers];
}

/**
 * Click-to-turn raycaster for Skewb Mixup I:
 *   - `auto`: at cube shape, corners/centers turn 120° Skewb and half-circles turn their adjacent
 *     Skewb cut 60° to align 3 circles; when skewed 60°, clicking an aligned circle flips it 180°
 *     and clicking the active corner returns 60° to cube shape.
 *   - `skewb`: always turns the nearest Skewb axis 120°.
 *   - `half`: turns the nearest Skewb axis 60° (or flips an aligned circle 180° when skewed).
 */
export class Mixup1Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private hovered: PickTarget | null = null;
  private mode: Mixup1TurnMode = 'auto';

  constructor(
    private readonly stage: Stage,
    private readonly puzzleGroup: THREE.Group,
    private visuals: readonly Mixup1Visual[],
    private readonly getState: () => Mixup1State,
    private readonly handlers: Mixup1PickHandlers,
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  setMode(mode: Mixup1TurnMode): void {
    this.mode = mode;
    this.clearHover();
  }

  setVisuals(visuals: readonly Mixup1Visual[]): void {
    this.visuals = visuals;
    this.clearHover();
  }

  partAt(clientX: number, clientY: number): PickTarget | null {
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

    let bestCorner = CORNERS[0];
    let bestDot = -Infinity;
    for (const c of CORNERS) {
      const d = dot(p, c.sign);
      if (d > bestDot) {
        bestDot = d;
        bestCorner = c;
      }
    }

    if (this.mode === 'skewb') {
      return { turn: bestCorner.name, degrees: 120 };
    }

    const circleDeg = VARIANT_INFO[st.model.variant].circleStepDeg;

    // Check if the clicked piece is currently part of an aligned circle (available in both 'auto' and 'half')
    const aligned = st.alignedCircles();
    if (aligned.length > 0) {
      const ac = aligned.find((c) => c.pieces.includes(pieceId));
      if (ac) return { turn: ac.name, degrees: circleDeg };
      const active = st.activeSkewedCorner();
      if (active && (bestCorner.name === active || this.mode === 'half')) {
        return { turn: active, degrees: 60 };
      }
      return { turn: bestCorner.name, degrees: this.mode === 'half' ? 60 : 120 };
    }

    if (this.mode === 'half') {
      return { turn: bestCorner.name, degrees: 60 };
    }

    // Auto mode when Skewb-aligned: clicking a sector skews the Skewb cut that passes through its sphere center
    if (piece.kind === 'halfcircle' && piece.localSphereCenter) {
      const sc = mat3Vec(st.matrix(pieceId), piece.localSphereCenter);
      // The dominant coordinate of sc identifies the stationary center face; pick the opposite corner on sc's Skewb cut
      const ax = Math.abs(sc[0]) > Math.abs(sc[1]) ? (Math.abs(sc[0]) > Math.abs(sc[2]) ? 0 : 2) : Math.abs(sc[1]) > Math.abs(sc[2]) ? 1 : 2;
      const domSign = Math.sign(sc[ax]);
      for (const c of CORNERS) {
        if (Math.abs(dot(sc, c.sign)) < 1e-2 && c.sign[ax] * domSign < 0) {
          return { turn: c.name, degrees: 60 };
        }
      }
    }

    return { turn: bestCorner.name, degrees: 120 };
  }

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const t = this.partAt(clientX, clientY);
    if (t) this.handlers.onTurn(t, alternate);
  }

  clearHover(): void {
    this.setHovered(null, 0, 0);
  }

  private setHovered(target: PickTarget | null, x: number, y: number): void {
    if (target === null && this.hovered === null) return;
    this.hovered = target;
    this.handlers.onHover(target, x, y);
  }

  private readonly onMove = (e: PointerEvent) => {
    if (e.buttons !== 0 || e.pointerType !== 'mouse') {
      this.clearHover();
      return;
    }
    this.setHovered(this.partAt(e.clientX, e.clientY), e.clientX, e.clientY);
  };
}
