import { mulberry32 } from '../puzzle/moves';
import { SlabTables, type Pose } from './slabTables';
import { type Neighbours, neighboursOf } from './mixing';
import { type MixupMove } from './notation';
import { type MixupState } from './state';

/**
 * Scrambles for the LimCube Master Mixups and the Son-Mum Hybrid (docs/limcube-master-mixup.md,
 * docs/mf8-son-mum-hybrid.md): play the algorithm that parts the most pieces that belong side by side,
 * and again.
 *
 * On the 4-layer Master Mixups that needs a middle plane to be clear.
 *
 * The outer and whole middle layers always turn, but the halves of a middle layer turn only while no
 * centre block and no crosswise inner-edge bar lies across the plane between them. Plain random turns
 * hardly ever clear a plane: on Master Mixup VII a thousand of them part none of the halves. So this does
 * what owners do:
 *   1. open     find a short sequence that stores the blocks where they leave a middle plane clear;
 *   2. mix      play algorithms (x y x', x y z y' x', x y x' y') that end with a plane still clear, each
 *               time the one of many that parts the most pieces that belong side by side;
 *   3. again    when the open plane has nothing left to part, clear another one that has.
 * Every turn is a legal turn of the puzzle and is listed. The jumbling walk of scrambleMixup follows.
 */

type Turn = readonly [slice: number, steps: number];

/** Most turns before the jumbling walk; a scramble stops earlier once nearly everything is parted. */
const LONGEST: Readonly<Record<string, number>> = {
  'limcube-3x3-mixup-ultimate': 40,
  'limcube-master-mixup-0': 40,
  'limcube-master-mixup-i': 55,
  'limcube-master-mixup-ii': 100,
  'limcube-master-mixup-iii': 80,
  'limcube-master-mixup-vii': 130,
  'son-mum-hybrid': 80,
};
const SHORTEST = 36;
/** Good enough: shares of all neighbours, and of those across a middle plane, that may stay joined. */
const ENOUGH = { all: 0.012, middle: 0.03 };
/** Scrambles built at most; the best is played. */
const ATTEMPTS = 6;
/** Algorithms weighed at every step. */
const SAMPLES = 600;
/** What a turn costs, as a share of the neighbours parted. */
const TURN_COST = 0.002;
/** What a piece across a middle plane costs: blocks and bars left lying about keep the other planes shut. */
const LOCK_COST = 0.0015;
/** How much of a parted pair a pair is worth that lies across a clear plane. */
const READY = 0.85;
/** Width and depth of the search for a clear plane. */
const BEAM = 260;
const OPEN_DEPTH = 10;
const AXES = [0, 1, 2];

export function scrambleByParting(state: MixupState, moveCount: number | undefined, seed: number): MixupMove[] {
  const tables = new SlabTables(state);
  let turns: readonly Turn[];
  if (moveCount !== undefined) turns = new Search(state, tables, seed).short(moveCount);
  else {
    let best: Built | null = null;
    for (let k = 0; k < ATTEMPTS && !best?.enough; k++) {
      const built = new Search(state, tables, seed + k * 0x9e3779b9).full(LONGEST[state.spec.id]);
      if (!best || built.enough || built.worth < best.worth) best = built;
    }
    turns = best!.turns;
  }
  const moves = turns.map(([slice, steps]) => tables.move(slice, steps));
  for (const m of moves) state.turn(m.slice, m.steps);
  return moves;
}

interface Built {
  readonly turns: readonly Turn[];
  readonly worth: number;
  readonly enough: boolean;
}

class Search {
  private pose: Pose;
  private readonly played: Turn[] = [];
  private readonly rng: () => number;
  private readonly neighbours: readonly Neighbours[];
  private readonly acrossMiddle: readonly Neighbours[];
  private readonly all: readonly number[];
  /** The slices that no block across a middle plane can lock. */
  private readonly always: readonly number[];
  private readonly layered: boolean;
  private readonly sonMum: boolean;

  constructor(
    state: MixupState,
    private readonly tables: SlabTables,
    seed: number,
  ) {
    this.pose = this.tables.home(state);
    this.rng = mulberry32(seed);
    this.sonMum = state.spec.family === 'sonmum-hybrid';
    const four = state.spec.layers[0] === 4;
    // On a 3-layer puzzle nothing turns about a middle plane, so what it separates can never part.
    this.neighbours = neighboursOf(state).filter((n) => four || n.across === 'other');
    this.acrossMiddle = this.neighbours.filter((n) => n.across === 'middle');
    this.all = this.tables.slices.map((_, i) => i);
    this.always = this.all.filter((i) => !this.tables.slices[i].cutCoords.includes(0));
    this.layered = this.acrossMiddle.length > 0;
  }

  short(count: number): Turn[] {
    while (this.played.length < count) {
      const t = this.randomTurn(this.all);
      if (t[0] !== this.played.at(-1)?.[0] && this.tables.free(this.pose, t[0])) this.play([t]);
    }
    return this.played;
  }

  full(longest: number): Built {
    if (this.layered && !this.isOpen(this.pose)) this.open(longest);
    let best: Built = { turns: [], worth: Infinity, enough: false };
    let dull = 0;
    while (this.played.length < longest && !best.enough) {
      const before = this.worth(this.pose);
      const step = this.bestAlgorithm(longest - this.played.length);
      if (!step) break;
      this.play(step);
      const worth = this.partedness();
      if (this.played.length >= SHORTEST && worth < best.worth - 1e-9) best = { turns: this.played.slice(), worth, enough: this.enough() };
      dull = before - this.worth(this.pose) < 0.004 ? dull + 1 : 0;
      if (dull >= 2 && this.joined(this.pose, this.acrossMiddle) > 0) dull = this.open(longest - this.played.length) ? 0 : -4;
    }
    return best;
  }

  private enough(): boolean {
    return (
      this.joined(this.pose, this.neighbours) <= ENOUGH.all * this.neighbours.length &&
      this.joined(this.pose, this.acrossMiddle) <= ENOUGH.middle * this.acrossMiddle.length
    );
  }

  /** What is still joined, with the pairs across a middle plane counted extra. */
  private partedness(): number {
    const middle = this.layered ? this.joined(this.pose, this.acrossMiddle) / this.acrossMiddle.length : 0;
    return this.joined(this.pose, this.neighbours) / this.neighbours.length + 0.3 * middle;
  }

  private play(turns: readonly Turn[]): void {
    for (const t of turns) {
      this.pose = this.tables.turn(this.pose, ...t);
      this.played.push(t);
    }
  }

  private randomTurn(from: readonly number[]): Turn {
    const slice = from[Math.floor(this.rng() * from.length)];
    return [slice, 1 + Math.floor(this.rng() * (this.tables.slices[slice].stepOrder - 1))];
  }

  private joined(p: Pose, list: readonly Neighbours[]): number {
    let n = 0;
    for (const { a, b } of list) if (p[a] === p[b]) n++;
    return n;
  }

  private worth(p: Pose): number {
    if (!this.layered) return this.joined(p, this.neighbours) / this.neighbours.length;
    // A joined pair that lies across a clear plane is as good as half parted: this is what makes it worth
    // swapping an unmixed edge into the open layer, which parts nothing by itself.
    const across = this.tables.blockers(p);
    const middle = this.joined(p, this.acrossMiddle) - READY * this.reachable(across, this.tables.lying(p, this.acrossMiddle));
    const locks = across[0] + across[1] + across[2];
    return this.joined(p, this.neighbours) / this.neighbours.length + (0.3 * middle) / this.acrossMiddle.length + LOCK_COST * locks;
  }

  private isOpen(p: Pose): boolean {
    return this.tables.middleSlices.some((m) => m.length > 0 && this.tables.free(p, m[0]));
  }

  /** Son-Mum: up to two face turns, then a 45° turn of a slab around one to three outer turns. */
  private slabConjugate(): readonly Turn[] {
    const { tables, rng } = this;
    const slabs = this.all.filter((i) => tables.slices[i].stepOrder === 8);
    const outer = this.all.filter((i) => tables.slices[i].stepOrder === 4);
    const some = (most: number, least: number): Turn[] => Array.from({ length: least + Math.floor(rng() * (most - least + 1)) }, () => this.randomTurn(outer));
    const slab = slabs[Math.floor(rng() * 3)];
    const k = [1, 3, 5, 7][Math.floor(rng() * 4)];
    return [...some(2, 0), [slab, k], ...some(3, 1), [slab, 8 - k]];
  }

  /** (E+ R2 E- L2), once or twice, on any axis: the published cycle of wings and edges that leaves the blocks alone. */
  private edgeCycle(): readonly Turn[] {
    const { tables, rng } = this;
    const ids = tables.slices.map((s) => s.id);
    const [middle, ...faces] = ([['E', 'R', 'L'], ['E', 'F', 'B'], ['M', 'U', 'D'], ['M', 'F', 'B'], ['S', 'U', 'D'], ['S', 'R', 'L']] as const)[Math.floor(rng() * 6)];
    const m = ids.indexOf(middle);
    const [p, q] = (rng() < 0.5 ? faces : [faces[1], faces[0]]).map((f) => ids.indexOf(f));
    const order = tables.slices[m].stepOrder;
    const k = 1 + Math.floor(rng() * (order - 1));
    const once: readonly Turn[] = [[m, k], [p, 2], [m, order - k], [q, 2]];
    return rng() < 0.5 ? once : [...once, ...once];
  }

  /** At least two thirds of the slices can turn. */
  private roomy(p: Pose): boolean {
    return this.all.filter((i) => this.tables.free(p, i)).length * 3 >= this.all.length * 2;
  }

  private bestAlgorithm(room: number): readonly Turn[] | null {
    const { tables, rng } = this;
    const undo = ([slice, steps]: Turn): Turn => [slice, tables.slices[slice].stepOrder - steps];
    let best: readonly Turn[] | null = null;
    let bestRank = Infinity;
    for (let c = 0; c < SAMPLES; c++) {
      const kind = rng();
      const x = this.randomTurn(kind < 0.65 ? this.always : this.all);
      const y = this.randomTurn(kind >= 0.45 && kind < 0.65 ? this.always : this.all);
      const z = this.randomTurn(this.all);
      const w = this.randomTurn(this.always);
      const known = this.sonMum ? this.slabConjugate() : this.layered && c % 4 === 0 ? this.edgeCycle() : null;
      const word: readonly Turn[] = known
        ? this.sonMum || rng() < 0.3 ? known : [w, ...known, undo(w)]
        : kind < 0.1 ? [w, x, y, z, undo(y), undo(x), undo(w)] : kind < 0.2 ? [z] : kind < 0.45 ? [x, y, undo(x)] : kind < 0.65 ? [x, y, z, undo(y), undo(x)] : kind < 0.75 ? [x, y, undo(x), undo(y)] : kind < 0.9 ? [x, y, z, undo(x)] : [x, y, z];
      if (word.length > room) continue;
      let p = this.pose;
      let last = this.played.at(-1)?.[0];
      let legal = true;
      for (const t of word) {
        if (t[0] === last || !tables.free(p, t[0])) {
          legal = false;
          break;
        }
        p = tables.turn(p, ...t);
        last = t[0];
      }
      if (!legal || !(this.layered ? this.isOpen(p) : this.roomy(p))) continue;
      const rank = this.worth(p) + TURN_COST * word.length;
      if (rank < bestRank) [best, bestRank] = [word, rank];
    }
    return best;
  }

  /** Pairs still joined with a clear middle plane between them, for the best plane: what mixing from here could part. */
  private reachable(across: readonly number[], lying: readonly number[]): number {
    return Math.max(...AXES.map((a) => (across[a] ? 0 : lying[a])));
  }

  /** Beam search for a short way to a position with a clear middle plane that joined pairs lie across. */
  private open(room: number): boolean {
    const { tables, rng } = this;
    interface Node {
      readonly pose: Pose;
      readonly word: readonly Turn[];
      readonly rank: number;
    }
    const wanted = Math.min(6, Math.max(1, Math.ceil(this.joined(this.pose, this.acrossMiddle) / 3)));
    let beam: Node[] = [{ pose: this.pose, word: [], rank: 0 }];
    const seen = new Set<number>();
    let fallback: { word: readonly Turn[]; reach: number } | null = null;
    for (let depth = 1; depth <= Math.min(OPEN_DEPTH, room); depth++) {
      const next: Node[] = [];
      const goals: { word: readonly Turn[]; rank: number }[] = [];
      for (const node of beam) {
        for (const slice of this.all) {
          if (slice === (node.word.at(-1) ?? this.played.at(-1))?.[0]) continue;
          if (!this.always.includes(slice) && !tables.free(node.pose, slice)) continue;
          for (let steps = 1; steps < tables.slices[slice].stepOrder; steps++) {
            const pose = tables.turn(node.pose, slice, steps);
            let hash = 0x811c9dc5;
            for (const o of pose) hash = Math.imul(hash ^ o, 0x01000193);
            if (seen.has(hash)) continue;
            seen.add(hash);
            const word = [...node.word, [slice, steps] as const];
            const across = tables.blockers(pose);
            const lying = tables.lying(pose, this.acrossMiddle);
            const reach = this.reachable(across, lying);
            if (reach >= wanted) goals.push({ word, rank: this.worth(pose) - 0.01 * reach + 0.05 * rng() });
            else if (reach > (fallback?.reach ?? 0)) fallback = { word, reach };
            next.push({ pose, word, rank: Math.min(...AXES.map((a) => across[a] - 3 * Math.min(lying[a], wanted + 2))) + 1.5 * rng() });
          }
        }
      }
      if (goals.length) {
        this.play(goals.reduce((a, b) => (b.rank < a.rank ? b : a)).word);
        return true;
      }
      beam = next.sort((a, b) => a.rank - b.rank).slice(0, BEAM);
    }
    if (!fallback) return false;
    this.play(fallback.word);
    return true;
  }
}
