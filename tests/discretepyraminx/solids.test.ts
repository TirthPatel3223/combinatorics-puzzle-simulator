import { describe, expect, it } from 'vitest';
import { CELL_HOME, CUBE_NORMAL, FACE_NORMAL, HALVES, TIPS, cellMatrix, halfMatrix } from '../../src/discretepyraminx/geometry';
import { generateScramble } from '../../src/discretepyraminx/scramble';
import { type Solid, cellSolids, halfSolids } from '../../src/discretepyraminx/solids';
import { DiscreteState } from '../../src/discretepyraminx/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

/**
 * The pieces must not poke out of the pyramid and must not pass through each other. Points are sampled inside every
 * piece (render/meshes.ts draws the same solids) and looked up in all the other pieces.
 */

interface Placed {
  owner: string;
  solid: Solid;
  m: Mat3;
}

const HS = HALVES.map((h) => halfSolids(h.id));
const CS = Array.from({ length: 8 }, (_, c) => cellSolids(c));

function placed(st: DiscreteState, extra: (owner: string) => Mat3 | null): Placed[] {
  const out: Placed[] = [];
  HALVES.forEach((h) => {
    const base = halfMatrix(h.id, st.halves[h.id]);
    const e = extra(`h${h.id}`);
    for (const s of HS[h.id]) out.push({ owner: `h${h.id}`, solid: s, m: e ? mat3Mul(e, base) : base });
  });
  st.cells.forEach((id, o) => {
    const base = cellMatrix(CELL_HOME.findIndex((c) => c === id), o);
    const e = extra(`c${id}`);
    for (const s of CS[id]) out.push({ owner: `c${id}`, solid: s, m: e ? mat3Mul(e, base) : base });
  });
  return out;
}

const inside = (pl: Placed, p: Vec3): boolean => pl.solid.contains(mat3Vec(mat3Transpose(pl.m), p));

/** How many sampled points of `a` lie inside a piece of `b` with a different owner. */
function overlap(a: Placed[], b: Placed[], n: number, rnd: () => number): number {
  let count = 0;
  for (const pa of a)
    for (let i = 0; i < n; i++) {
      const p = mat3Vec(pa.m, pa.solid.sample(rnd));
      if (b.some((pb) => pb.owner !== pa.owner && inside(pb, p))) count++;
    }
  return count;
}

function interference(st: DiscreteState, movers: Set<string>, axis: Vec3, deg: number, rnd: () => number): number {
  const R = axisAngleMat3(axis, (deg * Math.PI) / 180);
  const all = placed(st, (o) => (movers.has(o) ? R : null));
  const mv = all.filter((p) => movers.has(p.owner));
  const stat = all.filter((p) => !movers.has(p.owner));
  return overlap(mv, stat, 60, rnd) + overlap(stat, mv, 60, rnd);
}

describe('the pieces fit the pyramid', () => {
  it('every wing and post stays inside the tetrahedron', () => {
    const out = 1 / Math.sqrt(3);
    for (const h of HALVES)
      for (const s of HS[h.id])
        for (const c of s.corners) for (const t of TIPS) expect(dot(FACE_NORMAL[t], c)).toBeLessThanOrEqual(out + 1e-9);
    for (let c = 0; c < 4; c++) for (const s of CS[c]) for (const p of s.corners) for (const t of TIPS) expect(dot(FACE_NORMAL[t], p)).toBeLessThanOrEqual(out + 1e-9);
  });

  it('no two pieces overlap in the solved pose', () => {
    const home = placed(DiscreteState.solved(), () => null);
    expect(overlap(home, home, 200, mulberry32(3))).toBe(0);
  });
});

describe('pieces pass cleanly while turning', () => {
  it('every bar, turned either way through 15 to 180 degrees, touches nothing', () => {
    const rnd = mulberry32(5);
    const st = DiscreteState.solved();
    for (let f = 0; f < 6; f++) {
      const movers = new Set(HALVES.filter((h) => h.home.face === f).map((h) => `h${h.id}`));
      for (const sgn of [1, -1]) for (let deg = 15; deg <= 180; deg += 15) expect(interference(st, movers, CUBE_NORMAL[f], sgn * deg, rnd), `face ${f} ${sgn * deg}`).toBe(0);
    }
  }, 60000);

  it('core half turns touch nothing on the states of real scrambles', () => {
    const rnd = mulberry32(9);
    let tested = 0;
    for (let seed = 1; seed <= 2; seed++) {
      const st = DiscreteState.solved();
      for (const n of generateScramble(mulberry32(seed)).moves) {
        const m = n.move;
        if (m.kind === 'core' && tested < 12) {
          const chk = st.check(m);
          if (chk.ok) {
            const movers = new Set<string>([...chk.halves.map((id) => `h${id}`), ...chk.cells.map((o) => `c${st.cells[o]}`)]);
            const axis: Vec3 = [m.axis === 0 ? 1 : 0, m.axis === 1 ? 1 : 0, m.axis === 2 ? 1 : 0];
            for (const deg of [-135, -90, -45, 45, 90, 135, 180]) expect(interference(st, movers, axis, deg, rnd), `seed ${seed} axis ${m.axis} ${deg}`).toBe(0);
            tested++;
          }
        }
        st.apply(m);
      }
    }
    expect(tested).toBeGreaterThan(6);
  }, 60000);
});
