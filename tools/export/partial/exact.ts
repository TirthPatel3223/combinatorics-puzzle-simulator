/**
 * Exact rotation matrices for the shape-graph exporter (review item R3).
 *
 * On the Curvy Copter every turn is about an edge axis (±1,±1,0)/√2 by an angle whose cosine is rational
 * and whose sine is a rational multiple of √2 (70.53°: cos 1/3; 38.94°: cos 7/9; 180°: cos -1), so every
 * reachable orientation is a rational matrix whose entries are k / 3^j. Entries are kept here as integer
 * numerators over DEN = 3^6 and multiplied exactly. A matrix that does not snap (residual of 1e-9 or more)
 * or a product that needs a larger denominator aborts the export: rounding, say to k/27, would merge
 * distinct poses (the 38.94° stop alone needs k/81 after two turns).
 */
import type { Mat3 } from '../../../src/puzzle/vec';

/** j <= 6 as review item R3 asks; EXACT_POWER raises it (up to 12) for diagnostics that reach deeper poses. */
export const DEN_POWER = Number(process.env.EXACT_POWER ?? 6);
if (!Number.isInteger(DEN_POWER) || DEN_POWER < 1 || DEN_POWER > 12) throw new Error('EXACT_POWER must be 1 .. 12');
export const DEN = 3 ** DEN_POWER;
const SNAP_TOL = 1e-9;

/** Nine numerators over DEN, row-major. */
export type Exact = Int32Array;

/** The exact matrix of a floating-point one; throws if an entry is not k / 3^j with j <= 6. */
export function snap(m: ArrayLike<number>, what: () => string): Exact {
  const out = new Int32Array(9);
  for (let i = 0; i < 9; i++) {
    const k = Math.round(m[i] * DEN);
    const residual = Math.abs(m[i] - k / DEN);
    if (!(residual < SNAP_TOL)) {
      throw new Error(`${what()}: entry ${m[i]} is not k/3^j with j <= ${DEN_POWER} (residual ${residual.toExponential(2)})`);
    }
    out[i] = k;
  }
  checkRotation(out, what);
  return out;
}

/** An integer matrix (a cube rotation) as an exact one. */
export function fromInteger(m: ArrayLike<number>): Exact {
  const out = new Int32Array(9);
  for (let i = 0; i < 9; i++) {
    if (!Number.isInteger(m[i])) throw new Error('not an integer matrix');
    out[i] = m[i] * DEN;
  }
  return out;
}

/** Throws unless the matrix is exactly orthogonal with determinant +1. */
export function checkRotation(a: Exact, what: () => string): void {
  const d2 = DEN * DEN;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const s = a[3 * i] * a[3 * j] + a[3 * i + 1] * a[3 * j + 1] + a[3 * i + 2] * a[3 * j + 2];
      if (s !== (i === j ? d2 : 0)) throw new Error(`${what()}: not an exact rotation (row dot products)`);
    }
  }
  const b = Array.from(a, (x) => BigInt(x));
  const det = b[0] * (b[4] * b[8] - b[5] * b[7]) - b[1] * (b[3] * b[8] - b[5] * b[6]) + b[2] * (b[3] * b[7] - b[4] * b[6]);
  if (det !== BigInt(DEN) ** 3n) throw new Error(`${what()}: determinant is not +1`);
}

/** a · b, exactly; throws if the product needs a denominator above 3^6. */
export function mul(a: Exact, b: Exact, what: () => string): Exact {
  const out = new Int32Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const s = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j];
      if (s % DEN !== 0) throw new Error(`${what()}: the product needs a denominator above 3^${DEN_POWER}`);
      out[3 * i + j] = s / DEN;
    }
  }
  return out;
}

export function transpose(a: Exact): Exact {
  return Int32Array.of(a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]);
}

export function isIdentity(a: Exact): boolean {
  for (let i = 0; i < 9; i++) if (a[i] !== (i % 4 === 0 ? DEN : 0)) return false;
  return true;
}

/** Lexicographic order of the numerators (the canonical representative of a placement is the least). */
export function compare(a: Exact, b: Exact): number {
  for (let i = 0; i < 9; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

export function key(a: Exact): string {
  return `${a[0]},${a[1]},${a[2]},${a[3]},${a[4]},${a[5]},${a[6]},${a[7]},${a[8]}`;
}

export function toFloat(a: Exact): Mat3 {
  return [a[0] / DEN, a[1] / DEN, a[2] / DEN, a[3] / DEN, a[4] / DEN, a[5] / DEN, a[6] / DEN, a[7] / DEN, a[8] / DEN];
}

/** Rows of numerators, for JSON. */
export function rows(a: Exact): number[][] {
  return [
    [a[0], a[1], a[2]],
    [a[3], a[4], a[5]],
    [a[6], a[7], a[8]],
  ];
}
