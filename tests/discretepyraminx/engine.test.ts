import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { dot, length, sub } from '../../src/puzzle/vec';
import {
  CELL_HOME,
  CUBE_NORMAL,
  EDGES,
  EDGE_NAMES,
  FACE_NORMAL,
  HALVES,
  TIPS,
  TIP_POS,
  dirVec,
  faceCentre,
  halfShape,
  wingOutline,
  octantIndex,
  octantSigns,
} from '../../src/discretepyraminx/geometry';
import { type Notated, coreMove, describeMove, edgeMove, invertNotated, parseAlgorithm } from '../../src/discretepyraminx/notation';
import { layoutOf, outOfShape } from '../../src/discretepyraminx/bars';
import { generateScramble, lineUpMoves, pyramidMoves } from '../../src/discretepyraminx/scramble';
import { DiscreteState, type Move } from '../../src/discretepyraminx/state';

const play = (st: DiscreteState, ...ms: Notated[]) => ms.forEach((n) => st.apply(n.move));
const edge = (name: string) => EDGE_NAMES.indexOf(name);

/** Line up the four side faces of `axis` (legal bar turns only, planned around collisions) and return the moves. */
function lineUp(st: DiscreteState, axis: number): Notated[] {
  // (null when a bar is bent after a diagonal core turn: then nothing is lined up)
  const out = lineUpMoves(st, axis, mulberry32(axis + 1)) ?? [];
  for (const n of out) st.apply(n.move);
  return out;
}

describe('pieces', () => {
  it('has 12 distinct half edges whose two faces are the faces next to the edge', () => {
    expect(HALVES).toHaveLength(12);
    const seen = new Set(HALVES.map((h) => `${h.tip}${h.edge}`));
    expect(seen.size).toBe(12);
    for (const h of HALVES) {
      const e = EDGES[h.edge];
      // both faces contain both ends of the edge: the face opposite tip t contains every other tip
      for (const f of h.faces) {
        expect(f).not.toBe(e.a);
        expect(f).not.toBe(e.b);
      }
      expect(h.faces[0]).not.toBe(h.faces[1]);
    }
  });

  it('sits on the six cube faces, two halves each, pointing opposite ways along a diagonal', () => {
    const st = DiscreteState.solved();
    for (let f = 0; f < 6; f++) {
      const on = st.onFace(f);
      expect(on).toHaveLength(2);
      const [a, b] = on.map((id) => dirVec(f, st.halves[id].dir));
      expect(a[0] + b[0] + a[1] + b[1] + a[2] + b[2]).toBe(0);
      expect(a.filter((x) => x !== 0)).toHaveLength(2); // diagonal
      expect(dot(CUBE_NORMAL[f], a)).toBe(0);
    }
  });

  it('has the caps on the face centres: the octant of the face opposite tip k', () => {
    TIPS.forEach((t, k) => {
      const c = faceCentre(t);
      const o = octantIndex([Math.sign(c[0]), Math.sign(c[1]), Math.sign(c[2])]);
      expect(CELL_HOME[o]).toBe(k);
      expect(CELL_HOME[octantIndex(TIP_POS[t])]).toBe(4 + k);
    });
  });

  it('builds wings and blades on the tetrahedron faces, symmetric between the two halves of an edge', () => {
    for (const h of HALVES) {
      const s = halfShape(h.id);
      for (const w of s.wings) {
        const n = FACE_NORMAL[w.face];
        for (const p of [w.foot, w.mid, ...wingOutline(w)]) expect(dot(n, p)).toBeCloseTo(1 / Math.sqrt(3), 9); // on the face plane
        const poly = wingOutline(w);
        expect(poly.length).toBeGreaterThanOrEqual(3);
      }
      // The blade's tip is a tetrahedron tip and its mid is on the cube axis.
      expect(length(s.blade.tip)).toBeCloseTo(Math.sqrt(3), 9);
      expect(length(s.blade.mid)).toBeCloseTo(1, 9);
    }
    // wing foot is 0.38 of the face circumradius from the face centre
    const s = halfShape(0);
    const c = faceCentre(s.wings[0].face);
    expect(length(sub(s.wings[0].foot, c)) / (Math.sqrt(8) / Math.sqrt(3))).toBeCloseTo(0.38, 6);
  });
});

describe('moves', () => {
  it('starts solved, a pyramid; the core can turn, since every bar is diagonal and the planes pass between halves', () => {
    const st = DiscreteState.solved();
    expect(st.isSolved()).toBe(true);
    expect(st.isPyramid()).toBe(true);
    for (let axis = 0; axis < 3; axis++)
      for (const side of [1, -1] as const) expect(st.check({ kind: 'core', axis, side, quarters: 1 }).ok).toBe(true);
  });

  it('a bar lying across an axis locks that axis', () => {
    const st = DiscreteState.solved();
    st.apply(edgeMove(edge('UR'), 1).move); // the +y bar now lies along x or z
    const locked = [0, 2].filter((axis) => {
      const c = st.check({ kind: 'core', axis, side: 1, quarters: 1 });
      return !c.ok && c.reason === 'align' && c.blockers.every((id) => st.halves[id].face === EDGES[edge('UR')].face);
    });
    expect(locked).toHaveLength(1);
  });

  it("turns the core in the user's setup: the three bars of the face opposite L turned 90 degrees", () => {
    const st = DiscreteState.solved();
    for (const n of (parseAlgorithm('UF+ UF+ UR+ UR+ FR+ FR+') as { ok: true; moves: Notated[] }).moves) st.apply(n.move);
    for (let e = 0; e < 6; e++)
      for (const q of [1, -1, 2]) {
        const n = coreMove(e, q);
        expect(st.canMove(n.move), n.label).toBe(true);
        // and back again
        const after = st.clone();
        after.apply(n.move);
        expect(after.canMove(invertNotated(n).move), `${n.label} undone`).toBe(true);
        after.apply(invertNotated(n).move);
        expect(after.key()).toBe(st.key());
      }
  });

  it('turns any bar by 45 degree steps, and eight steps are a full turn', () => {
    const st = DiscreteState.solved();
    const n = edgeMove(edge('UF'), 1);
    for (let i = 0; i < 7; i++) {
      play(st, n);
      expect(st.isSolved()).toBe(false);
    }
    play(st, n);
    expect(st.isSolved()).toBe(true);
  });

  it('a half turn of a bar swaps its two halves and stays a pyramid', () => {
    const st = DiscreteState.solved();
    play(st, edgeMove(edge('UF'), 4));
    expect(st.isPyramid()).toBe(true);
    expect(st.isSolved()).toBe(false);
    expect(st.displaced()).toBe(2);
  });

  it('allows a core turn once the four side bars point along the axis, and the turn has order four', () => {
    for (let axis = 0; axis < 3; axis++)
      for (const side of [1, -1] as const) {
        const st = DiscreteState.solved();
        lineUp(st, axis);
        const m: Move = { kind: 'core', axis, side, quarters: 1 };
        expect(st.canMove(m)).toBe(true);
        const before = st.key();
        for (let i = 0; i < 4; i++) st.apply(m);
        expect(st.key()).toBe(before);
        st.apply(m);
        expect(st.key()).not.toBe(before);
        st.apply({ ...m, quarters: -1 });
        expect(st.key()).toBe(before);
      }
  });

  it('moves one half layer: four halves from the side faces trade faces, the rest stay', () => {
    const st = DiscreteState.solved();
    lineUp(st, 0);
    const before = st.halves.map((s) => s.face);
    st.apply({ kind: 'core', axis: 0, side: 1, quarters: 1 });
    const changed = st.halves.filter((s, i) => s.face !== before[i]).length;
    // side faces: four halves in the +x layer move to the next face; the two halves of the +x bar turn in place
    expect(changed).toBe(4);
    // every face still holds two halves
    for (let f = 0; f < 6; f++) expect(st.onFace(f)).toHaveLength(2);
    // and no core turn is possible straight after, in the other layer's other axes
    expect(st.canMove({ kind: 'core', axis: 1, side: 1, quarters: 1 })).toBe(false);
  });

  it('cells follow the half layer', () => {
    const st = DiscreteState.solved();
    lineUp(st, 2);
    const before = [...st.cells];
    st.apply({ kind: 'core', axis: 2, side: -1, quarters: 2 });
    for (let o = 0; o < 8; o++) {
      const s = octantSigns(o);
      const to = octantIndex(s[2] === -1 ? [-s[0], -s[1], s[2]] : s);
      expect(st.cells[to]).toBe(before[o]);
    }
  });

  it('the bar on the face of the turning layer goes with the layer; it is locked while the side bars are lined up', () => {
    const st = DiscreteState.solved();
    lineUp(st, 1);
    const m: Move = { kind: 'core', axis: 1, side: 1, quarters: 1 };
    const c = st.check(m);
    expect(c.ok).toBe(true);
    const onTop = st.onFace(EDGES[edge('UR')].face); // the +y face
    if (c.ok) for (const id of onTop) expect(c.halves).toContain(id);
    // the four lined-up blades stand past the +y face's bar, so it cannot turn either way
    for (const k of [1, -1]) expect(st.canMove(edgeMove(edge('UR'), k).move)).toBe(false);
  });

  it('keeps every half edge in its own slot through random legal play, and undoing returns to solved', () => {
    const rng = mulberry32(7);
    for (let run = 0; run < 12; run++) {
      const st = DiscreteState.solved();
      const done: Notated[] = [];
      for (let i = 0; i < 80; i++) {
        let n: Notated;
        if (rng() < 0.45) {
          n = edgeMove(Math.floor(rng() * 6), [1, -1, 2, -2, 4][Math.floor(rng() * 5)]);
          if (!st.canMove(n.move)) continue;
        } else {
          const axis = Math.floor(rng() * 3);
          if (rng() < 0.8) done.push(...lineUp(st, axis));
          n = coreMove(Math.floor(rng() * 6), [1, -1, 2][Math.floor(rng() * 3)]);
          if (!st.canMove(n.move)) continue;
        }
        st.apply(n.move);
        done.push(n);
        // twelve half edges in twelve different slots (a bar may be bent after a core turn from a diagonal pose)
        expect(new Set(st.halves.map((h) => h.face * 8 + h.dir)).size).toBe(12);
      }
      for (const n of done.reverse()) st.apply(invertNotated(n).move);
      expect(st.isSolved()).toBe(true);
    }
  }, 30000);
});

describe('notation', () => {
  it('round-trips every move name', () => {
    const labels: string[] = [];
    for (const name of EDGE_NAMES) for (const s of ['', "'", '2', '+', '-']) labels.push(name + s);
    for (const name of EDGE_NAMES) for (const s of ['', "'", '2']) labels.push('*' + name + s);
    for (const label of labels) {
      const p = parseAlgorithm(label);
      expect(p.ok).toBe(true);
      if (p.ok) {
        expect(p.moves[0].label).toBe(label);
        expect(describeMove(p.moves[0].move)).toBe(label);
      }
    }
  });

  it('turns clockwise seen from outside, and 90 degrees is two 45 degree steps', () => {
    const first = (text: string) => {
      const p = parseAlgorithm(text);
      if (!p.ok) throw new Error(p.error);
      return p.moves[0].move;
    };
    // UF is the +x face: clockwise seen from +x is a negative angle about +x.
    expect(first('UF')).toEqual({ kind: 'edge', face: 0, steps: -2 });
    // RL is the -x face: clockwise seen from -x is a positive angle about +x.
    expect(first('*RL')).toEqual({ kind: 'core', axis: 0, side: -1, quarters: 1 });
    expect(first('*UF')).toEqual({ kind: 'core', axis: 0, side: 1, quarters: -1 });
  });

  it('rejects nonsense with a message', () => {
    for (const bad of ['XY', 'UF3', '*UF+', 'FU']) {
      const p = parseAlgorithm(bad);
      expect(p.ok).toBe(false);
    }
  });
});

describe('scramble', () => {
  it('is a list of legal moves ending out of shape', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = generateScramble(mulberry32(seed));
      const st = DiscreteState.solved();
      for (const n of s.moves) {
        expect(st.canMove(n.move)).toBe(true);
        st.apply(n.move);
      }
      expect(st.key()).toBe(s.state.key());
      expect(outOfShape(layoutOf(st)!)).toBe(true);
      expect(st.isSolved()).toBe(false);
      expect(s.moves.filter((n) => n.label.startsWith('*')).length).toBe(9);
      expect(s.moves.length).toBeGreaterThan(20);
      expect(s.moves.length).toBeLessThan(110);
    }
  }, 30000);

  it('is the same for the same seed and can be reversed back to solved', () => {
    const a = generateScramble(mulberry32(5));
    const b = generateScramble(mulberry32(5));
    expect(a.moves.map((m) => m.label)).toEqual(b.moves.map((m) => m.label));
    const st = a.state.clone();
    for (const n of [...a.moves].reverse()) st.apply(invertNotated(n).move);
    expect(st.isSolved()).toBe(true);
  });

  it('scrambles the colours: after the pyramid shape is restored most half edges changed place', () => {
    const counts = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const { state } = generateScramble(mulberry32(seed));
      for (const n of pyramidMoves(state, mulberry32(seed))!) state.apply(n.move);
      expect(state.isPyramid()).toBe(true);
      return state.displaced();
    });
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(4);
  });
});
