import * as THREE from 'three';
import { cornerOfTurn, isCircleTurn } from '../geometry';
import type { AppliedTurn } from '../notation';
import type { Mixup1State } from '../state';
import { type Mixup1Visual, setPieceTransform } from './meshes';

interface Queued {
  readonly turn: AppliedTurn;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly pieces: readonly number[];
  readonly axis: THREE.Vector3;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Plays Skewb turns (±60° / ±120°) and Circle flips (180°) sequentially on a Three.js
 * pivot, committing the exact 120-element orientation table state at turn completion.
 */
export class Mixup1Animator {
  private readonly pivot = new THREE.Group();
  private queue: Queued[] = [];
  private active: Active | null = null;
  onApplied: (t: AppliedTurn) => void = () => {};

  constructor(
    private readonly puzzleGroup: THREE.Group,
    private visuals: readonly Mixup1Visual[],
    private state: Mixup1State,
  ) {
    puzzleGroup.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): Mixup1State {
    return this.state;
  }

  reset(visuals: readonly Mixup1Visual[], state: Mixup1State): void {
    if (this.active) for (const i of this.active.pieces) this.puzzleGroup.add(this.visuals[i].group);
    this.queue = [];
    this.active = null;
    this.visuals = visuals;
    this.state = state;
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(turn: AppliedTurn, durationMs: number): void {
    this.queue.push({ turn, durationMs });
  }

  syncAll(): void {
    for (const v of this.visuals) {
      if (v.group.parent !== this.puzzleGroup) this.puzzleGroup.add(v.group);
      setPieceTransform(v, this.state.matrix(v.pieceId));
    }
  }

  update(now: number): void {
    while (this.active || this.queue.length > 0) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        const check = this.state.turnCheck(next.turn.turn, next.turn.steps60);
        let axisVec: readonly [number, number, number];
        if (isCircleTurn(next.turn.turn)) {
          const ac = this.state.alignedCircles().find((c) => c.name === next.turn.turn)!;
          axisVec = ac.axis;
        } else {
          axisVec = cornerOfTurn(next.turn.turn).axis;
        }
        const magRad = Math.abs(next.turn.angle);
        const share = 0.65 + 0.35 * Math.min(1, magRad / Math.PI);
        const speedBoost = 1 + Math.min(this.queue.length, 8) * 0.35;
        const durationMs = (next.durationMs * share) / speedBoost;
        this.active = {
          ...next,
          durationMs,
          start: now,
          pieces: check.moving,
          axis: new THREE.Vector3(...axisVec),
        };
        this.pivot.quaternion.identity();
        for (const i of check.moving) this.pivot.attach(this.visuals[i].group);
      }

      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
      this.pivot.quaternion.setFromAxisAngle(a.axis, a.turn.angle * ease(t));

      if (t < 1) return;

      this.state.apply(a.turn);
      this.pivot.quaternion.identity();
      for (const i of a.pieces) this.puzzleGroup.add(this.visuals[i].group);
      this.active = null;
      this.syncAll();
      this.onApplied(a.turn);
    }
  }
}
