import { describe, expect, it } from 'vitest';
import { bodiesOverlap, type Body } from '../../src/discretepyraminx/collide';
import { EDGE_NAMES, HALVES, WINGS } from '../../src/discretepyraminx/geometry';
import { coreMove, edgeMove, parseAlgorithm } from '../../src/discretepyraminx/notation';
import { DiscreteState, type Move } from '../../src/discretepyraminx/state';
import { mulberry32 } from '../../src/puzzle/moves';

const mod = (n: number, m: number) => ((n % m) + m) % m;

function play(alg: string): DiscreteState {
  const st = DiscreteState.solved();
  const parsed = parseAlgorithm(alg);
  if (!parsed.ok) throw new Error(parsed.error);
  for (const n of parsed.moves) st.apply(n.move);
  return st;
}

/** Wings round a bar centre, by colour and quarter (0..7 in 45 degree steps, centre of the wedge). */
function ring(st: DiscreteState, edge: string): string[] {
  const face = HALVES.find((h) => EDGE_NAMES[h.edge] === edge)!.home.face;
  return st
    .wingsOnFace(face)
    .map((w) => `${WINGS[w].color}${mod(st.wings[w].dir + WINGS[w].hand, 8)}`)
    .sort();
}

function restOverlaps(st: DiscreteState): number {
  const wb = (w: number): Body => ({ kind: 'wing', slot: st.wings[w], hand: WINGS[w].hand });
  let n = 0;
  for (const a of WINGS) {
    for (const b of WINGS) if (a.id < b.id && bodiesOverlap(wb(a.id), wb(b.id))) n++;
    for (const h of HALVES) if (bodiesOverlap(wb(a.id), { kind: 'blade', slot: st.halves[h.id] })) n++;
    for (let o = 0; o < 8; o++) if (st.cells[o] < 4 && bodiesOverlap(wb(a.id), { kind: 'post', octant: o })) n++;
  }
  return n;
}

describe('wings round the bar centres', () => {
  it("slide into the empty quarter after a core turn, as on the real puzzle (UF UR FR *UR')", () => {
    const st = play("UF UR FR *UR'");
    // the two green wings meet under the UL bar, the two blue wings under the FR bar
    expect(ring(st, 'UL')).toEqual(['green2', 'green4', 'orange0', 'orange6']);
    expect(ring(st, 'FR')).toEqual(['blue4', 'blue6', 'orange0', 'orange2']);
    expect(restOverlaps(st)).toBe(0);
  });

  it('come back after four quarter turns of the core, and after a turn and its inverse', () => {
    for (const setup of ['', 'UF UR FR', "UF UR FR *UR'", 'UF+ RL-'])
      for (let e = 0; e < 6; e++)
        for (const dir of [1, -1]) {
          const st = play(setup);
          const m = coreMove(e, dir).move;
          if (!st.canMove(m)) continue;
          const start = st.key();
          const back = st.clone();
          back.apply(m);
          back.apply({ ...m, quarters: -(m as Move & { kind: 'core' }).quarters } as Move);
          expect(back.key(), `${setup} ${EDGE_NAMES[e]} and back`).toBe(start);
          for (let i = 0; i < 4; i++) {
            expect(st.canMove(m), `${setup} ${EDGE_NAMES[e]} turn ${i + 1}`).toBe(true);
            st.apply(m);
          }
          expect(st.key(), `${setup} ${EDGE_NAMES[e]} x4`).toBe(start);
        }
  });

  it('never rest inside another piece, and four core turns always return, through random play', () => {
    const rnd = mulberry32(11);
    const moves = [
      ...[0, 1, 2, 3, 4, 5].flatMap((e) => [1, -1, 2].map((q) => coreMove(e, q))),
      ...[0, 1, 2, 3, 4, 5].flatMap((e) => [1, -1, 2].map((q) => edgeMove(e, q))),
    ];
    let cores = 0;
    for (let game = 0; game < 12; game++) {
      const st = DiscreteState.solved();
      for (let i = 0; i < 40; i++) {
        const legal = moves.filter((n) => st.canMove(n.move));
        if (!legal.length) break;
        const n = legal[Math.floor(rnd() * legal.length)];
        if (n.move.kind === 'core') {
          const t = st.clone();
          const start = t.key();
          for (let k = 0; k < 4; k++) t.apply(n.move);
          if (Math.abs(n.move.quarters) === 1) expect(t.key(), `${n.label} x4`).toBe(start);
        }
        st.apply(n.move);
        if (n.move.kind === 'core') {
          cores++;
          expect(restOverlaps(st), `after ${n.label}`).toBe(0);
        }
      }
    }
    expect(cores).toBeGreaterThan(30);
  }, 60000);
});
