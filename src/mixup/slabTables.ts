import { type SliceId, type SliceSpec, sliceTurnMat3 } from './geometry';
import { type MixupMove } from './notation';
import { rotateVec3 } from './orient';
import { type MixupState } from './state';

/** Positions of every piece, as orientation numbers of the tables below. */
export type Pose = Int16Array;

/**
 * A Mixup for searching: the same turns and the same locks as MixupState, from tables. A piece in
 * an orientation touches some of the four layers of each axis; a slice can turn when no piece is partly in it.
 */
export class SlabTables {
  readonly n: number;
  readonly slices: readonly SliceSpec[];
  /** The slices bounded by the plane through the centre of the cube, by axis; empty on a 3-layer puzzle. */
  readonly middleSlices: readonly (readonly number[])[];
  private readonly state: MixupState;
  /** By piece and then orientation: one bit per layer touched, four bits per axis. */
  private readonly touch: Int16Array[] = [];
  private readonly sliceBits: number[];
  /** By slice, steps and orientation. */
  private readonly turned: Int16Array[][];

  constructor(state: MixupState) {
    this.state = state.clone();
    this.n = state.pieces.length;
    this.slices = state.slices;
    const t = state.spec.tCut;
    const layer = [[-1, -t], [-t, 0], [0, t], [t, 1]];
    this.sliceBits = this.slices.map((s) => {
      let bits = 0;
      layer.forEach(([lo, hi], k) => {
        const mid = (lo + hi) / 2;
        if (mid > s.lo && mid < s.hi) bits |= 1 << k;
      });
      return bits << (4 * s.axis);
    });
    this.turned = this.slices.map((s) => Array.from({ length: s.stepOrder }, () => new Int16Array(4096).fill(-1)));
    for (let i = 0; i < this.n; i++) this.touch.push(new Int16Array(4096).fill(-1));
    this.middleSlices = [0, 1, 2].map((a) => this.slices.flatMap((s, i) => (s.axis === a && s.cutCoords.includes(0) ? [i] : [])));
  }

  home(state: MixupState): Pose {
    return Int16Array.from({ length: this.n }, (_, i) => state.getOrientationIndex(i));
  }

  private touched(piece: number, orient: number): number {
    const known = this.touch[piece][orient];
    if (known >= 0) return known;
    const m = this.state.orients.get(orient);
    const t = this.state.spec.tCut;
    const eps = 1e-5;
    const verts = this.state.pieces[piece].poly.vertices.map((v) => rotateVec3(m, v));
    let bits = 0;
    for (let a = 0; a < 3; a++) {
      const lo = Math.min(...verts.map((v) => v[a]));
      const hi = Math.max(...verts.map((v) => v[a]));
      [[-9, -t], [-t, 0], [0, t], [t, 9]].forEach(([l, h], k) => {
        if (lo < h - eps && hi > l + eps) bits |= 1 << (4 * a + k);
      });
    }
    return (this.touch[piece][orient] = bits);
  }

  /** Pieces across the middle plane of each axis: the plane is clear when there are none. */
  blockers(pose: Pose): readonly [number, number, number] {
    const n: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      const all = this.touched(i, pose[i]);
      for (let a = 0; a < 3; a++) if (((all >> (4 * a)) & 0b0110) === 0b0110) n[a]++;
    }
    return n;
  }

  /** By axis, the pairs that still sit together with the middle plane of that axis between them. */
  lying(pose: Pose, pairs: readonly { readonly a: number; readonly b: number }[]): readonly [number, number, number] {
    const n: [number, number, number] = [0, 0, 0];
    for (const { a, b } of pairs) {
      if (pose[a] !== pose[b]) continue;
      const p = this.touched(a, pose[a]);
      const q = this.touched(b, pose[b]);
      for (let k = 0; k < 3; k++) {
        const x = (p >> (4 * k)) & 0xf;
        const y = (q >> (4 * k)) & 0xf;
        if ((x === 0b0010 && y === 0b0100) || (x === 0b0100 && y === 0b0010)) n[k]++;
      }
    }
    return n;
  }

  free(pose: Pose, slice: number): boolean {
    const bits = this.sliceBits[slice];
    const axis = 0xf << (4 * this.slices[slice].axis);
    for (let i = 0; i < this.n; i++) {
      const all = this.touched(i, pose[i]) & axis;
      if ((all & bits) !== 0 && (all & ~bits) !== 0) return false;
    }
    return true;
  }

  /** The pose after a turn that is known to be free. */
  turn(pose: Pose, slice: number, steps: number): Pose {
    const s = this.slices[slice];
    const k = ((steps % s.stepOrder) + s.stepOrder) % s.stepOrder;
    const table = this.turned[slice][k];
    const bits = this.sliceBits[slice];
    const out = pose.slice();
    for (let i = 0; i < this.n; i++) {
      const o = pose[i];
      if (!(this.touched(i, o) & bits)) continue;
      let next = table[o];
      if (next < 0) next = table[o] = this.state.orients.compose(sliceTurnMat3(s, k), o);
      out[i] = next;
    }
    return out;
  }

  move(slice: number, steps: number): MixupMove {
    const s = this.slices[slice];
    const k = ((steps % s.stepOrder) + s.stepOrder) % s.stepOrder;
    return { slice: s.id as SliceId, steps: k > s.stepOrder / 2 ? k - s.stepOrder : k };
  }
}
