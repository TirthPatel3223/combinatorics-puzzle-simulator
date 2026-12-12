import * as THREE from 'three';
import type { Notated } from '../notation';
import { CUBE_NORMAL, CELL_HOME } from '../geometry';
import { DiscreteState } from '../state';
import { type PieceVisual, setCellPose, setHalfPose } from './meshes';

interface Queued {
  readonly turn: Notated;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly groups: readonly THREE.Group[];
  readonly axis: THREE.Vector3;
  readonly angle: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Plays moves one after another. Moves arrive already checked; the animator turns the moving pieces on a
 * pivot about the move's axis and, at the end, applies the move to the state and snaps every piece to its slot.
 */
export class DiscreteAnimator {
  private readonly pivot = new THREE.Group();
  private queue: Queued[] = [];
  private active: Active | null = null;
  /** Called after each move has been applied to the displayed state. */
  onApplied: (t: Notated) => void = () => {};

  constructor(
    private readonly root: THREE.Group,
    private readonly halves: readonly PieceVisual[],
    private readonly cells: readonly PieceVisual[],
    private state: DiscreteState,
  ) {
    root.add(this.pivot);
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  /** The state as currently displayed (queued moves not applied yet). */
  get visualState(): DiscreteState {
    return this.state;
  }

  reset(state: DiscreteState): void {
    if (this.active) for (const g of this.active.groups) this.root.add(g);
    this.queue = [];
    this.active = null;
    this.state = state;
    this.pivot.quaternion.identity();
    this.syncAll();
  }

  enqueue(turn: Notated, durationMs: number): void {
    this.queue.push({ turn, durationMs });
  }

  syncAll(): void {
    this.halves.forEach((v, id) => {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setHalfPose(v, this.state.halves[id]);
    });
    this.cells.forEach((v) => {
      if (v.group.parent !== this.root) this.root.add(v.group);
      setCellPose(v, this.state.cells.findIndex((c) => c === v.id));
    });
  }

  /** The visuals a move carries. */
  private movers(t: Notated): PieceVisual[] {
    const c = this.state.check(t.move);
    if (!c.ok) throw new Error('blocked move reached the animator');
    return [...c.halves.map((id) => this.halves[id]), ...c.cells.map((o) => this.cells[this.state.cells[o]])];
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const m = next.turn.move;
      const angle = m.kind === 'edge' ? (m.steps * Math.PI) / 4 : (m.quarters * Math.PI) / 2;
      const axis =
        m.kind === 'edge'
          ? new THREE.Vector3(...CUBE_NORMAL[m.face])
          : new THREE.Vector3(m.axis === 0 ? 1 : 0, m.axis === 1 ? 1 : 0, m.axis === 2 ? 1 : 0);
      const groups = this.movers(next.turn).map((v) => v.group);
      const share = 0.4 + 0.6 * Math.min(1, Math.abs(angle) / (Math.PI / 2));
      const durationMs = (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);
      this.active = { ...next, durationMs, start: now, groups, axis, angle };
      this.pivot.quaternion.identity();
      for (const g of groups) this.pivot.attach(g);
    }
    const a = this.active!;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.angle * ease(t));
    if (t >= 1) {
      this.state.apply(a.turn.move);
      this.pivot.quaternion.identity();
      for (const g of a.groups) this.root.add(g);
      this.active = null;
      this.syncAll();
      this.onApplied(a.turn);
    }
  }
}

export { CELL_HOME };
