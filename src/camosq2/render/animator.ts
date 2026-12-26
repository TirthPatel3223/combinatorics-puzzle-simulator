/**
 * Plays moves one after another on its own copy of the position, which lags behind the app's. Pieces swing about the axis of the
 * move and then snap to their exact placements. Ring turns that do not share a ring may run side by side.
 */

import * as THREE from 'three';
import { mat3ToQuat } from '../../puzzle/vec';
import { PIECE_COUNT, pieceMatrices, wedgePiece } from '../geometry';
import { type CamoState, FACE_AXES, type Move, RINGS, SLOTS, STEP_DEGREES } from '../state';
import type { PieceVisual } from './meshes';

interface Queued {
  readonly moves: readonly Move[];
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

/** The pieces a move carries. */
export function movingPieces(state: CamoState, move: Move): number[] {
  if (move.kind === 'ring') return state.ringSlots(move.face).map((s) => wedgePiece(move.ring, state.wedges[move.ring][s]));
  const out: number[] = [];
  for (const c of state.cornersOn(move.face)) {
    out.push(c);
    for (const r of RINGS) for (let k = 0; k < SLOTS; k++) out.push(wedgePiece(r, state.wedges[r][c * SLOTS + k]));
  }
  return out;
}

/** Signed degrees about the side's outward normal. */
export const moveAngle = (m: Move): number => (m.kind === 'half' ? -90 * m.amount : -STEP_DEGREES * m.steps);

/** Neighbouring turns of different rings become one group, to be played at the same time. */
export function groupMoves(moves: readonly Move[]): Move[][] {
  const out: Move[][] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    const free = m.kind === 'ring' && last?.every((x) => x.kind === 'ring' && (x.face !== m.face || x.ring !== m.ring));
    if (free) last.push(m);
    else out.push([m]);
  }
  return out;
}

const Q = new THREE.Quaternion();

/** Put every piece where the position has it. */
export function placeAll(visuals: readonly PieceVisual[], state: CamoState): void {
  const at = pieceMatrices(state);
  for (let p = 0; p < PIECE_COUNT; p++) visuals[p].group.quaternion.set(...mat3ToQuat(at[p])).normalize();
}

export class CamoAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  /** Called after each group of moves has been applied to the displayed position. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: CamoState,
  ) {
    placeAll(visuals, state);
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The position as currently displayed (queued moves not applied yet). */
  get visualState(): CamoState {
    return this.state;
  }

  /** Moves still to be shown, the ones in motion included. */
  get remaining(): number {
    return this.queue.reduce((n, q) => n + q.moves.length, 0) + (this.active?.moves.length ?? 0);
  }

  reset(state: CamoState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    placeAll(this.visuals, state);
  }

  enqueue(moves: readonly Move[], durationMs: number): void {
    this.queue.push({ moves, durationMs });
  }

  private begin(next: Queued, start: number): Active {
    const parts = next.moves.map(
      (m): Part => ({
        axis: new THREE.Vector3(...FACE_AXES[m.face]),
        angle: (moveAngle(m) * Math.PI) / 180,
        pieces: movingPieces(this.state, m).map((id) => ({ id, q: this.visuals[id].group.quaternion.clone() })),
      }),
    );
    return { ...next, start, parts };
  }

  update(now: number): void {
    // When moves are shorter than a frame, several finish in one update: each starts where the one before ended.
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
        Q.setFromAxisAngle(part.axis, part.angle * ease(t));
        for (const p of part.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(Q, p.q);
      }
      if (t < 1) return;
      for (const m of a.moves) this.state.apply(m);
      this.active = null;
      placeAll(this.visuals, this.state);
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
