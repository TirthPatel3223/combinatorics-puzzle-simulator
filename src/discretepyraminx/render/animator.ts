import * as THREE from 'three';
import type { Notated } from '../notation';
import { CUBE_NORMAL, CELL_HOME, WINGS, halfShape, wingMatrix } from '../geometry';
import { WING_DEPTH } from '../config';
import { mat3Vec } from '../../puzzle/vec';
import { DiscreteState, type Move } from '../state';
import { type PieceVisual, setCellPose, setHalfPose, setWingPose } from './meshes';

interface Queued {
  readonly turn: Notated;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly groups: readonly THREE.Group[];
  readonly axis: THREE.Vector3;
  readonly angle: number;
  /** Wings that flex out of the way during a core turn, and the direction they lift (their outward normal). */
  readonly lifts: readonly { readonly group: THREE.Group; readonly dir: THREE.Vector3 }[];
  /** Wings that slide round their bar centre at the end of a core turn (see settleWings): axis, angle, start pose. */
  readonly slides: readonly { readonly group: THREE.Group; readonly axis: THREE.Vector3; readonly angle: number; readonly base: THREE.Quaternion }[];
}

/** Share of a core turn's time spent turning when wings slide afterwards (the slide overlaps its end). */
const TURN_SHARE = 0.68;
const SLIDE_FROM = 0.58;

/** How far a flexing wing lifts at the middle of a core turn (model units): a little more than its thickness. */
const LIFT = 1.25 * WING_DEPTH;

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
    private readonly wings: readonly PieceVisual[],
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
    this.wings.forEach((v, id) => {
      if (v.group.parent !== this.root) this.root.add(v.group);
      v.group.position.set(0, 0, 0);
      setWingPose(v, this.state.wings[id]);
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
    return [...c.halves.map((id) => this.halves[id]), ...c.wings.map((w) => this.wings[w]), ...c.cells.map((o) => this.cells[this.state.cells[o]])];
  }

  /**
   * The wings that slide round their bar centre after a core turn, from where the turn alone leaves them to their
   * settled places. Each slide is about the wing's bar axis as it is before the turn (the group sits in the pivot).
   */
  private slidesOf(m: Move & { kind: 'core' }): Active['slides'] {
    const st = this.state;
    const c = st.check(m);
    if (!c.ok) return [];
    const moving = new Set(c.wings);
    const end = st.clone();
    end.apply(m);
    const q = ((m.quarters % 4) + 4) % 4;
    const out: { group: THREE.Group; axis: THREE.Vector3; angle: number; base: THREE.Quaternion }[] = [];
    st.wings.forEach((s, w) => {
      const turned = moving.has(w) ? st.turnedSlotOf(s, m.axis, q) : s;
      const steps = ((((end.wings[w].dir - turned.dir) % 8) + 11) % 8) - 3;
      if (!steps || end.wings[w].face !== turned.face) return;
      const n = CUBE_NORMAL[s.face];
      const group = this.wings[w].group;
      out.push({ group, axis: new THREE.Vector3(n[0], n[1], n[2]), angle: (steps * Math.PI) / 4, base: group.quaternion.clone() });
    });
    return out;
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
      // Wings standing across the plane ride over the passing blades: lift each along its own outward normal.
      const lifts =
        m.kind === 'core'
          ? this.state.flexingWings(m.axis).map((w) => {
              const wd = WINGS[w];
              const n = mat3Vec(wingMatrix(w, this.state.wings[w]), halfShape(wd.half).wings[wd.index].normal);
              return { group: this.wings[w].group, dir: new THREE.Vector3(n[0], n[1], n[2]) };
            })
          : [];
      const slides = m.kind === 'core' ? this.slidesOf(m) : [];
      const share = (slides.length ? 1.3 : 1) * 0.4 + 0.6 * Math.min(1, Math.abs(angle) / (Math.PI / 2));
      const durationMs = (next.durationMs * share) / (1 + Math.min(this.queue.length, 6) * 0.35);
      this.active = { ...next, durationMs, start: now, groups, axis, angle, lifts, slides };
      this.pivot.quaternion.identity();
      for (const g of groups) this.pivot.attach(g);
    }
    const a = this.active!;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    const turnT = a.slides.length ? Math.min(1, t / TURN_SHARE) : t;
    this.pivot.quaternion.setFromAxisAngle(a.axis, a.angle * ease(turnT));
    const slideT = ease(Math.max(0, Math.min(1, (t - SLIDE_FROM) / (1 - SLIDE_FROM))));
    for (const sl of a.slides) sl.group.quaternion.setFromAxisAngle(sl.axis, sl.angle * slideT).multiply(sl.base);
    const lift = LIFT * Math.sin(Math.PI * Math.min(1, turnT * 1.15));
    for (const l of a.lifts) l.group.position.copy(l.dir).multiplyScalar(t >= 1 ? 0 : lift);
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
