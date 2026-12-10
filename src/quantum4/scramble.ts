import { mulberry32 } from '../puzzle/moves';
import { type AxisId, type EdgeId, EDGE_ORDER, type FaceId, FACE_ORDER } from './config';
import { type EdgeStop } from './orient';
import { type QuantumMove, QuantumState, normalizeFaceSteps } from './state';

interface FamilySpec {
  readonly edges: readonly EdgeId[];
  readonly borders: readonly FaceId[];
  readonly pivotPair: readonly [FaceId, FaceId];
}

const FAMILY_SPECS: readonly FamilySpec[] = [
  { edges: ['UR', 'UL', 'DR', 'DL'], borders: ['U', 'D', 'R', 'L'], pivotPair: ['F', 'B'] },
  { edges: ['UF', 'UB', 'DF', 'DB'], borders: ['U', 'D', 'F', 'B'], pivotPair: ['R', 'L'] },
  { edges: ['FR', 'FL', 'BR', 'BL'], borders: ['F', 'B', 'R', 'L'], pivotPair: ['U', 'D'] },
];

function shuffled<T>(rng: () => number, items: readonly T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

/** Masks 0..15 grouped by increasing popcount and shuffled within each weight so setups stay minimal. */
function orderedBorderMasks(rng: () => number): number[] {
  const byWeight: number[][] = [[], [], [], [], []];
  for (let m = 0; m < 16; m++) {
    let w = 0;
    for (let b = 0; b < 4; b++) if ((m >> b) & 1) w++;
    byWeight[w].push(m);
  }
  return byWeight.flatMap((group) => shuffled(rng, group));
}

/**
 * Multi-phase algorithmic scramble for mf8 Quantum Cube V4.
 *
 * On mf8 Quantum Cube V4, the 6 faces are assembled with a chiral (X, Y, Z) 3-cycle of Band vs X
 * orientations, and the 116 surface pieces move as 38 rigid mobile super-groups (8 corners, 12
 * Trap triplets, 12 Edge quartets, 6 Center-X quartets). Naive random turns quickly lock most axes
 * and leave neighboring super-groups clumped in large monochrome blocks.
 *
 * This generator runs four verified structural phases:
 *   1. Initial 90°/180° face mixing while all 6 faces are free.
 *   2. Two full shuffled passes over all 3 orthogonal edge families (`UR/UL/DR/DL`, `UF/UB/DF/DB`,
 *      `FR/FL/BR/BL`), each finding a minimal-move chiral alignment (`0..4` quarter turns + `±45°`
 *      pivot pair) and running Q-edge (`±90°`) conjugates alongside multi-edge `180°` swaps + both
 *      pivot faces rotating independently (`fa` & `fb`) so neighboring super-groups are decoupled.
 *   3. Clean restoration of all 6/6 faces between every family unlock followed by orthogonal 90°
 *      face twists so every Corner, Trap, Edge Quartet, and Center-X orbits across all 6 faces.
 *   4. Final legal Quantum non-cubic shape-shifting walk using ±70.53° (`1+/1-`), ±90° (`q+/q-`),
 *      ±109.47° (`2+/2-`), and ±45°/±90° turns without redundant consecutive axes.
 */
export function generateQuantumScramble(
  seed = (Math.random() * 0xffffffff) >>> 0,
): QuantumMove[] {
  const rng = mulberry32(seed);
  const st = new QuantumState();
  const moves: QuantumMove[] = [];

  const pushMove = (m: QuantumMove): boolean => {
    const chk = st.applyMut(m);
    if (!chk.ok) return false;
    const prev = moves[moves.length - 1];
    if (prev && prev.kind === 'face' && m.kind === 'face' && prev.axis === m.axis) {
      moves.pop();
      const combined = normalizeFaceSteps(prev.steps + m.steps);
      if (combined !== 0) moves.push({ kind: 'face', axis: m.axis, steps: combined });
      return true;
    }
    moves.push(m);
    return true;
  };

  const lastAxis = (): AxisId | null => (moves.length > 0 ? moves[moves.length - 1].axis : null);

  // Phase 1: Quarter/half face mixing while all 6 faces are free
  for (let i = 0; i < 4; i++) {
    const uf = st.unlockedFaces().filter((f) => f !== lastAxis());
    if (uf.length === 0) break;
    pushMove({ kind: 'face', axis: pick(rng, uf), steps: pick(rng, [2, -2, 4]) });
  }

  // Phase 2 & 3: 2 full passes across all 3 orthogonal edge families with inter-family 90° twists
  let prevFamilyPivot0: FaceId | null = null;
  for (let pass = 0; pass < 2; pass++) {
    const families = shuffled(rng, FAMILY_SPECS);
    if (prevFamilyPivot0 && families[0].pivotPair[0] === prevFamilyPivot0 && families.length > 1) {
      const tmp = families[0];
      families[0] = families[1];
      families[1] = tmp;
    }

    for (let fIdx = 0; fIdx < families.length; fIdx++) {
      const { edges, borders, pivotPair: [fa, fb] } = families[fIdx];
      prevFamilyPivot0 = fa;

      let bestSetup: {
        readonly steps: readonly QuantumMove[];
        readonly da: number;
        readonly db: number;
        readonly unlocked: readonly EdgeId[];
      } | null = null;

      for (const bmask of orderedBorderMasks(rng)) {
        const cur = st.clone();
        const borderSteps: QuantumMove[] = [];
        let valid = true;
        for (let bit = 0; bit < 4; bit++) {
          if ((bmask >> bit) & 1) {
            const mv: QuantumMove = {
              kind: 'face',
              axis: borders[bit],
              steps: pick(rng, [2, -2]),
            };
            if (!cur.applyMut(mv).ok) {
              valid = false;
              break;
            }
            borderSteps.push(mv);
          }
        }
        if (!valid) continue;

        const da = pick(rng, [1, -1]);
        const dbFirst = pick(rng, [1, -1]);
        for (const db of [dbFirst, -dbFirst]) {
          const hyp = cur.clone();
          const ma: QuantumMove = { kind: 'face', axis: fa, steps: da };
          const mb: QuantumMove = { kind: 'face', axis: fb, steps: db };
          if (!hyp.applyMut(ma).ok || !hyp.applyMut(mb).ok) continue;
          const unlocked = edges.filter((e) => hyp.canTurn(e));
          if (!bestSetup || unlocked.length > bestSetup.unlocked.length) {
            bestSetup = { steps: [...borderSteps, ma, mb], da, db, unlocked };
          }
          if (unlocked.length === 4) break;
        }
        if (bestSetup && bestSetup.unlocked.length === 4) break;
      }

      if (bestSetup && bestSetup.unlocked.length >= 2) {
        for (const m of bestSetup.steps) pushMove(m);

        // Systematically turn ALL unlocked edges in this family in shuffled order, alternating
        // both orthogonal pivot faces (fa & fb) between every edge swap so all 4 belt faces
        // and all adjacent Traps/Edges/Center-X groups mix evenly across both passes.
        const cycleEdges = shuffled(rng, bestSetup.unlocked);
        for (let c = 0; c < cycleEdges.length; c++) {
          const e = cycleEdges[c];
          if (e !== lastAxis() && st.canTurn(e)) {
            pushMove({ kind: 'edge', axis: e, stop: '2' });
          } else {
            const alt = cycleEdges.find((x) => x !== lastAxis() && st.canTurn(x));
            if (alt) pushMove({ kind: 'edge', axis: alt, stop: '2' });
          }

          const pivot = c % 2 === 0 ? fa : fb;
          pushMove({ kind: 'face', axis: pivot, steps: pick(rng, [2, -2, 4]) });
        }

        // Add one final cross-edge swap on a non-repeating edge before restoring pivots
        const extraPool = cycleEdges.filter((e) => e !== lastAxis() && st.canTurn(e));
        if (extraPool.length > 0) {
          pushMove({ kind: 'edge', axis: pick(rng, extraPool), stop: '2' });
        }

        const isVeryLastFamily = pass === 1 && fIdx === families.length - 1;
        // Restore the ±45° pivot offset so all 6 faces unlock, then rotate border faces 90° so
        // adjacent super-groups decouple and no face stays shielded across passes.
        if (!isVeryLastFamily) {
          pushMove({ kind: 'face', axis: fa, steps: -bestSetup.da });
          pushMove({ kind: 'face', axis: fb, steps: -bestSetup.db });

          for (const bf of shuffled(rng, borders).slice(0, 3)) {
            if (bf !== lastAxis() && st.canTurn(bf)) {
              pushMove({ kind: 'face', axis: bf, steps: pick(rng, [2, -2]) });
            }
          }
        }
      }
    }
  }

  // Phase 4: True non-cubic Quantum shape-shifting finale (±70.53°, ±90°, ±109.47° edge jumbles + ±45°/±90° face turns)
  const jumbleStops: readonly EdgeStop[] = ['1+', '1-', 'q+', 'q-', '2+', '2-'];
  for (let i = 0; i < 8; i++) {
    const ueOther = st.unlockedEdges().filter((e) => e !== lastAxis());
    const ufOther = st.unlockedFaces().filter((f) => f !== lastAxis());

    // Keep unlocked edges active for the first half of Phase 4 by avoiding premature ±45° relocking
    if (ueOther.length > 0 && (ufOther.length === 0 || i < 3 || rng() < 0.78)) {
      const e = pick(rng, ueOther);
      const goodStops: EdgeStop[] = [];
      for (const stop of jumbleStops) {
        const next = st.apply({ kind: 'edge', axis: e, stop });
        if (next.unlockedEdges().length + next.unlockedFaces().length >= 3 || i >= 6) {
          goodStops.push(stop);
        }
      }
      pushMove({ kind: 'edge', axis: e, stop: pick(rng, goodStops.length > 0 ? goodStops : jumbleStops) });
    } else if (ufOther.length > 0) {
      const faceSteps = i < 5 ? ([2, -2] as const) : ([1, -1, 2, -2] as const);
      pushMove({
        kind: 'face',
        axis: pick(rng, ufOther),
        steps: pick(rng, faceSteps),
      });
    } else {
      break;
    }
  }

  return moves;
}

export { EDGE_ORDER, FACE_ORDER };
