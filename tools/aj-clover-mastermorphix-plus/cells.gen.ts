/**
 * Enumerates the pieces of the AJ Clover Mastermorphix Plus: connected cells of the 24 cut spheres
 * inside the body (and outside the core), grouped under the 12 tetrahedron rotations.
 *
 * Run: npx vitest run --config tools/aj-clover-mastermorphix-plus/vitest.config.ts cells
 * Writes src/ajmorphix/cells.generated.ts (when WRITE=1) and prints a summary.
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BODY_BALLS, bodyValue } from '../../src/ajmorphix/body';
import { CORE_RADIUS } from '../../src/ajmorphix/config';
import { AXES, CUT_COUNT, CUT_SPHERES, FACE_NORMAL, TETRA_ROTATIONS } from '../../src/ajmorphix/geometry';
import { type Vec3, dot, length, mat3Vec, sub } from '../../src/puzzle/vec';

const N = 200;
const LO = -1.06;
const STEP = (2 * -LO) / (N - 1);
const MIN_VOLUME = Number(process.env.MIN_VOLUME ?? 3e-4);

type Key = string;
const keyOf = (bits: boolean[]): Key => bits.map((b) => (b ? '1' : '0')).join('');

/** Cut permutation induced by a rotation: cut k goes to cut perm[k]. */
function cutPermutation(g: readonly number[]): number[] {
  const perm: number[] = [];
  for (let k = 0; k < CUT_COUNT; k++) {
    const c = mat3Vec(g as never, CUT_SPHERES[k].center);
    const j = CUT_SPHERES.findIndex(
      (s, idx) => Math.abs(s.radius - CUT_SPHERES[k].radius) < 1e-9 && length(sub(s.center, c)) < 1e-6 && idx >= 0,
    );
    if (j < 0) throw new Error('rotation does not preserve the cut arrangement');
    perm.push(j);
  }
  return perm;
}

it('enumerates the cells', () => {
  const idx = (i: number, j: number, k: number) => (i * N + j) * N + k;
  const sign = new Int32Array(N * N * N).fill(-1); // index into key table, -1 outside body
  const keyTable = new Map<Key, number>();
  const keys: Key[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      for (let k = 0; k < N; k++) {
        const p: Vec3 = [LO + i * STEP, LO + j * STEP, LO + k * STEP];
        if (bodyValue(p, BODY_BALLS) > 0) continue;
        if (length(p) < CORE_RADIUS) continue;
        const bits = CUT_SPHERES.map((s) => length(sub(p, s.center)) < s.radius);
        const key = keyOf(bits);
        let id = keyTable.get(key);
        if (id === undefined) {
          id = keys.length;
          keyTable.set(key, id);
          keys.push(key);
        }
        sign[idx(i, j, k)] = id;
      }
    }
  }
  // connected components of equal sign vector
  const comp = new Int32Array(N * N * N).fill(-1);
  interface Cell { key: Key; volume: number; sum: Vec3; faces: boolean[]; seed: Vec3 }
  const cells: Cell[] = [];
  const stack: number[] = [];
  for (let s = 0; s < sign.length; s++) {
    if (sign[s] < 0 || comp[s] >= 0) continue;
    const cell: Cell = { key: keys[sign[s]], volume: 0, sum: [0, 0, 0], faces: [false, false, false, false], seed: [0, 0, 0] };
    const cid = cells.length;
    stack.push(s);
    comp[s] = cid;
    const members: number[] = [];
    while (stack.length) {
      const c = stack.pop()!;
      members.push(c);
      const i = Math.floor(c / (N * N));
      const j = Math.floor(c / N) % N;
      const k = c % N;
      for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const ni = i + di, nj = j + dj, nk = k + dk;
        if (ni < 0 || nj < 0 || nk < 0 || ni >= N || nj >= N || nk >= N) continue;
        const n = idx(ni, nj, nk);
        if (sign[n] === sign[s] && comp[n] < 0) {
          comp[n] = cid;
          stack.push(n);
        }
      }
    }
    cell.volume = members.length * STEP ** 3;
    let best = Infinity;
    const mean: Vec3 = [0, 0, 0];
    for (const c of members) {
      const p: Vec3 = [LO + Math.floor(c / (N * N)) * STEP, LO + (Math.floor(c / N) % N) * STEP, LO + (c % N) * STEP];
      mean[0] += p[0]; mean[1] += p[1]; mean[2] += p[2];
      // touches the surface if a neighbour is outside the body
      const i = Math.floor(c / (N * N)), j = Math.floor(c / N) % N, k = c % N;
      let outside = false;
      for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const ni = i + di, nj = j + dj, nk = k + dk;
        if (ni < 0 || nj < 0 || nk < 0 || ni >= N || nj >= N || nk >= N || sign[idx(ni, nj, nk)] < 0) outside = true;
      }
      if (outside) {
        // which dome is this voxel near? the one whose value is closest to 0
        let f = 0, fv = -Infinity;
        BODY_BALLS.forEach((b, bi) => {
          const v = length(sub(p, b.center)) - b.radius;
          if (v > fv) { fv = v; f = bi; }
        });
        if (fv > -3 * STEP) cell.faces[f] = true;
      }
    }
    const m = members.length;
    cell.sum = [mean[0] / m, mean[1] / m, mean[2] / m];
    // seed: member nearest the centroid
    for (const c of members) {
      const p: Vec3 = [LO + Math.floor(c / (N * N)) * STEP, LO + (Math.floor(c / N) % N) * STEP, LO + (c % N) * STEP];
      const d = length(sub(p, cell.sum));
      if (d < best) { best = d; cell.seed = p; }
    }
    cells.push(cell);
  }

  // The cell outside every sphere never moves: it is the fixed core, not a piece.
  const kept = cells.filter((c) => c.volume >= MIN_VOLUME && c.key.includes('1'));
  console.log(`components: ${cells.length}, kept (>= ${MIN_VOLUME}): ${kept.length}, dropped volume ${(cells.filter((c) => c.volume < MIN_VOLUME).reduce((a, c) => a + c.volume, 0)).toFixed(4)}`);

  // group under the tetra rotations: orbit by applying each rotation to the seed and matching a cell
  const perms = TETRA_ROTATIONS.map((g) => cutPermutation(g as unknown as number[]));
  const assigned = new Array(kept.length).fill(-1);
  const orbits: number[][] = [];
  const cellAt = (p: Vec3): number => {
    let best = -1, bd = 0.08;
    kept.forEach((c, i) => {
      const d = length(sub(c.seed, p));
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  kept.forEach((c, i) => {
    if (assigned[i] >= 0) return;
    const orbit: number[] = [];
    for (let r = 0; r < TETRA_ROTATIONS.length; r++) {
      const q = mat3Vec(TETRA_ROTATIONS[r], c.seed);
      const j = cellAt(q);
      if (j >= 0 && assigned[j] < 0 && !orbit.includes(j)) orbit.push(j);
    }
    orbit.forEach((j) => (assigned[j] = orbits.length));
    orbits.push(orbit);
  });
  orbits.sort((a, b) => kept[b[0]].volume - kept[a[0]].volume);
  console.log('orbits:', orbits.length);
  orbits.forEach((o, n) => {
    const c = kept[o[0]];
    const inside: number[] = [], outside: number[] = [];
    [...c.key].forEach((ch, k) => (ch === '1' ? inside : outside).push(k));
    const faceCount = c.faces.filter(Boolean).length;
    console.log(`#${n} size ${o.length} vol ${c.volume.toFixed(4)} faces ${faceCount} seed ${c.seed.map((x) => x.toFixed(2)).join(',')} inside ${inside.length} `);
  });
  void AXES; void dot; void FACE_NORMAL;
  if (process.env.WRITE === '1') {
    const out = orbits.map((o, n) => {
      const c = kept[o[0]];
      const inside: number[] = [], outside: number[] = [];
      [...c.key].forEach((ch, k) => (ch === '1' ? inside : outside).push(k));
      return { name: `cell${n}`, inside, outside, faces: c.faces.map((f, i) => (f ? i : -1)).filter((i) => i >= 0), seed: c.seed.map((x) => Math.round(x * 1e4) / 1e4) };
    });
    writeFileSync(
      'src/ajmorphix/cells.generated.ts',
      `// Generated by tools/aj-clover-mastermorphix-plus/cells.gen.ts. Do not edit.\nexport const GENERATED_CELLS = ${JSON.stringify(out, null, 1)} as const;\n`,
    );
  }
}, 120000);
