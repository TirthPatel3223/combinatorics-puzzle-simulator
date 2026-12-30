import { describe, expect, it } from 'vitest';
import { type Vec3, dot } from '../../src/puzzle/vec';
import { roundedBallCell, volumeOf } from '../../src/bandaged/ball';
import { Mesher } from '../../src/bandaged/geom';
import type { BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { parseTurns } from '../../src/bandaged/notation';
import { type BuiltPiece, buildPieces } from '../../src/bandaged/render/build';
import { mulberry32, scramble } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { BALL } from '../../src/bandaged/specs/overlapping';
import { State, move } from '../../src/bandaged/state';

const COUNTS: Readonly<Partial<Record<BandagedId, Record<string, number>>>> = {
  'tony-overlapping-cube': { corner: 8, edge: 24, centre: 54 },
  'tony-v-dome-cube': { corner: 4, edge: 8, centre: 9, 'ball corner': 4, 'ball edge': 16, 'ball middle edge': 8, 'ball centre': 45 },
  'tony-v-robot-cube': { corner: 4, edge: 16, centre: 45, 'ball corner': 4, 'ball edge': 8, 'ball middle edge': 4, 'ball centre': 9 },
  'tony-trophy-infinity-cube': { corner: 4, edge: 16, centre: 9, 'ball corner': 4, 'ball edge': 8, 'ball middle edge': 4, 'ball centre': 45 },
};
const IDS = Object.keys(COUNTS) as BandagedId[];
const models = new Map(IDS.map((id) => [id, new Model(specOf(id))]));
const modelOf = (id: BandagedId) => models.get(id)!;
const built = new Map<BandagedId, BuiltPiece[]>();
const meshesOf = (id: BandagedId) => {
  if (!built.has(id)) built.set(id, buildPieces(modelOf(id)));
  return built.get(id)!;
};
const after = (id: BandagedId, moves: string) => {
  const s = State.solved(modelOf(id));
  for (const t of parseTurns(s.model, moves)) if (!s.apply(t)) throw new Error('blocked');
  return s;
};

/** Edges that are not walked once each way: none on a solid that closes up. */
function openEdges(positions: ArrayLike<number>, indices: ArrayLike<number>): number {
  const at = (v: number) => [0, 1, 2].map((a) => Math.round(positions[3 * v + a] * 1e4) + 0).join();
  const edges = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) for (let k = 0; k < 3; k++) {
    const [p, q] = [at(indices[t + k]), at(indices[t + ((k + 1) % 3)])];
    if (p === q) continue;
    const [key, way] = p < q ? [`${p}|${q}`, 1] : [`${q}|${p}`, -1];
    edges.set(key, (edges.get(key) ?? 0) + way);
  }
  return [...edges.values()].filter((x) => x !== 0).length;
}

describe('cells of a ball', () => {
  it('close up, fill the box inside the ball and stay in both', () => {
    for (const [lo, hi] of [[[-1 / 3, -1 / 3, 1], [1 / 3, 1 / 3, 3]], [[1 / 3, 1, 1], [1, 3, 3]], [[1, 1, 1], [3, 3, 3]], [[-3, -1 / 3, 1], [-1, 1 / 3, 3]]] as [Vec3, Vec3][]) {
      const m = new Mesher();
      roundedBallCell(m, lo, hi, BALL, { gap: 0.001, radius: 0.004 });
      expect(openEdges(m.positions, m.indices)).toBe(0);
      const n = 60;
      let inside = 0;
      const top = hi.map((x) => Math.min(x, BALL));
      const low = lo.map((x) => Math.max(x, -BALL));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
        const p = [i, j, k].map((x, a) => low[a] + ((x + 0.5) / n) * (top[a] - low[a]));
        if (Math.hypot(...p) < BALL) inside++;
      }
      const exact = (inside / n ** 3) * top.reduce((v, x, a) => v * (x - low[a]), 1);
      const own = volumeOf(m.positions, m.indices);
      expect(own).toBeLessThan(exact * 1.01);
      expect(own).toBeGreaterThan(exact * 0.93);
      for (let i = 0; i < m.positions.length; i += 3) {
        const p = m.positions.slice(i, i + 3);
        expect(Math.hypot(...p)).toBeLessThan(BALL + 1e-6);
        p.forEach((x, a) => expect(x > lo[a] && x < hi[a]).toBe(true));
      }
    }
  });
});

describe.each(IDS)('%s', (id) => {
  it('has the parts seen on the photos', () => {
    const count: Record<string, number> = {};
    for (const p of modelOf(id).pieces) if (!p.hidden) count[p.kind] = (count[p.kind] ?? 0) + 1;
    expect(count).toEqual(COUNTS[id]);
  });

  it('is made of parts that close up', () => {
    const { pieces } = modelOf(id);
    meshesOf(id).forEach((b, i) => {
      if (pieces[i].hidden) return;
      expect(volumeOf(b.positions, b.indices)).toBeGreaterThan(0.001);
      if (pieces[i].ghost) expect(openEdges(b.positions, b.indices), pieces[i].kind).toBe(0);
    });
  });

  it('lets every layer turn at any time, as the photos of turned ones show', () => {
    const model = modelOf(id);
    for (let seed = 1; seed <= 6; seed++) {
      const s = State.solved(model);
      expect(s.free().size).toBe(15);
      for (const t of scramble(model, mulberry32(seed))) {
        expect(s.apply(t)).toBe(true);
        expect(s.free().size).toBe(15);
      }
    }
  });

  it('never runs parts of a turning layer into the ones that stay', () => {
    // Between two layers a part can only reach into the other one beyond everything that moves there. So at every height along
    // the axis where both a moving and a resting part lie, one of them must stay outside the circle that holds the other.
    const model = modelOf(id);
    const meshes = meshesOf(id);
    for (const seed of [0, 1, 2]) {
      const s = State.solved(model);
      if (seed) for (const t of scramble(model, mulberry32(seed))) s.apply(t);
      const points = meshes.map((b, i): Vec3[] => {
        const m = s.motion(i);
        const at = (v: number) => move(m, [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]]);
        const out: Vec3[] = [];
        // Points along the sides of every triangle, for their nearest approach.
        for (let t = 0; t < b.indices.length; t += 3) for (let k = 0; k < 3; k++) {
          const [p, q] = [at(b.indices[t + k]), at(b.indices[t + ((k + 1) % 3)])];
          const n = 1 + Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 0.12);
          for (let e = 0; e < n; e++) out.push([0, 1, 2].map((a) => p[a] + ((q[a] - p[a]) * e) / n) as unknown as Vec3);
        }
        return out;
      });
      for (const name of ['U', '2U', 'E', 'D', '2D', 'R', '2R', 'M', 'L', '2L', 'F', '2F', 'S', 'B', '2B']) {
        const grip = model.gripNamed(name);
        const { axis } = model.spec.grips[grip];
        const moving = new Set(s.members(grip)!);
        const BINS = 200;
        const near = [new Float64Array(BINS).fill(9), new Float64Array(BINS).fill(9)];
        const far = [new Float64Array(BINS), new Float64Array(BINS)];
        // Of each side: how close to the axis its overhanging parts come, and how far out the parts at home there reach.
        points.forEach((pts, i) => {
          const side = moving.has(i) ? 0 : 1;
          const { region } = model.spec.grips[grip];
          for (const p of pts) {
            const h = dot(p, axis);
            const at = Math.min(BINS - 1, Math.floor(((h + 2) / 4) * BINS));
            const inLayer = region.every(([n, d]) => dot(n, p) > d);
            const r = Math.sqrt(Math.max(0, dot(p, p) - h * h));
            const over = inLayer !== (side === 0);
            if (over) near[side][at] = Math.min(near[side][at], r);
            else far[side][at] = Math.max(far[side][at], r);
          }
        });
        for (let b = 0; b < BINS; b++) for (const side of [0, 1]) if (near[side][b] < 9 && far[1 - side][b] > 0) expect(near[side][b], `${name} at ${((b / BINS) * 4 - 2).toFixed(2)}`).toBeGreaterThan(far[1 - side][b] - 1e-3);
      }
    }
  });

  it('is mixed by a scramble: every kind of part goes to other places, and every layer comes into play', () => {
    const model = modelOf(id);
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    const moved = new Map<string, number>();
    const used = new Set<string>();
    for (const seed of seeds) {
      const s = State.solved(model);
      for (const t of scramble(model, mulberry32(seed))) {
        s.apply(t);
        used.add(model.spec.grips[t.grip].name);
      }
      model.pieces.forEach((p, i) => {
        if (!p.hidden && s.at[i] !== 0) moved.set(p.kind, (moved.get(p.kind) ?? 0) + 1);
      });
    }
    expect(used.size).toBe(15);
    for (const [kind, n] of Object.entries(COUNTS[id]!)) expect((moved.get(kind) ?? 0) / n / seeds.length, kind).toBeGreaterThan(0.75);
  });

  it('comes round again: faces after four turns, and the order of a commutator', () => {
    for (const g of modelOf(id).spec.grips) expect(after(id, `(${g.name})4`).isSolved()).toBe(true);
    expect(after(id, "(R U R' U')6").isSolved()).toBe(true);
    expect(after(id, "R U R' U'").isSolved()).toBe(false);
  });
});

describe('the long edges', () => {
  it('come as close to the centres as any two parts do, in every section, and so does their lip', () => {
    // An edge with its notch towards the middle: what lies nearest to the centres of the front, at each place along it.
    for (const id of IDS) {
      const model = modelOf(id);
      const { gap, radius } = model.spec.look;
      model.pieces.forEach((p, i) => {
        if (p.kind !== 'edge') return;
        const { positions } = meshesOf(id)[i];
        const all = Array.from({ length: positions.length / 3 }, (_, v): Vec3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]]);
        const far = [0, 1, 2].filter((a) => all.every((q) => Math.abs(q[a]) > 0.9));
        expect(far.length).toBe(2);
        const along = [0, 1, 2].find((a) => !far.includes(a))!;
        for (const [a, b] of [far, [far[1], far[0]]]) {
          const lip = all.filter((q) => Math.abs(q[along]) < 1 / 3 && Math.abs(q[b]) > 2 - radius - 1e-6);
          const bar = all.filter((q) => Math.abs(q[along]) > 1 / 3 && Math.abs(q[b]) > 2 - radius - 1e-6);
          const nearest = (list: Vec3[]) => Math.min(...list.map((q) => Math.abs(q[a])));
          expect(nearest(bar)).toBeCloseTo(1 + gap, 5);
          expect(nearest(lip)).toBeGreaterThan(1 + gap - 1e-6);
          expect(nearest(lip)).toBeLessThan(1 + gap + 0.02);
        }
      });
    }
  });
});

describe('the V-Robot', () => {
  it('has plain sides after a quarter turn of its middle layer, as on one photo', () => {
    const m = modelOf('tony-v-robot-cube');
    const colours = (s: State, axis: Vec3) => {
      const seen = new Set<number>();
      m.pieces.forEach((p, i) => p.cells.forEach((c) => c.forEach((f) => {
        const q = move(s.motion(i), f.n);
        if (f.tag >= 0 && dot(q, axis) > 0.99 && !p.ghost) seen.add(f.tag);
      })));
      return seen.size;
    };
    for (const axis of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as Vec3[]) {
      expect(colours(State.solved(m), axis)).toBe(2);
      expect(colours(after('tony-v-robot-cube', "E'"), axis)).toBe(1);
    }
  });
});

describe('the ball', () => {
  it('keeps its corners, and lies about as far out as the faces of the cube', () => {
    expect(BALL).toBeGreaterThan(1.95);
    expect(BALL).toBeLessThan(2.15);
  });
});
