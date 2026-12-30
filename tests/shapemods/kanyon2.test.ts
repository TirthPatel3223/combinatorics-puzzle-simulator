import { describe, expect, it } from 'vitest';
import type { ShapeModId } from '../../src/shapemods/ids';
import { ORDERS, PARITY, SQUARE_SHAPE, joined, mixCircle, mixConstrained, play, shapeMap, solvedCircles, stretches, wayTo } from '../../src/shapemods/mixing';
import { type Piece, Model, modelOf } from '../../src/shapemods/model';
import { formatTurn, parseTurns } from '../../src/shapemods/notation';
import { mulberry32, nextCut, scramble } from '../../src/shapemods/scramble';
import { specOf } from '../../src/shapemods/specs';
import { SQ1, squareCuts } from '../../src/shapemods/squareParts';
import { State, type Turn } from '../../src/shapemods/state';
import { cylinder } from '../../src/shapemods/surface';
import { mat3Vec } from '../../src/puzzle/vec';

const at = (id: ShapeModId, alg = '') => {
  const model = modelOf(specOf(id));
  const state = State.solved(model);
  const run = (text: string) => {
    for (const t of parseTurns(model, text)) expect(state.apply(t), `${formatTurn(model, t)} in ${text}`).toBe(true);
  };
  run(alg);
  return { model, state, run };
};
const CONSTRAINED = 'kanyon-2x2-constrained-square-1';
const CIRCLE = 'kanyon-bandaged-circle-square-1';
/** The colours of the body a piece shows: 0 green, 1 blue, 2 yellow or black, 3 white, 4 red, 5 orange. */
const shows = (p: Piece) => p.faces.join('');
const azimuth = ([x, , z]: readonly number[]) => (Math.round((Math.atan2(-z, x) * 180) / Math.PI) + 360) % 360;
/** Pieces that do not lie where they do in the solved puzzle, looks aside. */
const moved = (model: Model, state: State) => model.pieces.filter((p, i) => Math.hypot(...mat3Vec(state.matrix(i), p.center).map((x, k) => x - p.center[k])) > 0.05);

describe('Kanyon 2x2 Constrained Square-1', () => {
  it('frees the slice when the wide corners are half a step out of line', () => {
    const { model, state, run } = at(CONSTRAINED);
    const [d, slice] = [model.gripNamed('D'), model.gripNamed('/')];
    expect(state.canTurn(slice)).toBe(false);
    expect(state.blockers(slice).map((i) => model.pieces[i].faces.includes(3))).toEqual([true, true]);
    expect([nextCut(state, d, false), nextCut(state, d, true)]).toEqual([5, -1]);
    run('(0,-0.5)');
    expect(state.canTurn(slice)).toBe(true);
    run('/ (0,1)');
    expect(state.canTurn(slice)).toBe(false);
  });

  it('keeps its shape in the algorithms of the scramble, and the pieces change places', () => {
    for (const alg of ORDERS) {
      const { model, state } = at(CONSTRAINED, alg);
      // An odd number of slices leaves half of the middle layer turned over.
      expect(state.inShape(), alg).toBe(alg.split('/').length % 2 === 1);
      expect(state.canTurn(model.gripNamed('/')), alg).toBe(false);
      expect(state.isSolved(), alg).toBe(false);
      expect(moved(model, state).length, alg).toBeGreaterThan(4);
    }
  });

  it('swaps two edges with the long algorithm, and nothing else', () => {
    const { model, state, run } = at(CONSTRAINED, PARITY);
    const two = moved(model, state).map(shows);
    expect([two.length, ...two.map((s) => s.length)]).toEqual([2, 2, 2]);
    expect(state.inShape()).toBe(true);
    expect(stretches(PARITY).filter((s) => s.slice)).toHaveLength(20);
    run(PARITY);
    expect(state.isSolved()).toBe(true);
  });

  it('knows every shape and the way there', () => {
    const map = shapeMap();
    expect(map.size).toBe(4740);
    expect(Math.max(...map.values())).toBe(14);
    const rng = mulberry32(3);
    const { model } = at(CONSTRAINED);
    for (const shape of [SQUARE_SHAPE, ...[...map.keys()].filter((_, i) => i % 400 === 7)]) {
      const way = joined([{ x: 0, y: -0.5, slice: false }, ...wayTo(shape, rng)]);
      expect(way.filter((s) => s.slice)).toHaveLength(map.get(shape)!);
      const state = State.solved(model);
      const play1 = (name: string, steps: number) => expect(!steps || state.apply({ grip: model.gripNamed(name), steps })).toBe(true);
      for (const s of way) {
        play1('U', 2 * s.x);
        play1('D', 2 * s.y);
        if (s.slice) play1('/', 1);
      }
      expect(state.canTurn(model.gripNamed('/'))).toBe(true);
    }
  });

  it('scrambles with half the pieces of every kind above, at last in any shape', () => {
    let [slices, longest] = [0, 0];
    const rng = mulberry32(11);
    for (let i = 0; i < 400; i++) {
      const s = mixConstrained(rng);
      const n = s.filter((t) => t.slice).length;
      slices += n / 400;
      longest = Math.max(longest, n);
    }
    expect(slices).toBeGreaterThan(30);
    expect(slices).toBeLessThan(45);
    expect(longest).toBeLessThanOrEqual(6 * 4 + 20 + 14);
  });
});

describe('Kanyon Bandaged Circle Square-1', () => {
  it('has a circle in each layer that one corner is fused to', () => {
    const { model, state } = at(CIRCLE);
    const wedges = model.pieces.filter((p) => p.faces.length === 1);
    expect(wedges.map(shows).sort()).toEqual([...Array<string>(7).fill('2'), ...Array<string>(7).fill('3')]);
    // Blue and red, above and below.
    for (const name of ['u', 'd']) {
      const holding = state.blockers(model.gripNamed(name));
      expect(holding.map((i) => shows(model.pieces[i]))).toEqual([name === 'u' ? '124' : '134']);
    }
  });

  it('frees a circle once both fused corners lie in the other layer', () => {
    const { model, state, run } = at(CIRCLE, '(6,0) /');
    const [u, d, slice] = ['u', 'd', '/'].map((n) => model.gripNamed(n));
    expect([state.canTurn(u), state.canTurn(d), state.canTurn(slice)]).toEqual([true, false, true]);
    expect(state.members(u)).toHaveLength(8);
    // The circle has to be in line as well, and a step takes some of the slices away.
    run('u2');
    expect(state.canTurn(slice)).toBe(false);
    run("u2' (6,0) / (6,0)");
    expect(state.key()).not.toBe('');
    expect(state.canTurn(u)).toBe(false);
  });

  /** The colours of the circle on the top side, by the azimuth of each wedge's middle, and whether the ring is solved. */
  const circle = (model: Model, state: State) =>
    model.pieces
      .flatMap((p, i) => {
        const q = mat3Vec(state.matrix(i), p.center);
        return p.faces.length === 1 && q[1] > 0.3 ? [[azimuth(q), shows(p)] as const] : [];
      })
      .sort((a, b) => a[0] - b[0]);
  const ringSolved = (model: Model, state: State) => moved(model, state).every((p) => p.faces.length === 1);

  it('gives the state of the maker’s video: one white edge in the black circle, a step off', () => {
    const { model, state } = at(CIRCLE);
    const rounds = [];
    for (const x of [-5, -3, -2, 0, 1, 3, 4, 6]) {
      for (const y of [-6, -4, -3, -1, 0, 2, 3, 5]) {
        for (const c of ['u', 'd']) {
          for (let k = -5; k <= 6; k++) {
            const s = state.clone();
            const [spin, slice] = [model.gripNamed(c), { grip: model.gripNamed('/'), steps: 1 }];
            const [a, b]: Turn[] = [{ grip: model.gripNamed('U'), steps: x }, { grip: model.gripNamed('D'), steps: y }];
            if (![a, b, slice].every((t) => s.apply(t)) || !k || !s.canTurn(spin)) continue;
            if (![{ grip: spin, steps: k }, slice, { ...a, steps: -x }, { ...b, steps: -y }].every((t) => s.apply(t))) continue;
            rounds.push(s);
          }
        }
      }
    }
    expect(rounds.length).toBeGreaterThan(40);
    expect(rounds.every((s) => ringSolved(model, s))).toBe(true);
    const seen = rounds.map((s) => circle(model, s).map(([a, c]) => `${15 * Math.round(a / 15)}${c === '3' ? 'w' : ''}`).join(' '));
    // 1:45 in the video, read off the frame: edges at 0, 30 (white), 120 and 270 degrees, corners at 75, 165 and 315.
    expect(seen).toContain('0 30w 75 120 165 270 315');
  });

  it('gives the shop’s second photo: half the circle from the other side, and the rest solved', () => {
    const { model, state } = at(CIRCLE);
    const found = [];
    for (const [x, y] of [[6, 0], [0, 6], [-3, 3], [3, -3]]) {
      const s = state.clone();
      const go = (text: string) => parseTurns(model, text).every((t) => s.apply(t));
      if (!go(`(${x},${y}) /`)) continue;
      for (const c of ['u6', 'd6']) {
        const r = s.clone();
        if ([...parseTurns(model, c), ...parseTurns(model, `/ (${-x},${-y})`)].every((t) => r.apply(t))) found.push(r);
      }
    }
    expect(found.length).toBeGreaterThan(0);
    for (const s of found) {
      expect(ringSolved(model, s)).toBe(true);
      expect(s.isSolved()).toBe(false);
      const wedges = model.pieces.map((p, i) => ({ p, y: mat3Vec(s.matrix(i), p.center)[1] })).filter(({ p }) => p.faces.length === 1);
      const away = wedges.filter(({ p, y }) => (y > 0) !== (p.faces[0] === 2));
      expect(away.length).toBe(8);
    }
  });

  it('is not solved while a circle is a step off, though every colour is right', () => {
    const model = new Model({ ...specOf(CIRCLE), id: 'circle-loose', cuts: [...squareCuts(0.345, SQ1, 75), { s: cylinder([0, 0, 0], [0, 1, 0], specOf(CIRCLE).circle!), within: [[0, 1]] }] });
    const state = State.solved(model);
    const u = model.gripNamed('u');
    const solved = [1, 2, 3].map((n) => state.apply({ grip: u, steps: 1 }) && n && state.isSolved());
    // Without the fused corner the circle turns, and is in place again after a quarter.
    expect(solved).toEqual([false, false, true]);
  });

  it('is modelled the same way by the scrambler', () => {
    const model = modelOf(specOf(CIRCLE));
    for (let seed = 1; seed <= 6; seed++) {
      let plain = solvedCircles();
      for (const s of mixCircle(mulberry32(seed))) plain = play(plain, s)!;
      const state = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      turns.forEach((t) => expect(state.apply(t)).toBe(true));
      expect(turns.filter((t) => 'ud'.includes(model.spec.grips[t.grip].name)).length).toBeGreaterThanOrEqual(8);
      const above = model.pieces.filter((p, i) => p.sides[0] === 1 && mat3Vec(state.matrix(i), p.center)[1] > 0.3);
      const same = [0, 1].reduce((n, k) => n + new Set([...(k ? plain.circles : plain.rings)[0]].filter((v) => v < 8 && !(k && v === 6))).size, 0);
      expect(above.length).toBe(same);
    }
  });
});
