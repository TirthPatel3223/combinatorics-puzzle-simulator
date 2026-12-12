/**
 * Plays moves one after another on its own copy of the position, which lags behind the app's. The
 * carried pieces swing about the axis of the move and then snap to their exact placements.
 */

import * as THREE from 'three';
import { SECTOR_DEG } from '../config';
import { NORMALS } from '../geometry';
import type { Move, TimeMachineState } from '../state';
import { type PieceVisual, placeAll, visualIndex } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  /** Radians, signed. */
  readonly angle: number;
  readonly pieces: readonly { readonly index: number; readonly q: THREE.Quaternion }[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The pieces a move carries, as indices into the visuals. */
export function movingVisuals(state: TimeMachineState, move: Move): number[] {
  if (move.kind === 'dial') return state.wheel(move.face).map((p) => visualIndex('ring', p));
  const { corners, rings } = state.layer(move.face);
  return [...corners.map((c) => visualIndex('corner', c)), ...rings.map((p) => visualIndex('ring', p))];
}

/** The angle a move swings through, radians (positive is counter-clockwise seen from outside). */
export function moveAngle(move: Move): number {
  if (move.kind === 'dial') return (-move.steps * SECTOR_DEG * Math.PI) / 180;
  // A clockwise quarter is -90 degrees; three of them are one quarter the other way.
  return move.quarters === 3 ? Math.PI / 2 : (-move.quarters * Math.PI) / 2;
}

export class TimeMachineAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each move has been applied to the displayed position. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: TimeMachineState,
  ) {
    placeAll(visuals, state);
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The position as currently displayed (queued moves not applied yet). */
  get visualState(): TimeMachineState {
    return this.state;
  }

  /** Moves still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  reset(state: TimeMachineState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    placeAll(this.visuals, state);
  }

  enqueue(move: Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  private begin(next: Queued, start: number): Active {
    const { move } = next;
    const n = NORMALS[move.face];
    return {
      ...next,
      start,
      axis: new THREE.Vector3(n[0], n[1], n[2]),
      angle: moveAngle(move),
      pieces: movingVisuals(this.state, move).map((index) => ({ index, q: this.visuals[index].group.quaternion.clone() })),
    };
  }

  update(now: number): void {
    // When moves are shorter than a frame, several finish in one update: each starts where the one
    // before ended, so a sequence takes the same time on a slow screen as on a fast one.
    let start = now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, start);
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      this.spin.setFromAxisAngle(a.axis, a.angle * ease(t));
      for (const p of a.pieces) this.visuals[p.index].group.quaternion.multiplyQuaternions(this.spin, p.q);
      if (t < 1) return;
      this.state.apply(a.move);
      this.active = null;
      placeAll(this.visuals, this.state);
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
