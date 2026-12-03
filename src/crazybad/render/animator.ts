import * as THREE from 'three';
import { FACE_NORMAL } from '../geometry';
import { MOVE_SPECS, QUARTER_RAD } from '../moves';
import type { CrazyBadState, Move } from '../state';
import { type CrazyBadVisual, setPieceTransform } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
}

interface PieceMotion {
  readonly id: number;
  readonly fromPos: THREE.Vector3;
  readonly fromQuat: THREE.Quaternion;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly totalAngle: number;
  readonly motions: readonly PieceMotion[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const qTurn = new THREE.Quaternion();

function buildMotions(
  state: CrazyBadState,
  visuals: readonly CrazyBadVisual[],
  move: Move,
): { axis: THREE.Vector3; totalAngle: number; motions: PieceMotion[] } {
  const spec = MOVE_SPECS[move.token];
  const axis = new THREE.Vector3(...FACE_NORMAL[spec.face]);
  const totalAngle = QUARTER_RAD * move.amount;
  const ids = state.movingPieces(move.token);
  const motions = ids.map((id) => ({
    id,
    fromPos: visuals[id].group.position.clone(),
    fromQuat: visuals[id].group.quaternion.clone(),
  }));
  return { axis, totalAngle, motions };
}

/**
 * Plays moves one after another around the true center-shifted rotation axes through (0, 0, 0).
 * Because every moving piece's world offset from (0, 0, 0) rotates together with its local
 * orientation, turning a 4×5 face visibly swings the 5th top cap layer around the core centre so
 * it protrudes out of the bottom or side face!
 */
export class CrazyBadAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  onApplied: (m: Move) => void = () => {};

  constructor(
    private readonly visuals: readonly CrazyBadVisual[],
    private state: CrazyBadState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): CrazyBadState {
    return this.state;
  }

  reset(state: CrazyBadState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(move: Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  syncAll(): void {
    for (const v of this.visuals) {
      setPieceTransform(v, this.state.pos[v.pieceId], this.state.ori[v.pieceId]);
    }
  }

  /**
   * Freeze `move` at fraction `t` (0..1, linear) from the currently displayed state without
   * mutating it; `null` snaps back to rest.
   */
  previewAt(move: Move | null, t = 0.5): void {
    this.syncAll();
    if (!move) return;
    const { axis, totalAngle, motions } = buildMotions(this.state, this.visuals, move);
    qTurn.setFromAxisAngle(axis, totalAngle * t);
    for (const m of motions) {
      const g = this.visuals[m.id].group;
      g.position.copy(m.fromPos).applyQuaternion(qTurn);
      g.quaternion.copy(qTurn).multiply(m.fromQuat);
    }
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const { axis, totalAngle, motions } = buildMotions(this.state, this.visuals, next.move);
      const n = Math.abs(next.move.amount);
      const durationMs = (next.durationMs * (0.7 + 0.3 * n)) / (1 + Math.min(this.queue.length, 6) * 0.35);
      this.active = { ...next, durationMs, start: now, axis, totalAngle, motions };
    }
    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    const e = ease(t);
    qTurn.setFromAxisAngle(a.axis, a.totalAngle * e);
    for (const m of a.motions) {
      const g = this.visuals[m.id].group;
      g.position.copy(m.fromPos).applyQuaternion(qTurn);
      g.quaternion.copy(qTurn).multiply(m.fromQuat);
    }
    if (t >= 1) {
      this.state.apply(a.move, false);
      this.active = null;
      this.syncAll();
      this.onApplied(a.move);
    }
  }
}
