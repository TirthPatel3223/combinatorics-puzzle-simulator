import * as THREE from 'three';
import { type Mat3, axisAngleMat3, mat3Mul } from '../../puzzle/vec';
import { SPIN_TEETH } from '../config';
import { CORNER_AXIS, STEP } from '../geometry';
import type { Move } from '../notation';
import { PIECES } from '../pieces';
import { GearOctaState } from '../state';
import { type GearOctaVisuals, place } from './meshes';

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Where a piece stands when `quarters` clockwise quarter turns (any real number) of `m.corner` have been made from
 * `from`: the whole layer turns, its edge gears roll on the teeth below and its corner gear runs ahead.
 */
export function midTurn(from: GearOctaState, m: Pick<Move, 'corner'>, quarters: number, id: number): Mat3 {
  const layer = axisAngleMat3(CORNER_AXIS[m.corner], (-quarters * Math.PI) / 2);
  const p = PIECES[id];
  const rest = from.matrix(id);
  if (p.kind === 'face') return mat3Mul(layer, rest);
  const spin = axisAngleMat3([0, 0, 1], (p.kind === 'edge' ? 1 : -1) * SPIN_TEETH * STEP * quarters);
  return mat3Mul(mat3Mul(layer, rest), spin);
}

/** Plays queued turns one after the other and holds the state that is on screen. */
export class GearOctaAnimator {
  private queue: { move: Move; ms: number }[] = [];
  private active: { move: Move; ms: number; start: number; moving: number[] } | null = null;
  private shown = GearOctaState.solved();
  onApplied: () => void = () => {};

  constructor(root: THREE.Group, private readonly visuals: GearOctaVisuals) {
    for (const v of visuals.pieces) root.add(v.group);
    for (const c of visuals.carriers) root.add(c.visual.group);
    root.add(visuals.core);
    this.rest();
  }

  get busy(): boolean {
    return this.active !== null || this.queue.length > 0;
  }
  get pending(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }
  get state(): GearOctaState {
    return this.shown;
  }
  enqueue(move: Move, ms: number): void {
    this.queue.push({ move, ms });
  }
  reset(): void {
    this.queue = [];
    this.active = null;
    this.shown = GearOctaState.solved();
    this.rest();
  }

  private rest(): void {
    this.visuals.pieces.forEach((v, id) => place(v.group, this.shown.matrix(id)));
    for (const c of this.visuals.carriers) place(c.visual.group, c.frame);
  }

  /** Poses the puzzle part way through a turn: `quarters` clockwise quarter turns of the move's corner. */
  pose(move: Pick<Move, 'corner'>, quarters: number, moving = this.shown.moving(move.corner)): void {
    for (const id of moving) place(this.visuals.pieces[id].group, midTurn(this.shown, move, quarters, id));
    const layer = axisAngleMat3(CORNER_AXIS[move.corner], (-quarters * Math.PI) / 2);
    for (const c of this.visuals.carriers) if (c.on(move.corner)) place(c.visual.group, mat3Mul(layer, c.frame));
  }

  update(now: number): void {
    if (!this.active) {
      const next = this.queue.shift();
      if (!next) return;
      const n = Math.abs(next.move.amount);
      this.active = { move: next.move, ms: (next.ms * (0.45 + 0.55 * n)) / (1 + Math.min(this.queue.length, 4) * 0.12), start: now, moving: this.shown.moving(next.move.corner) };
    }
    const a = this.active;
    const t = Math.max(0, Math.min(1, (now - a.start) / Math.max(1, a.ms)));
    if (t < 1) {
      this.pose(a.move, a.move.amount * ease(t), a.moving);
      return;
    }
    this.shown.apply(a.move);
    this.active = null;
    this.rest();
    this.onApplied();
  }
}
