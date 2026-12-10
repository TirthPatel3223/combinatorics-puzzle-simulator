import * as THREE from 'three';
import { MECH_FACES } from '../geometry';
import { type DuoMove, DuoState } from '../state';
import { type DuoPieceVisual, setPieceOrientation } from './meshes';

interface QueuedTurn {
  readonly move: DuoMove;
  readonly durationMs: number;
}

interface ActiveTurn extends QueuedTurn {
  readonly moving: readonly number[];
  readonly startMs: number;
  readonly axis: THREE.Vector3;
  readonly angle: number;
}

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Plays queued turns one after another; `visualState` is what is on screen. */
export class DuoAnimator {
  private readonly pivot = new THREE.Group();
  private queue: QueuedTurn[] = [];
  private active: ActiveTurn | null = null;
  private state = DuoState.solved();
  onApplied: () => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private readonly visuals: readonly DuoPieceVisual[],
  ) {
    root.add(this.pivot);
    this.sync();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): DuoState {
    return this.state;
  }

  /** Show `state` at once, dropping anything still queued. */
  reset(state: DuoState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.pivot.quaternion.identity();
    this.sync();
  }

  enqueue(move: DuoMove, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  private sync(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setPieceOrientation(v, this.state.orientationIndex(v.pieceId));
    }
  }

  update(nowMs: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const check = this.state.checkTurn(next.move.face, next.move.depth);
      if (!check.ok) return;
      const half = next.move.turns === 2 ? 1.5 : 1;
      this.active = {
        ...next,
        moving: check.moving,
        durationMs: (next.durationMs * half) / (1 + Math.min(this.queue.length, 6) * 0.3),
        startMs: nowMs,
        axis: new THREE.Vector3(...MECH_FACES[next.move.face].dir).normalize(),
        angle: -next.move.turns * (Math.PI / 2),
      };
      this.pivot.quaternion.identity();
      for (const id of check.moving) this.pivot.attach(this.visuals[id].group);
    }

    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (nowMs - a.startMs) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.angle * ease(t));

    if (t >= 1) {
      this.state.apply(a.move);
      this.pivot.quaternion.identity();
      this.active = null;
      this.sync();
      this.onApplied();
    }
  }
}
