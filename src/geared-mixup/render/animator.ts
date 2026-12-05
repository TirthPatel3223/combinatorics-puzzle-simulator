import * as THREE from 'three';
import { FACE_NORMAL } from '../geometry';
import { GEAR_SPIN_PER_QUARTER, QUARTER, RING_RATIO } from '../moves';
import type { Move } from '../notation';
import type { GearedMixupState } from '../state';
import { type MixupVisual, setPieceTransform } from './meshes';

interface Queued {
  readonly move: Move;
  readonly durationMs: number;
}

interface Active extends Queued {
  readonly start: number;
  readonly axis: THREE.Vector3;
  readonly layer: readonly number[];
  readonly ring: readonly number[];
  readonly from: ReadonlyMap<number, THREE.Quaternion>;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const Z = new THREE.Vector3(0, 0, 1);
const qTurn = new THREE.Quaternion();
const qSpin = new THREE.Quaternion();

export class GearedMixupAnimator {
  private queue: Queued[] = [];
  private active: Active | null = null;
  onApplied: (m: Move) => void = () => {};

  constructor(
    private readonly visuals: readonly MixupVisual[],
    private state: GearedMixupState,
  ) {
    this.syncAll();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }

  get visualState(): GearedMixupState {
    return this.state;
  }

  reset(state: GearedMixupState): void {
    this.queue = [];
    this.active = null;
    this.state = state;
    this.syncAll();
  }

  enqueue(move: Move, durationMs: number): void {
    this.queue.push({ move, durationMs });
  }

  syncAll(): void {
    for (const v of this.visuals) setPieceTransform(v, this.state.matrix(v.pieceId));
  }

  previewAt(move: Move | null, t = 0.5): void {
    this.syncAll();
    if (!move) return;
    const { layer, ring } = this.state.movingParts(move.face);
    const axis = new THREE.Vector3(...FACE_NORMAL[move.face]);
    const face = QUARTER * move.amount * t;
    qTurn.setFromAxisAngle(axis, face);
    for (const id of layer) this.visuals[id].group.quaternion.premultiply(qTurn);
    qTurn.setFromAxisAngle(axis, face * RING_RATIO);
    const spin = move.amount * (Math.PI / 2) * GEAR_SPIN_PER_QUARTER * t;
    qSpin.setFromAxisAngle(Z, spin);
    for (const id of ring) {
      this.visuals[id].group.quaternion.multiply(qSpin).premultiply(qTurn);
    }
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const { layer, ring } = this.state.movingParts(next.move.face);
      const from = new Map<number, THREE.Quaternion>();
      for (const id of [...layer, ...ring]) from.set(id, this.visuals[id].group.quaternion.clone());
      const n = Math.abs(next.move.amount);
      const durationMs = (next.durationMs * (0.7 + 0.3 * n)) / (1 + Math.min(this.queue.length, 6) * 0.35);
      const axis = new THREE.Vector3(...FACE_NORMAL[next.move.face]);
      this.active = { ...next, durationMs, start: now, axis, layer, ring, from };
    }
    const a = this.active;
    const t = a.durationMs <= 0 ? 1 : Math.min(1, (now - a.start) / a.durationMs);
    const e = ease(t);
    const face = QUARTER * a.move.amount * e;
    const ringAngle = face * RING_RATIO;
    const spin = a.move.amount * (Math.PI / 2) * GEAR_SPIN_PER_QUARTER * e;

    qTurn.setFromAxisAngle(a.axis, face);
    for (const id of a.layer) this.visuals[id].group.quaternion.copy(qTurn).multiply(a.from.get(id)!);
    qTurn.setFromAxisAngle(a.axis, ringAngle);
    qSpin.setFromAxisAngle(Z, spin);
    for (const id of a.ring) {
      this.visuals[id].group.quaternion.copy(a.from.get(id)!).multiply(qSpin).premultiply(qTurn);
    }

    if (t >= 1) {
      this.state.apply(a.move);
      this.active = null;
      this.syncAll();
      this.onApplied(a.move);
    }
  }
}
