import * as THREE from 'three';
import { FACES, type Move, moveAngle } from '../../petaminx/geometry';
import type { BigminxState } from '../state';
import { type BigminxVisuals, TURNS } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}
interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly pieces: readonly number[];
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Plays turns one after another on its own copy of the state, which lags behind the app's. */
export class BigminxAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  private readonly turned = new THREE.Quaternion();
  onApplied: () => void = () => {};

  constructor(private readonly visuals: BigminxVisuals, private state: BigminxState) {
    this.syncAll();
  }
  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }
  get visualState(): BigminxState {
    return this.state;
  }
  /** Turns still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }
  reset(state: BigminxState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }
  enqueue(move: Move, durationMs: number, steady = false): void {
    this.queue.push({ move, durationMs, steady });
  }
  private syncAll(): void {
    this.sync(this.state.model.pieces.map((_, i) => i));
  }
  private sync(pieces: readonly number[]): void {
    for (const i of pieces) this.visuals.setPose(i, TURNS[this.state.pose(i)]);
  }
  update(now: number): void {
    // When turns are shorter than a frame, several finish in one update, so a scramble takes as long on a slow screen.
    let start = now;
    const moved = new Set<number>();
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) break;
        this.active = {
          ...next,
          durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
          start,
          axis: new THREE.Vector3(...FACES[next.move.face].n),
          pieces: this.state.members(next.move),
        };
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      if (t < 1) {
        this.sync([...moved]);
        this.spin.setFromAxisAngle(a.axis, moveAngle(a.move) * ease(t));
        for (const i of a.pieces) this.visuals.setPose(i, this.turned.multiplyQuaternions(this.spin, TURNS[this.state.pose(i)]));
        return;
      }
      this.state.apply(a.move, a.pieces as number[]);
      for (const i of a.pieces) moved.add(i);
      this.active = null;
      this.onApplied();
      start = a.start + a.durationMs;
    }
    this.sync([...moved]);
  }
}
