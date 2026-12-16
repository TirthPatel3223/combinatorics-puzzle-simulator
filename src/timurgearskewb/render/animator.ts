/**
 * Plays turns one after another on its own copy of the state, which lags behind the app's. The carried
 * pieces swing about the corner's axis and then snap to their exact placements; the gear of the geared
 * corner on that diagonal turns in its carrier and the three suns of the turning half spin on their own axes.
 */

import * as THREE from 'three';
import { CORNERS, type Move, moveAngle } from '../geometry';
import { PIECES } from '../pieces';
import type { TimurGearSkewbState } from '../state';
import { type PieceVisual, gearPlacement, groupPlacement, sunPlacement } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
  /** Keep this duration however long the queue is. */
  readonly steady: boolean;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly pieces: readonly { readonly id: number; readonly q: THREE.Quaternion }[];
  readonly gearPiece: number;
  readonly gearFrom: number;
  /** The suns that spin on their own axes with this turn, and their tooth counts when it began. */
  readonly suns: readonly { readonly id: number; readonly from: number }[];
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class TimurGearSkewbAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed state. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: readonly PieceVisual[],
    private state: TimurGearSkewbState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as currently displayed (queued turns not applied yet). */
  get visualState(): TimurGearSkewbState {
    return this.state;
  }

  reset(state: TimurGearSkewbState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  /** Turns still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  enqueue(move: Move, durationMs: number, steady = false): void {
    this.queue.push({ move, durationMs, steady });
  }

  syncAll(): void {
    this.visuals.forEach((v, i) => {
      groupPlacement(this.state.pose(i), v.group.quaternion);
      if (v.gear) gearPlacement(PIECES[i].corner, this.state.gearSteps(PIECES[i].gear), v.gear.quaternion);
      if (v.spinner) sunPlacement(i, this.state.sunSteps(i), v.spinner.quaternion);
    });
  }

  private begin(next: Queued, start: number): Active {
    const gearPiece = this.state.gearPiece(next.move);
    return {
      ...next,
      // A long queue (a long algorithm) plays faster.
      durationMs: next.steady ? next.durationMs : next.durationMs / (1 + Math.min(this.queue.length, 8) * 0.25),
      start,
      axis: new THREE.Vector3(...CORNERS[next.move.corner].vertex).normalize(),
      pieces: this.state.members(next.move).map((id) => ({ id, q: this.visuals[id].group.quaternion.clone() })),
      gearPiece,
      gearFrom: this.state.gearSteps(PIECES[gearPiece].gear),
      suns: this.state.gearSuns(next.move).map((id) => ({ id, from: this.state.sunSteps(id) })),
    };
  }

  update(now: number): void {
    // When turns are shorter than a frame, several finish in one update: each starts where the one
    // before ended, so a scramble takes the same time on a slow screen as on a fast one.
    let start = now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, start);
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - a.start) / a.durationMs));
      const e = ease(t);
      this.spin.setFromAxisAngle(a.axis, moveAngle(a.move) * e);
      for (const p of a.pieces) this.visuals[p.id].group.quaternion.multiplyQuaternions(this.spin, p.q);
      const gear = this.visuals[a.gearPiece].gear;
      if (gear) gearPlacement(PIECES[a.gearPiece].corner, a.gearFrom + a.move.dir * e, gear.quaternion);
      for (const sun of a.suns) {
        const spinner = this.visuals[sun.id].spinner;
        if (spinner) sunPlacement(sun.id, sun.from - a.move.dir * e, spinner.quaternion);
      }
      if (t < 1) return;
      this.state.apply(a.move);
      this.active = null;
      this.syncAll();
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
