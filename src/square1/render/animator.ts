/**
 * Plays moves one after another on its own copy of the position, which lags behind the app's. Pieces
 * swing about the axis of the move and then snap to their exact placements.
 */

import * as THREE from 'three';
import { MIDDLE_RIGHT, SLICE_AXIS, STEP_ANGLE } from '../geometry';
import { BOTTOM, type Move, type Square1State, TOP } from '../state';
import { type PieceVisual, placeAll } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
}

interface Part {
  readonly axis: THREE.Vector3;
  /** Radians, signed. */
  readonly angle: number;
  readonly pieces: readonly { readonly id: number; readonly q: THREE.Quaternion }[];
}

interface Active extends Queued {
  readonly start: number;
  readonly parts: readonly Part[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const UP = new THREE.Vector3(0, 1, 0);
const SLICE = new THREE.Vector3(...SLICE_AXIS);

/** The pieces a move carries: those of the turned layers, or of the half right of the slice. */
export function movingPieces(state: Square1State, move: Move): number[] {
  if (move.kind === 'turn') {
    return [...new Set([...(move.top ? state.top : []), ...(move.bottom ? state.bottom : [])])];
  }
  return [...new Set([...state.top.slice(0, 6), ...state.bottom.slice(0, 6), MIDDLE_RIGHT])];
}

export class Square1Animator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each move has been applied to the displayed position. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: Square1State,
  ) {
    placeAll(visuals, state);
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The position as currently displayed (queued moves not applied yet). */
  get visualState(): Square1State {
    return this.state;
  }

  /** Moves still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  reset(state: Square1State): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    placeAll(this.visuals, state);
  }

  enqueue(move: Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  private part(ids: readonly number[], axis: THREE.Vector3, angle: number): Part {
    return { axis, angle, pieces: ids.map((id) => ({ id, q: this.visuals[id].group.quaternion.clone() })) };
  }

  private begin(next: Queued, start: number): Active {
    const { move } = next;
    const parts: Part[] = [];
    if (move.kind === 'slash') {
      parts.push(this.part(movingPieces(this.state, move), SLICE, -Math.PI));
    } else {
      for (const [layer, steps] of [[TOP, move.top], [BOTTOM, move.bottom]] as const) {
        const angle = (STEP_ANGLE[layer] * steps * Math.PI) / 180;
        if (steps) parts.push(this.part([...new Set(this.state.ring(layer))], UP, angle));
      }
    }
    return { ...next, start, parts };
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
      for (const part of a.parts) {
        this.spin.setFromAxisAngle(part.axis, part.angle * ease(t));
        for (const p of part.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.q);
      }
      if (t < 1) return;
      this.state.apply(a.move);
      this.active = null;
      placeAll(this.visuals, this.state);
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
