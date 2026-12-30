/**
 * Plays turns one after another on its own copy of the position, which lags behind the app's. The tiles keep their places
 * while the magnets slide past each other, and jump in or out as the turn comes to rest and the new pairs meet.
 */

import * as THREE from 'three';
import { TIMING } from '../config';
import type { Move, OsCubeState } from '../state';
import { type TileVisual, type Visuals, normalOf, placeAll, setTile } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  /** Radians, signed. */
  readonly angle: number;
  readonly after: OsCubeState;
  readonly corners: readonly { readonly group: THREE.Group; readonly q: THREE.Quaternion }[];
  readonly tiles: readonly { readonly tile: TileVisual; readonly out: boolean }[];
}

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const snap = (t: number) => 1 - Math.pow(1 - t, 3);

/** The angle of a turn, radians: positive is counter-clockwise seen from outside. */
export const turnAngle = (m: Move): number => (m.quarters === 3 ? Math.PI / 2 : (-m.quarters * Math.PI) / 2);

export class OsCubeAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  private readonly spin = new THREE.Quaternion();
  /** Called after each turn has been applied to the displayed position. */
  onApplied: () => void = () => {};

  constructor(
    private readonly visuals: Visuals,
    private state: OsCubeState,
  ) {
    placeAll(visuals, state);
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The position as displayed (queued turns not applied yet). */
  get visualState(): OsCubeState {
    return this.state;
  }

  /** Turns still to be shown, the one in motion included. */
  get remaining(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  reset(state: OsCubeState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    placeAll(this.visuals, state);
  }

  enqueue(move: Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  private begin(next: Queued, start: number): Active {
    const after = this.state.clone();
    after.apply(next.move);
    const before = this.state.raised();
    const { corners } = this.visuals;
    return {
      ...next,
      start,
      after,
      axis: normalOf(next.move.face),
      angle: turnAngle(next.move),
      corners: this.state.layer(next.move.face).map((i) => ({ group: corners[i].group, q: corners[i].group.quaternion.clone() })),
      tiles: after.raised().flatMap((out, k) => (out === before[k] ? [] : [{ tile: corners[Math.floor(k / 3)].tiles[k % 3], out }])),
    };
  }

  update(now: number): void {
    // When turns are shorter than a frame, several finish in one update: each starts where the one before ended, so a
    // sequence takes the same time on a slow screen as on a fast one.
    let start = now;
    for (;;) {
      if (!this.active) {
        const next = this.queue.shift();
        if (!next) return;
        this.active = this.begin(next, start);
      }
      const a = this.active;
      const t = a.durationMs <= 0 ? 1 : clamp((now - a.start) / a.durationMs);
      this.spin.setFromAxisAngle(a.axis, a.angle * ease(clamp(t / TIMING.turnShare)));
      for (const c of a.corners) c.group.quaternion.multiplyQuaternions(this.spin, c.q);
      const pop = snap(clamp((t - TIMING.popFrom) / (1 - TIMING.popFrom)));
      for (const { tile, out } of a.tiles) setTile(tile, out ? pop : 1 - pop);
      if (t < 1) return;
      this.state = a.after;
      this.active = null;
      placeAll(this.visuals, this.state);
      this.onApplied();
      start = a.start + a.durationMs;
    }
  }
}
