import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec } from '../puzzle/vec';
import { SCRAMBLE_DEFAULT_SEED } from './config';
import {
  AXES,
  AXIS_ORDER,
  type AxisId,
  HALF_ORDER,
  SLICE_ORDER,
  isSliceId,
} from './geometry';
import { resolveAlgorithm } from './notation';
import { HEX_PIECES } from './pieces';
import { HexState, type HexMove } from './state';

/**
 * Algorithmic 3-phase scrambler for the Galaxy Hexastar Prism.
 *
 * Random dynamic-stop moves alone cannot properly scramble this puzzle:
 *  - Non-primary stops (46.57° / 151.05°) immediately bandage the puzzle down to 4/12 free halves
 *    (2 parallel pairs), trapping the walk into ping-ponging between 2 axes while giant 35–60 piece
 *    blocks stay rigidly glued together.
 *  - Side faces contain 30 stored-cut clumps (24 size-3 `[trapezoid, diamond, trapezoid]` clumps and
 *    6 size-5 `[tri, stored-trapezoid, center, stored-trapezoid, tri]` clumps) whose seams do not
 *    align with primary B1..B12 planes in the solved state.
 *
 * Instead, scrambling runs in three verified stages (every move is legal and 100% undoable):
 *
 *  1. **Prism-preserving algorithms** (`freeH = 12`, `isPrismShape() === true`):
 *     Exact commutators and conjugated-half/slice commutators conjugated over all 24 D6h symmetries.
 *     These scramble diamonds, ES edges, SS edges, Type-A and Type-B trapezoids across end and side
 *     faces, break size-3 stored clumps, and pull stored trapezoids (`F9`) straight out of the size-5
 *     side-face clumps — all while keeping exact prism shape and 12/12 free halves.
 *
 *  2. **Cross-family orbit-swapping algorithms** (`freeH = 12`):
 *     Shape-swapping commutators that keep all 12 halves and 6 slices unlocked while exchanging
 *     diamonds with SS edges, extracting all remaining stored trapezoids (`F9`), and breaking any
 *     remaining size-3 stored clumps across all 9 inner piece families (150/194 pieces).
 *
 *  3. **Core-frame shattering & crystal jumbling**:
 *     The 44 core-frame pieces (12 solid corners, 8 face centers, 24 tiny end/side triangles) do not
 *     lie in any middle slice and cannot separate relative to each other while all 12 halves stay
 *     aligned. Phase 3 plays a verified multi-step B-half frame-shattering maneuver in a legal D6h
 *     orientation (separating corners, centers, and tiny triangles including side triangles from
 *     their side centers), followed by controlled free jumbling turns that keep at least 4 halves
 *     free and leave the puzzle in its scrambled crystal shape.
 */

export interface NamedHexAlg {
  readonly name: string;
  readonly moves: string;
}

/**
 * Verified prism-preserving algorithms (`isPrismShape() === true` and `12/12` free halves from solved).
 */
export const PRISM_ALGORITHMS: readonly NamedHexAlg[] = [
  { name: 'diamond 3-cycle', moves: "M1 M2' M1' M2" },
  { name: 'ES-edge 3-cycle', moves: "M1 M3' M1' M3" },
  { name: 'SS-edge prism cycle', moves: "M1 M6 M1' M6' M1 M6' M1' M6" },
  { name: 'stored-trapezoid extractor', moves: "B1 B4' B1' M4' B1 B4 B1' M4" },
  { name: 'trapezoid triplet 3-cycle', moves: "B1 M4' B1' B4' B1 M4 B1' B4" },
  { name: '151° stored-cut trapezoid splitter', moves: "B1 M6+151 B1' B9 B1 M6-151 B1' B9'" },
  { name: '21-piece grand inner cycle', moves: "M1 B6' M1' B9 M1 B6 M1' B9'" },
];

/**
 * Verified full-mobility (`12/12` free halves) cross-family algorithms that swap diamonds with
 * SS edges, extract stored trapezoids out of size-5 clumps, and mix all 9 inner piece families.
 */
export const ORBIT_ALGORITHMS: readonly NamedHexAlg[] = [
  { name: 'diamond/SS-edge swapper', moves: "M1 M2 M1' M2'" },
  { name: '18-piece diamond/edge cross-swap', moves: "M1 M2 M3' M1' M2' M3" },
  { name: 'stored-trapezoid + SS-edge extractor', moves: "B1 B6' B1' M4 B1 B6 B1' M4'" },
  { name: '30-piece inner mega-mixer', moves: "B1 M4' B1' M2 B1 M4 B1' M2'" },
];

/**
 * Verified B-half maneuvers that shatter the 44 core-frame pieces (corners, centers, and tiny
 * triangles, including parting side triangles from side centers) while keeping >= 4 halves free.
 */
export const FRAME_MANEUVERS: readonly NamedHexAlg[] = [
  { name: '9-move 3-split crystal shatter', moves: "B2 B1' B11' B10 B1 B2' B10+151 B1' B4" },
  { name: '10-move 10-corner shatter', moves: "B3' B10 B2' B8 B5' B9-151 B11' B10 B11 B10+151" },
  { name: '4-move 2-split corner/center shatter', moves: "B1 B3' B6 B4+151" },
  { name: '4-move 10-corner shatter', moves: "B11 B6' B5' B12" },
  { name: '8-move 8-center high-mobility shatter', moves: "B12 B10+151 B1' B10 B1 B6 B7 B1" },
  { name: '3-move stored-triangle split', moves: "B1 B3' B6" },
  { name: '3-move dipyramid split', moves: "B1 B12' B2" },
];

export interface D6hSymmetry {
  readonly mat: Mat3;
  readonly det: 1 | -1;
}

/** The 24 symmetries of the regular hexagonal prism / dipyramid (12 proper rotations + 12 reflections). */
export const D6H_SYMMETRIES: readonly D6hSymmetry[] = (() => {
  const out: D6hSymmetry[] = [];
  const fx: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];
  const hz: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, -1];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rz: Mat3 = [c, -s, 0, s, c, 0, 0, 0, 1];
    out.push({ mat: rz, det: 1 });
    out.push({ mat: mat3Mul(rz, fx), det: 1 });
    out.push({ mat: mat3Mul(rz, hz), det: -1 });
    out.push({ mat: mat3Mul(rz, mat3Mul(fx, hz)), det: -1 });
  }
  return out;
})();

/** Map a move through a D6h symmetry (handling sign reversal for reflections and antipodal slices). */
export function conjugateMove(move: HexMove, sym: D6hSymmetry): HexMove {
  const info = AXES[move.axis];
  const n2 = mat3Vec(sym.mat, info.normal);
  if (info.kind === 'half') {
    const target = HALF_ORDER.find((h) => dot(AXES[h].normal, n2) > 0.999)!;
    return { axis: target, angleRad: sym.det * move.angleRad };
  }
  const pos = SLICE_ORDER.find((sl) => dot(AXES[sl].normal, n2) > 0.999);
  if (pos) return { axis: pos, angleRad: sym.det * move.angleRad };
  const neg = SLICE_ORDER.find((sl) => dot(AXES[sl].normal, n2) < -0.999)!;
  return { axis: neg, angleRad: -sym.det * move.angleRad };
}

export interface ScrambleOptions {
  /** Number of Phase 1 prism-preserving algorithm rounds (default 11). */
  readonly prismRounds?: number;
  /** Number of Phase 2 full-mobility cross-family algorithm rounds (default 9). */
  readonly orbitRounds?: number;
  /** Number of Phase 3 free jumbling moves after the frame-shattering maneuver (default 12). */
  readonly jumbleMoves?: number;
  /** Minimum number of free halves maintained during Phase 3 jumbling (default 4). */
  readonly minFreeHalves?: number;
}

export interface ScrambleAnalysis {
  /** Total face-adjacent pairs in solved state that still move rigidly together. */
  readonly intactAdjacencies: number;
  readonly totalAdjacencies: number;
  /** Size-5 side-face stored-cut clumps broken (out of 6). */
  readonly splitSize5: number;
  /** Stored trapezoids separated from their side-face center (out of 12). */
  readonly extractedStoredTrapezoids: number;
  /** Size-3 side-face stored-cut clumps broken (out of 24). */
  readonly splitSize3: number;
  /** Side tiny triangles separated from their side-face center (out of 12). */
  readonly separatedSideTriangles: number;
  /** Distinct orientations among the 12 solid corners. */
  readonly cornerOrients: number;
  /** Distinct orientations among the 8 face centers (2 end + 6 side). */
  readonly centerOrients: number;
  /** Size of the largest rigid clump sharing one orientation matrix. */
  readonly maxClumpSize: number;
  /** Number of distinct orientation matrices across all 194 pieces. */
  readonly distinctOrients: number;
}

interface PreparedVariant {
  readonly seq: readonly HexMove[];
  readonly touchedStoredTraps: readonly number[];
}

interface ScrambleTables {
  readonly adj: readonly (readonly [number, number])[];
  readonly size5: readonly (readonly number[])[];
  readonly size3: readonly (readonly number[])[];
  readonly storedTrapCenterPairs: readonly (readonly [number, number])[];
  readonly sideTriCenterPairs: readonly (readonly [number, number])[];
  readonly cornerIds: readonly number[];
  readonly centerIds: readonly number[];
  readonly endTriIds: readonly number[];
  readonly sideTriIds: readonly number[];
  readonly prismVariants: readonly (readonly PreparedVariant[])[];
  readonly orbitVariants: readonly (readonly PreparedVariant[])[];
  readonly frameVariants: readonly (readonly (readonly HexMove[])[])[];
}

let cachedTables: ScrambleTables | null = null;

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function getTables(): ScrambleTables {
  if (cachedTables) return cachedTables;

  const s0 = new HexState();

  // 1. Face-adjacent pairs in solved state (two pieces sharing >= 3 vertices = a common face).
  const adj: [number, number][] = [];
  for (let i = 0; i < HEX_PIECES.length; i++) {
    const vi = HEX_PIECES[i].verts;
    for (let j = i + 1; j < HEX_PIECES.length; j++) {
      const vj = HEX_PIECES[j].verts;
      let shared = 0;
      for (let a = 0; a < vi.length; a++) {
        for (let b = 0; b < vj.length; b++) {
          if (dist3(vi[a], vj[b]) < 1e-4) {
            shared++;
            break;
          }
        }
        if (shared >= 3) break;
      }
      if (shared >= 3) adj.push([i, j]);
    }
  }

  // 2. Stored-cut clumps: pieces sharing identical B1..B12 half membership in the solved state.
  const sigMap = new Map<string, number[]>();
  const halfMoving = HALF_ORDER.map((h) => new Set(s0.checkTurn(h).moving));
  for (let i = 0; i < HEX_PIECES.length; i++) {
    let sig = '';
    for (let h = 0; h < HALF_ORDER.length; h++) sig += halfMoving[h].has(i) ? '1' : '0';
    let list = sigMap.get(sig);
    if (!list) {
      list = [];
      sigMap.set(sig, list);
    }
    list.push(i);
  }
  const clumps = [...sigMap.values()].filter((c) => c.length > 1);
  const size5 = clumps.filter((c) => c.length === 5);
  const size3 = clumps.filter((c) => c.length === 3);

  // Inside each size-5 clump [tri, storedTrap, sideCenter, storedTrap, tri]:
  //   - sideCenter has volume ~0.1031 (largest in clump)
  //   - storedTrapezoids have volume ~0.0142 (middle 2)
  //   - sideTriangles have volume ~0.0030 (smallest 2)
  const storedTrapCenterPairs: [number, number][] = [];
  const sideTriCenterPairs: [number, number][] = [];
  const storedTrapSet = new Set<number>();
  const sideCenterSet = new Set<number>();
  const sideTriIds: number[] = [];

  for (const c of size5) {
    const sorted = [...c].sort((a, b) => HEX_PIECES[b].volume - HEX_PIECES[a].volume);
    const center = sorted[0];
    sideCenterSet.add(center);
    for (const trap of sorted.slice(1, 3)) {
      storedTrapCenterPairs.push([trap, center]);
      storedTrapSet.add(trap);
    }
    for (const tri of sorted.slice(3, 5)) {
      sideTriCenterPairs.push([tri, center]);
      sideTriIds.push(tri);
    }
  }

  const cornerIds: number[] = [];
  const centerIds: number[] = [];
  const endTriIds: number[] = [];
  for (const p of HEX_PIECES) {
    if (p.kind === 'corner') {
      cornerIds.push(p.id);
    } else if (p.kind === 'face' && p.volume > 0.08) {
      // End centers (2) and side centers (6), volume ~0.1031
      centerIds.push(p.id);
    } else if (p.kind === 'face' && p.volume < 0.006 && !sideTriIds.includes(p.id)) {
      // End tiny triangles (12), volume ~0.0030
      endTriIds.push(p.id);
    }
  }

  const preparePool = (algs: readonly NamedHexAlg[]): PreparedVariant[][] =>
    algs.map((alg) => {
      const res = resolveAlgorithm(alg.moves, s0);
      if (res.error) throw new Error(`Invalid built-in Hexastar algorithm "${alg.name}": ${res.error}`);
      return D6H_SYMMETRIES.map((sym) => {
        const seq = res.moves.map((m) => conjugateMove(m, sym));
        const st = new HexState();
        for (const m of seq) {
          if (!st.applyMut(m).ok) throw new Error(`Conjugated algorithm "${alg.name}" blocked from solved`);
        }
        const touchedStoredTraps: number[] = [];
        for (const id of storedTrapSet) {
          if (st.orients[id] !== 0) touchedStoredTraps.push(id);
        }
        return { seq, touchedStoredTraps };
      });
    });

  const frameVariants = FRAME_MANEUVERS.map((alg) => {
    const res = resolveAlgorithm(alg.moves, s0);
    if (res.error) throw new Error(`Invalid built-in Hexastar maneuver "${alg.name}": ${res.error}`);
    return D6H_SYMMETRIES.map((sym) => res.moves.map((m) => conjugateMove(m, sym)));
  });

  cachedTables = {
    adj,
    size5,
    size3,
    storedTrapCenterPairs,
    sideTriCenterPairs,
    cornerIds,
    centerIds,
    endTriIds,
    sideTriIds,
    prismVariants: preparePool(PRISM_ALGORITHMS),
    orbitVariants: preparePool(ORBIT_ALGORITHMS),
    frameVariants,
  };
  return cachedTables;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace<T>(arr: T[], rnd: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function samePair(a: AxisId, b: AxisId): boolean {
  const ia = AXES[a];
  const ib = AXES[b];
  return ia.pairHalfA === ib.pairHalfA || ia.pairHalfA === ib.pairHalfB;
}

/** Measure how thoroughly pieces, stored clumps, and core-frame pieces are separated. */
export function analyzeHexScramble(state: HexState): ScrambleAnalysis {
  const t = getTables();
  const o = state.orients;
  let intactAdjacencies = 0;
  for (const [a, b] of t.adj) if (o[a] === o[b]) intactAdjacencies++;

  let splitSize5 = 0;
  for (const c of t.size5) {
    const o0 = o[c[0]];
    if (c.some((id) => o[id] !== o0)) splitSize5++;
  }
  let extractedStoredTrapezoids = 0;
  for (const [a, b] of t.storedTrapCenterPairs) if (o[a] !== o[b]) extractedStoredTrapezoids++;

  let splitSize3 = 0;
  for (const c of t.size3) {
    const o0 = o[c[0]];
    if (c.some((id) => o[id] !== o0)) splitSize3++;
  }
  let separatedSideTriangles = 0;
  for (const [a, b] of t.sideTriCenterPairs) if (o[a] !== o[b]) separatedSideTriangles++;

  const cornerOrients = new Set(t.cornerIds.map((id) => o[id])).size;
  const centerOrients = new Set(t.centerIds.map((id) => o[id])).size;

  const counts = new Map<number, number>();
  let maxClumpSize = 0;
  for (let i = 0; i < o.length; i++) {
    const v = (counts.get(o[i]) ?? 0) + 1;
    counts.set(o[i], v);
    if (v > maxClumpSize) maxClumpSize = v;
  }

  return {
    intactAdjacencies,
    totalAdjacencies: t.adj.length,
    splitSize5,
    extractedStoredTrapezoids,
    splitSize3,
    separatedSideTriangles,
    cornerOrients,
    centerOrients,
    maxClumpSize,
    distinctOrients: counts.size,
  };
}

function innerMixScore(state: HexState, t: ScrambleTables): number {
  const o = state.orients;
  let s = 0;
  for (const [a, b] of t.storedTrapCenterPairs) if (o[a] !== o[b]) s += 26;
  for (const c of t.size3) {
    if (o[c[0]] !== o[c[1]]) s += 5;
    if (o[c[1]] !== o[c[2]]) s += 5;
    if (o[c[0]] !== o[c[2]]) s += 5;
  }
  for (const [a, b] of t.adj) if (o[a] !== o[b]) s += 1;
  for (let i = 0; i < o.length; i++) if (o[i] !== 0) s += 0.25;
  return s;
}

function frameMixScore(state: HexState, t: ScrambleTables): number {
  const o = state.orients;
  let f7Sep = 0;
  for (const [a, b] of t.sideTriCenterPairs) if (o[a] !== o[b]) f7Sep++;
  const cO = new Set(t.cornerIds.map((id) => o[id])).size;
  const ctrO = new Set(t.centerIds.map((id) => o[id])).size;
  const eTriO = new Set(t.endTriIds.map((id) => o[id])).size;
  const sTriO = new Set(t.sideTriIds.map((id) => o[id])).size;
  let brokenAdj = 0;
  for (const [a, b] of t.adj) if (o[a] !== o[b]) brokenAdj++;
  const counts = new Map<number, number>();
  let maxC = 0;
  for (let i = 0; i < o.length; i++) {
    const v = (counts.get(o[i]) ?? 0) + 1;
    counts.set(o[i], v);
    if (v > maxC) maxC = v;
  }
  return f7Sep * 20 + cO * 12 + ctrO * 10 + eTriO * 5 + sTriO * 5 + brokenAdj * 0.5 - maxC * 2.2;
}

/**
 * Generate a legal, reproducible, 3-phase algorithmic scramble of the Galaxy Hexastar Prism.
 * Every move lands on an exact dynamic cut alignment and the full sequence is 100% undoable.
 */
export function generateHexScramble(seed = SCRAMBLE_DEFAULT_SEED, opts: ScrambleOptions = {}): HexMove[] {
  const prismRounds = opts.prismRounds ?? 11;
  const orbitRounds = opts.orbitRounds ?? 9;
  const jumbleMoves = opts.jumbleMoves ?? 12;
  const minFreeHalves = opts.minFreeHalves ?? 4;

  const t = getTables();
  const rnd = mulberry32(seed);
  const state = new HexState();
  const moves: HexMove[] = [];

  const applyBestVariant = (variants: readonly PreparedVariant[], preferStoredTrap: boolean, samples: number): void => {
    let pool: number[] = [];
    if (preferStoredTrap) {
      // First target stored trapezoids inside completely intact size-5 clumps, then any still-glued stored trapezoid.
      const intactClumpTraps = new Set<number>();
      for (const c of t.size5) {
        const o0 = state.orients[c[0]];
        if (c.every((id) => state.orients[id] === o0)) {
          for (const [trap, ctr] of t.storedTrapCenterPairs) {
            if (c.includes(ctr)) intactClumpTraps.add(trap);
          }
        }
      }
      const targetTraps =
        intactClumpTraps.size > 0
          ? intactClumpTraps
          : new Set(
              t.storedTrapCenterPairs
                .filter(([trap, ctr]) => state.orients[trap] === state.orients[ctr])
                .map(([trap]) => trap),
            );
      if (targetTraps.size > 0) {
        for (let v = 0; v < variants.length; v++) {
          if (variants[v].touchedStoredTraps.some((id) => targetTraps.has(id))) pool.push(v);
        }
      }
    }
    if (pool.length === 0) pool = Array.from({ length: variants.length }, (_, k) => k);
    shuffleInPlace(pool, rnd);

    let bestSeq: readonly HexMove[] | null = null;
    let bestScore = -Infinity;
    let tried = 0;
    for (const v of pool) {
      if (tried >= samples) break;
      const seq = variants[v].seq;
      const trial = state.clone();
      let ok = true;
      for (const m of seq) {
        if (!trial.applyMut(m).ok) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      tried++;
      const sc = innerMixScore(trial, t) + rnd() * 2;
      if (sc > bestScore) {
        bestScore = sc;
        bestSeq = seq;
      }
    }
    if (bestSeq) {
      for (const m of bestSeq) {
        state.applyMut(m);
        moves.push(m);
      }
    }
  };

  // Phase 1: Prism-preserving algorithms (keeps exact prism shape and 12/12 free halves).
  // Prioritize stored-trapezoid extractors (index 3) and grand inner cycles (index 6) alongside
  // diamond, ES-edge, SS-edge, and 151° trapezoid splitters.
  const baseP1 = [3, 3, 3, 3, 3, 6, 6, 0, 1, 2, 5, 4];
  const p1Schedule: number[] = [];
  for (let i = 0; i < prismRounds; i++) p1Schedule.push(baseP1[i % baseP1.length]);
  shuffleInPlace(p1Schedule, rnd);
  for (const idx of p1Schedule) {
    applyBestVariant(t.prismVariants[idx], idx === 3, 5);
  }

  // Phase 2: Full-mobility (12/12 free halves) cross-family orbit-swapping algorithms.
  // Finishes extracting all 12 stored trapezoids (index 2) and mixes diamonds <-> SS edges & all 9 inner families.
  const baseP2 = [2, 2, 2, 2, 2, 3, 3, 1, 0];
  const p2Schedule: number[] = [];
  for (let i = 0; i < orbitRounds; i++) p2Schedule.push(baseP2[i % baseP2.length]);
  shuffleInPlace(p2Schedule, rnd);
  for (const idx of p2Schedule) {
    applyBestVariant(t.orbitVariants[idx], idx === 2, 5);
  }

  // Phase 3a: Verified core-frame shattering maneuver in a random legal D6h orientation.
  // Pick randomly among the top 5 shattering maneuvers, falling back to shorter maneuvers if a swapped
  // SS-edge blocks a longer sequence in all orientations.
  const maneuverOrder = [
    ...shuffleInPlace([0, 1, 2, 3, 4], rnd),
    ...shuffleInPlace([5, 6], rnd),
  ];
  let shattered = false;
  for (const mIdx of maneuverOrder) {
    const symOrder = shuffleInPlace(Array.from({ length: D6H_SYMMETRIES.length }, (_, k) => k), rnd);
    for (const sIdx of symOrder) {
      const seq = t.frameVariants[mIdx][sIdx];
      const trial = state.clone();
      let ok = true;
      for (const m of seq) {
        if (!trial.applyMut(m).ok) {
          ok = false;
          break;
        }
      }
      if (ok && trial.unlockedHalves().length >= minFreeHalves) {
        for (const m of seq) {
          state.applyMut(m);
          moves.push(m);
        }
        shattered = true;
        break;
      }
    }
    if (shattered) break;
  }

  // Phase 3b: Controlled free jumbling turns (keeps >= minFreeHalves free, favors B halves & high mobility
  // while preserving/improving frame separation so the final state is a diverse, deeply mixed crystal).
  let lastAx: AxisId | null = moves[moves.length - 1]?.axis ?? null;
  const usedCount = new Map<AxisId, number>();
  for (let step = 0; step < jumbleMoves; step++) {
    const free = AXIS_ORDER.filter((a) => state.canTurn(a) && a !== lastAx);
    if (free.length === 0) break;
    const freshPair = free.filter((a) => !lastAx || !samePair(a, lastAx));
    const pool = freshPair.length > 0 ? freshPair : free;

    const cands: { move: HexMove; score: number }[] = [];
    for (const ax of pool) {
      const isHalf = !isSliceId(ax);
      const used = usedCount.get(ax) ?? 0;
      for (const dir of [1, -1] as const) {
        for (const stp of state.stops(ax, dir, 4)) {
          if (Math.abs(stp.angleRad) > Math.PI + 0.05) continue;
          if (stp.freeHalves < minFreeHalves) continue;
          const mv: HexMove = { axis: ax, angleRad: stp.angleRad };
          const ns = state.apply(mv);
          const sc =
            frameMixScore(ns, t) +
            (isHalf ? 8 : 0) +
            (stp.freeHalves >= 6 ? 16 : 0) +
            (stp.freeHalves >= 8 ? 14 : 0) -
            used * 6 +
            rnd() * 14;
          cands.push({ move: mv, score: sc });
        }
      }
    }
    if (cands.length === 0) break;
    cands.sort((a, b) => b.score - a.score);
    const chosen = cands[Math.floor(rnd() * Math.min(3, cands.length))].move;
    state.applyMut(chosen);
    moves.push(chosen);
    usedCount.set(chosen.axis, (usedCount.get(chosen.axis) ?? 0) + 1);
    lastAx = chosen.axis;
  }

  return moves;
}
