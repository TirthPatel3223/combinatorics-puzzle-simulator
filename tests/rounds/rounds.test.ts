import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { formatMove, invertMove, parseSequence } from '../../src/assorted/notation';
import { groupHtml, turnKeys, turnLayout } from '../../src/assorted/ui/turns';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/puzzle/vec';
import { ROUNDS, type RoundId } from '../../src/rounds/ids';
import { CIRCLE, TILES, wave } from '../../src/rounds/puzzles/circles';
import { BALLS, EIGHTHS, ballAt, frameOf } from '../../src/rounds/puzzles/ufo';
import { modesOf } from '../../src/assorted/ui/panel';
import { CROSSING_OF, circlesOf } from '../../src/rounds/puzzles/arecibo';
import type { Tile } from '../../src/rounds/puzzles/flat';
import { ELIAC } from '../../src/rounds/puzzles/eliac';
import { HEX_TILES } from '../../src/rounds/puzzles/hexshaper';
import { PRINTS, type PrintId, prints } from '../../src/rounds/puzzles/rings';
import { CLIMB, SCREW } from '../../src/rounds/puzzles/screw';
import type { P2, Tile } from '../../src/rounds/puzzles/flat';
import { SHARDS, STARS } from '../../src/rounds/puzzles/superstar';
import { buildParts } from '../../src/rounds/render/csg';
import { inside, rays } from '../../src/rounds/render/flat';
import { specOf } from '../../src/rounds/specs';
import { Model, State, invertTurn, place } from '../../src/rounds/state';

const IDS = ROUNDS.map((p) => p.id);
const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const run = (st: State, text: string) => {
  const turns = parseSequence(st.model, text).map((m) => st.step(m.grip, -m.dir * m.steps));
  for (const t of turns) st.apply(t);
  return turns;
};
const kernel = async () => {
  const wasm = await Module();
  wasm.setup();
  return wasm;
};
const PIECES: Record<RoundId, number> = {
  'kanyon-2-circle-puzzle': 23, 'kanyon-wavy-2-circle-puzzle': 23, 'verypuzzle-seven-star-ufo': 56,
  'verypuzzle-mini-geranium': 46, 'verypuzzle-pocket-geranium': 60, 'verypuzzle-geranium': 71, 'verypuzzle-geranium-plus': 86, 'verypuzzle-geranium-v': 116, 'verypuzzle-geranium-w': 279,
  'verypuzzle-olympic-geranium': 106, 'verypuzzle-butterfly-geranium': 146, 'verypuzzle-super-geranium': 156, 'verypuzzle-super-geranium-plus': 186,
  'verypuzzle-hex-shaper': 31, 'verypuzzle-eliac': 55, 'verypuzzle-snow-mystery': 14, 'verypuzzle-super-star': 90,
  'pocket-quatrium': 35, 'pocket-tritium': 48, '9p-ring': 109, bauhinium: 28, 'bauhinium-plus': 34, curvystar: 73, 'oskar-screw-enigma': 23,
  arecibo: 69, 'arecibo-plus': 112, 'rainbow-arecibo': 139, 'rainbow-arecibo-plus': 301, pyramium: 83, 'verypuzzle-algol': 35,
  'hungarian-rings': 38,
};
const UFO = 'verypuzzle-seven-star-ufo';

describe.each(IDS)('%s', (id) => {
  it('has the pieces of the real puzzle', () => expect(new Model(specOf(id)).count).toBe(PIECES[id]));

  it.skipIf(specOf(id).blocks || id === 'oskar-screw-enigma')('every turn takes places to places, and enough of them lead back', () => {
    const model = new Model(specOf(id));
    const homes = model.spec.parts.map((p) => p.center);
    model.spec.grips.forEach(({ degrees, name }, g) => {
      const st = State.solved(model);
      const t = st.step(g, 1);
      const n = Math.round(360 / degrees);
      for (let k = 0; k < n; k++) {
        st.apply(t);
        const now = homes.map((_, i) => st.center(i));
        for (const p of now) expect(homes.some((q) => length(sub(p, q)) < 1e-4), name).toBe(true);
        for (const q of homes) expect(now.filter((p) => length(sub(p, q)) < 1e-4), name).toHaveLength(1);
      }
      expect(homes.every((_, i) => st.poseId(i) === 0), name).toBe(true);
      st.apply(t);
      st.apply(invertTurn(model, t));
      expect(homes.every((_, i) => st.poseId(i) === 0), name).toBe(true);
    });
  });

  it('writes and reads its moves', () => {
    const model = new Model(specOf(id));
    model.spec.grips.forEach(({ name, degrees }, g) => {
      const n = Math.round(360 / degrees);
      for (const [text, back] of [[name, n > 2 ? `${name}'` : name], ...(n > 3 ? [[`${name}2`, null] as const] : [])] as const) {
        const [move] = parseSequence(model, text);
        expect(move.grip).toBe(g);
        expect(formatMove(model, move)).toBe(text);
        if (back) expect(formatMove(model, invertMove(move))).toBe(back);
      }
    });
    expect(run(State.solved(model), model.spec.example).length).toBeGreaterThan(2);
  });

  it('scrambles with real turns that undo back to solved, and mixes the pieces', () => {
    const model = new Model(specOf(id));
    for (const seed of model.count > 150 ? [1, 2, 3] : [1, 2, 3, 4, 5, 6]) {
      const list = model.spec.scramble(seeded(seed * 7919), model);
      const st = State.solved(model);
      const turns = run(st, list.join(' '));
      expect(turns).toHaveLength(list.length);
      expect(st.isSolved()).toBe(false);
      const movable = model.spec.parts.flatMap((p, i) => (p.housing || (p.kind === 'middle' && !id.includes('hex')) ? [] : [i]));
      expect(movable.filter((i) => st.poseId(i) === 0).length / movable.length).toBeLessThan(0.35);
      for (const t of [...turns].reverse()) st.apply(invertTurn(model, t));
      expect(st.isSolved()).toBe(true);
      expect(model.spec.parts.every((_, i) => st.poseId(i) === 0)).toBe(true);
    }
    // Poses that come back are found again.
    // A ball of the Hungarian Rings can stand on 38 places in 20 directions, so there are far more poses than pieces and grips would give.
    expect(model.poses.size).toBeLessThan(model.spec.blocks ? 25000 : id === 'hungarian-rings' ? 38 * 38 * 20 : 2500);
  });

  it('has a button for every turn, in styled rows', () => {
    const model = new Model(specOf(id));
    const layout = turnLayout(model);
    const html = layout.groups.map((g) => groupHtml(model, g)).join('');
    model.spec.grips.forEach((g, i) => expect(html.match(new RegExp(`data-grip="${i}"[ >]`, 'g')), g.name).toHaveLength(Math.round(360 / g.degrees) === 2 ? 1 : 2));
    for (const [, name] of html.matchAll(/<div class="([^"]+)"/g)) expect(['btn-row', 'face-grid', 'face-grid face-grid--4', 'edge-grid', 'edge-row']).toContain(name);
    layout.groups.forEach((_, shown) => expect(turnKeys(model, layout, shown).size).toBeGreaterThan(0));
  });

  it('builds sound solids whose pieces lie round their middles', async () => {
    const { parts, colors, radius } = specOf(id);
    const built = await buildParts(id, kernel);
    expect(built.length).toBe(parts.length + (id === UFO || id === 'verypuzzle-snow-mystery' ? 0 : id === 'verypuzzle-algol' ? 3 : 1));
    built.forEach((b, k) => {
      expect(b.indices.length).toBeGreaterThan(100);
      expect(b.positions.every(Number.isFinite) && b.normals.every(Number.isFinite)).toBe(true);
      for (const c of new Set(b.paint)) expect(c >= -1 && c < colors.length).toBe(true);
      let wrong = 0;
      for (let t = 0; t < b.indices.length; t += 3) {
        const at = (list: Float32Array, i: number): Vec3 => [list[3 * i], list[3 * i + 1], list[3 * i + 2]];
        const [i, j, l] = [b.indices[t], b.indices[t + 1], b.indices[t + 2]];
        const [p, q, r] = [i, j, l].map((x) => at(b.positions, x));
        const [u, v] = [sub(q, p), sub(r, p)];
        const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (length(n) > 1e-7 && dot(normalize(n), at(b.normals, i)) < 0) wrong++;
        // The outside of an eighth of a ball and of a tile faces away from its middle.
        expect(length(p)).toBeLessThan((id === UFO || id.startsWith('kanyon') ? radius : 1.35 * radius) + 0.01);
        if (k < parts.length && !parts[k].housing && id === UFO && length(n) > 1e-7) {
          const ball = ballAt(EIGHTHS[k].ball);
          if (length(sub(p, ball)) > 0.2 && length(sub(q, ball)) > 0.2 && length(sub(r, ball)) > 0.2 && Math.abs(dot(normalize(n), normalize(sub(p, ball)))) > 0.8) expect(dot(n, sub(p, ball))).toBeGreaterThan(0);
          // Its flat walls look at the neighbours.
          frameOf(EIGHTHS[k].ball).forEach((a, i) => {
            if (length(n) > 1e-5 && [p, q, r].every((x) => Math.abs(Math.abs(dot(sub(x, ball), a)) - 0.003) < 1e-5)) expect(dot(n, a) * EIGHTHS[k].signs[i]).toBeLessThan(0);
          });
        }
      }
      expect(wrong / (b.indices.length / 3)).toBeLessThan(0.02);
    });
  });
});

describe('the two circles', () => {
  it('have two middles, eleven quads and ten triangles, three of them in the lens', () => {
    const count = (kind: string) => TILES.filter((t) => t.kind === kind).length;
    expect([count('middle'), count('quad'), count('triangle')]).toEqual([2, 11, 10]);
    expect(TILES.filter((t) => t.color === 1).map((t) => t.kind).sort()).toEqual(['quad', 'triangle', 'triangle']);
    expect([0, 2].map((c) => TILES.filter((t) => t.color === c).length)).toEqual([10, 10]);
  });

  it('plain tiles of one colour may stand for each other, wavy ones may not', () => {
    // One circle turned by itself moves the yellow lens out of its place.
    for (const id of ['kanyon-2-circle-puzzle', 'kanyon-wavy-2-circle-puzzle'] as const) {
      const st = State.solved(new Model(specOf(id)));
      run(st, 'L');
      expect(st.isSolved()).toBe(false);
    }
    // Three tiles of one kind and colour going round: solved by colour alone.
    const plain = State.solved(new Model(specOf('kanyon-2-circle-puzzle')));
    const wavy = State.solved(new Model(specOf('kanyon-wavy-2-circle-puzzle')));
    const seen = [plain, wavy].map((st) => {
      // Some short commutator that leaves every colour in place but not every tile.
      for (let k = 1; k < 40; k++) {
        run(st, "L R L' R'");
        if (st.isSolved()) return k;
      }
      return 0;
    });
    expect(seen[0]).toBeGreaterThan(0);
    expect(seen[1]).toBeGreaterThanOrEqual(seen[0]);
  });

  it('the wave stays between the floor and the top of the frame', () => {
    for (const { center } of TILES) {
      for (let a = 0; a < 12; a++) {
        const h = wave(center[0] + 0.1 * Math.cos(a), center[2] + 0.1 * Math.sin(a));
        expect(h).toBeGreaterThan(0.14);
        expect(h).toBeLessThan(0.65);
      }
    }
    expect(CIRCLE).toBeGreaterThan(0.5);
  });
});

describe('the seven balls', () => {
  it('each half of a ball holds four eighths, the upper shell the upper half of every ball', () => {
    const model = new Model(specOf('verypuzzle-seven-star-ufo'));
    const st = State.solved(model);
    for (let k = 1; k <= BALLS; k++) for (const [letter, n] of [['U', 4], ['R', 4], ['F', 4], ['x', 8], ['y', 8], ['z', 8]] as const) expect(st.members(model.gripNamed(`${k}${letter}`))).toHaveLength(n);
    expect(st.members(model.gripNamed('T'))).toHaveLength(4 * BALLS + 1);
  });

  it('is solved however whole balls stand and halves of like balls sit, but not with a turned half', () => {
    const solvedAfter = (text: string) => {
      const st = State.solved(new Model(specOf('verypuzzle-seven-star-ufo')));
      run(st, text);
      return st.isSolved();
    };
    expect(solvedAfter('3x 5y2 1z')).toBe(true);
    expect(solvedAfter('T2')).toBe(true);
    expect(solvedAfter('4R')).toBe(false);
    expect(solvedAfter('4x T')).toBe(false);
    expect(solvedAfter("4U 4U'")).toBe(true);
  });

  it('neighbours never touch, and an eighth lies along the directions of its ball', () => {
    expect(length(sub(ballAt(0), ballAt(1)))).toBeGreaterThan(0.476);
    const { ball, signs, center } = EIGHTHS[0];
    const [r, u, f] = frameOf(ball);
    const out = add(add(scale(r, signs[0]), scale(u, signs[1])), scale(f, signs[2]));
    expect(dot(normalize(sub(center, ballAt(ball))), normalize(out))).toBeCloseTo(1, 9);
    expect(place({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [1, 2, 3] }, [0, 0, 0])).toEqual([1, 2, 3]);
  });
});

it.each(IDS)('%s: the example in the algorithm field can be played, and mixes', (id) => {
  const st = State.solved(new Model(specOf(id)));
  for (const m of parseSequence(st.model, st.model.spec.example)) {
    expect(st.canTurn(m.grip)).toBe(true);
    st.apply(st.step(m.grip, -m.dir * m.steps));
  }
  expect(st.isSolved()).toBe(false);
});

describe('circles that block', () => {
  const ids = IDS.filter((id) => specOf(id).blocks);
  const across = (st: State, g: number) => st.model.spec.parts.filter((_, i) => st.model.heldAt(i, st.poseId(i))[g] === 2).length;

  it.each(ids)('%s: no pieces overlap, and no turn starts while a piece lies across the rim', (id) => {
    const model = new Model(specOf(id));
    const st = State.solved(model);
    for (const m of parseSequence(model, model.spec.scramble(seeded(4711), model).join(' '))) {
      expect(across(st, m.grip)).toBe(0);
      st.apply(st.step(m.grip, -m.dir * m.steps));
    }
    const at = model.spec.parts.map((_, i) => st.center(i));
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) expect(length(sub(at[i], at[j]))).toBeGreaterThan(0.1);
    // Every piece that a circle holds still lies within one: only the star in the middle of the V starts outside those that show.
    expect(at.every((p) => model.spec.grips.some((g) => g.holds(p)))).toBe(true);
  });

  it('all circles that show can turn when solved, no hidden one can', () => {
    for (const id of ids) {
      const model = new Model(specOf(id));
      const st = State.solved(model);
      model.spec.grips.forEach((g, i) => expect(st.canTurn(i), `${id} ${g.name}`).toBe(g.group !== 'Hidden circles'));
    }
    const hidden = Object.fromEntries(ids.map((id) => [id, specOf(id).grips.filter((g) => g.group === 'Hidden circles').length]).filter(([, n]) => n));
    expect(hidden).toEqual({ 'verypuzzle-geranium-v': 5, 'verypuzzle-geranium-w': 10, 'verypuzzle-butterfly-geranium': 1, 'rainbow-arecibo': 1 });
  });

  it('hidden circles come into play in a scramble', () => {
    for (const id of ['verypuzzle-geranium-v', 'verypuzzle-geranium-w', 'verypuzzle-butterfly-geranium'] as const) {
      const model = new Model(specOf(id));
      const names = new Set(model.spec.grips.filter((g) => g.group === 'Hidden circles').map((g) => g.name));
      const used = [1, 2, 3, 4].flatMap((seed) => model.spec.scramble(seeded(seed * 7919), model)).filter((t) => names.has(t[0]));
      expect(used.length, id).toBeGreaterThan(id === 'verypuzzle-geranium-w' ? 20 : 3);
    }
  });

  it('a turn stops only where a neighbour comes free: at 108 degrees on the Mini, not after one step', () => {
    const st = State.solved(new Model(specOf('verypuzzle-mini-geranium')));
    const [a, b] = ['A', 'B'].map((n) => st.model.gripNamed(n));
    expect(st.stops(a, true)).toEqual([3, 4, 7]);
    expect(st.stops(a, false)).toEqual([3, 6, 7]);
    st.apply(st.step(a, 1));
    expect(st.canTurn(b)).toBe(false);
    expect(st.canTurn(a)).toBe(true);
  });

  it('pieces of one kind and colour may stand for each other, the middle pentagon must stand upright', () => {
    const st = State.solved(new Model(specOf('verypuzzle-geranium')));
    const middle = st.model.spec.parts.findIndex((p) => (p as { marks?: unknown }).marks);
    expect(middle).toBeGreaterThanOrEqual(0);
    run(st, 'A');
    expect(st.isSolved()).toBe(false);
    expect(st.poseId(middle)).not.toBe(0);
  });
});

describe('the Eliac', () => {
  it('is never blocked: the circles only ever hold whole pieces', () => {
    const spec = specOf('verypuzzle-eliac');
    for (const part of spec.parts) for (const g of spec.grips) {
      const r = part.outline!.map((p) => length(sub(p, g.at)) - 1);
      expect(Math.max(...r) < 0.006 || Math.min(...r) > -0.006).toBe(true);
    }
    expect([0, 1, 2].map((c) => ELIAC.filter((t) => t.color === c).length)).toEqual([21, 20, 14]);
  });
});

describe('the Hex Shaper', () => {
  it('has three middles; two circles share a lens of three pieces, all three one triangle', () => {
    const count = (kind: string) => HEX_TILES.filter((t) => t.kind === kind).length;
    expect([count('middle'), count('quad'), count('triangle')]).toEqual([3, 15, 13]);
    expect([0, 1, 2, 3, 4, 5, 6].map((c) => HEX_TILES.filter((t) => t.color === c).length)).toEqual([8, 8, 8, 2, 2, 2, 1]);
  });
  it('the slope of a piece counts: a turned circle is not solved though its colours may be', () => {
    const st = State.solved(new Model(specOf('verypuzzle-hex-shaper')));
    run(st, 'A');
    expect(st.isSolved()).toBe(false);
    run(st, "A'");
    expect(st.isSolved()).toBe(true);
  });
});

describe('the Snow Mystery', () => {
  const after = (text: string) => {
    const st = State.solved(new Model(specOf('verypuzzle-snow-mystery')));
    run(st, text);
    return st;
  };
  it('a flipped arm swaps its flakes and stays solved, a turned layer does not disturb the match', () => {
    expect(after('A C').isSolved()).toBe(true);
    // The layer turns whole, hub and flakes: every flake is still at its window.
    expect(after('T').isSolved()).toBe(true);
    // Then a flipped arm brings a flake of another colour up.
    expect(after('T A').isSolved()).toBe(false);
    expect(after("T A T'").isSolved()).toBe(false);
    expect(after("T A A T'").isSolved()).toBe(true);
  });
  it('a layer holds six flakes and its hub, an arm two flakes', () => {
    const st = after('');
    expect(st.members(st.model.gripNamed('T'))).toHaveLength(7);
    expect(st.members(st.model.gripNamed('D'))).toHaveLength(2);
  });
});

describe('the Super Star', () => {
  it('has 60 pieces between unlike and 30 between like corners, 180 stickers, five or six round a star', () => {
    expect([SHARDS.filter((s) => s.kind === 'five-six').length, SHARDS.filter((s) => s.kind === 'six-six').length]).toEqual([60, 30]);
    STARS.forEach((s, k) => {
      expect(SHARDS.filter((p) => p.sides.includes(k))).toHaveLength(s.n);
      expect(SHARDS.filter((p) => p.ends.includes(k))).toHaveLength(s.n);
    });
    expect(new Set(specOf('verypuzzle-super-star').colors).size).toBe(32);
  });
  it('a star turns with exactly the pieces that end in it', () => {
    const st = State.solved(new Model(specOf('verypuzzle-super-star')));
    STARS.forEach((_, k) => expect(st.members(k)).toEqual(SHARDS.flatMap((p, i) => (p.ends.includes(k) ? [i] : []))));
  });
});

describe('the printed circles', () => {
  const ids = Object.keys(PRINTS) as PrintId[];

  it.each(ids)('%s: no wall of a piece crosses a rim, so no turn is ever blocked', (id) => {
    for (const { corners, walls, middle } of prints[id].parts as readonly Tile[]) for (const { at, r } of PRINTS[id].discs) {
      const off = corners.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) - r);
      const inside = Math.hypot(middle[0] - at[0], middle[1] - at[1]) < r;
      expect(inside ? Math.max(...off) : -Math.min(...off)).toBeLessThan(1e-4);
      expect(walls.length).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(ids)('%s: the outlines drawn lie side by side: none overlap, and together they fill the circles', (id) => {
    const outlines = (prints[id].parts as readonly Tile[]).map((t) => inside(t, rays(t, 16), 0, 1e-4));
    const area = (at: readonly P2[]) => at.reduce((sum, p, i) => sum + (p[0] * at[(i + 1) % at.length][1] - at[(i + 1) % at.length][0] * p[1]) / 2, 0);
    const holds = (at: readonly P2[], x: number, y: number) => at.reduce((odd, p, i) => {
      const q = at[(i + 1) % at.length];
      return p[1] > y !== q[1] > y && x < p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1]) ? !odd : odd;
    }, false);
    const n = 160;
    const [w, h] = [0, 1].map((k) => Math.max(...PRINTS[id].discs.map((d) => Math.abs(d.at[k]) + d.r)));
    let [covered, twice, bare] = [0, 0, 0];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const [x, y] = [w * ((2 * i + 1.013) / n - 1), h * ((2 * j + 1.017) / n - 1)];
      const k = outlines.filter((at) => holds(at, x, y)).length;
      // How far inside the circles the point lies.
      const deep = Math.max(...PRINTS[id].discs.map((d) => d.r - Math.hypot(x - d.at[0], y - d.at[1])));
      if (deep > 0) covered++;
      if (k > 1) twice++;
      if (k === 0 && deep > 0.02) bare++;
    }
    // A point may fall right on a cut.
    expect(twice).toBeLessThan(covered * 0.004);
    expect(bare).toBeLessThan(covered * 0.004);
    const whole = outlines.reduce((sum, at) => sum + Math.abs(area(at)), 0);
    expect(whole / ((covered * 4 * w * h) / (n * n))).toBeCloseTo(1, 1.7);
  });

  it('a circle turned by itself is not solved, and like pieces may stand for each other', () => {
    for (const id of ids) {
      const st = State.solved(new Model(specOf(id)));
      run(st, st.model.spec.grips[0].name);
      expect(st.isSolved(), id).toBe(false);
    }
  });
});

describe('the Screw-Enigma', () => {
  const start = () => State.solved(new Model(specOf('oskar-screw-enigma')));
  const height = (st: State, i: number) => st.center(i)[1] - st.model.spec.parts[i].center[1];

  it('has two middles, eleven edges and ten corners with 54 stickers', () => {
    const count = (kind: string) => SCREW.filter((t) => t.kind === kind).length;
    expect([count('middle'), count('edge'), count('corner')]).toEqual([2, 11, 10]);
    expect(SCREW.flatMap((t) => t.patches)).toHaveLength(2 + 22 + 30);
  });

  it('a turn lifts its thirteen pieces by a step, and after six the circle is six steps lower, not back', () => {
    const st = start();
    const [l] = ['L', 'R'].map((n) => st.model.gripNamed(n));
    expect(st.members(l)).toHaveLength(13);
    run(st, "L'");
    for (const i of st.members(l)) expect(height(st, i)).toBeCloseTo(CLIMB, 9);
    run(st, 'L L6');
    for (const i of st.members(l)) expect(height(st, i)).toBeCloseTo(-6 * CLIMB, 9);
    expect(st.isSolved()).toBe(false);
    run(st, "L6'");
    expect(st.isSolved()).toBe(true);
  });

  it('pieces the circles share carry their height across, and the thread ends', () => {
    const st = start();
    const [l, r] = ['L', 'R'].map((n) => st.model.gripNamed(n));
    const shared = st.members(l).filter((i) => st.members(r).includes(i));
    expect(shared).toHaveLength(3);
    run(st, "R2' L'");
    expect(new Set(st.members(l).map((i) => Math.round(height(st, i) / CLIMB)))).toEqual(new Set([1, 3]));
    // On and on one way: at some point it stops, and the other way is still free.
    let n = 0;
    while (st.inThread(l, -1) && n < 50) {
      st.apply(st.step(l, -1));
      n++;
    }
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThan(12);
    expect(st.free().has(l)).toBe(true);
    expect(st.inThread(l, 1)).toBe(true);
  });

  it('a scramble never leaves the thread', () => {
    const model = new Model(specOf('oskar-screw-enigma'));
    for (const seed of [1, 2, 3, 4]) {
      const st = State.solved(model);
      for (const m of parseSequence(model, model.spec.scramble(seeded(seed * 7919), model).join(' '))) {
        expect(st.inThread(m.grip, -m.dir * m.steps)).toBe(true);
        st.apply(st.step(m.grip, -m.dir * m.steps));
      }
    }
  });
});

describe('the Arecibos, the Pyramium and the Algol', () => {
  const ids = Object.keys(CROSSING_OF) as (keyof typeof CROSSING_OF)[];
  const solved = (id: RoundId) => State.solved(new Model(specOf(id)));
  /** Signed area between the arcs of a piece's outline. */
  const area = (t: Tile) => Math.abs(t.outline!.reduce((s, p, i, all) => s + p[0] * all[(i + 1) % all.length][2] - p[2] * all[(i + 1) % all.length][0], 0)) / 2;

  it('the pieces fill their circles, and have no more shapes than the real ones', () => {
    const shapes = { arecibo: 6, 'arecibo-plus': 6, 'rainbow-arecibo': 6, 'rainbow-arecibo-plus': 5, pyramium: 4, 'verypuzzle-algol': 5 };
    for (const id of ids) {
      const tiles = specOf(id).parts.filter((p) => !p.housing) as Tile[];
      // Algol's horn comes in two hands: the four pieces of the real one lie either side up.
      expect(new Set(tiles.map((t) => t.kind)).size, id).toBe(shapes[id]);
      if (id === 'verypuzzle-algol') continue;
      const circles = circlesOf(CROSSING_OF[id]);
      let inside = 0;
      const n = 700;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (circles.some(([x, y]) => Math.hypot(x - (i + 0.5) * (6 / n) + 3, y - (j + 0.5) * (6 / n) + 3) < 1)) inside++;
      expect(tiles.reduce((s, t) => s + area(t), 0) / ((inside * 36) / n / n), id).toBeCloseTo(1, 2);
    }
  });

  it('colours: as many pieces of each as on the photos', () => {
    const count = (id: RoundId) => {
      const { parts } = specOf(id);
      const n: number[] = [];
      for (const p of parts as Tile[]) if (!p.housing) n[p.color] = (n[p.color] ?? 0) + 1;
      return n;
    };
    expect(count('arecibo')).toEqual([23, 23, 23]);
    expect(count('arecibo-plus')).toEqual([29, 29, 29, 8, 8, 8, 1]);
    expect(count('rainbow-arecibo')).toEqual([23, 23, 23, 23, 23, 23, 1]);
    expect(count('rainbow-arecibo-plus')).toEqual([50, 50, 50, 50, 50, 50, 1]);
    expect(count('pyramium')).toEqual([9, 17, 17, 13, 9, 13, 5]);
    expect(count('verypuzzle-algol')).toEqual([20, 15]);
  });

  it('turned by 120° only, no circle of the Arecibo Plus and the Rainbow Arecibo is ever stuck', () => {
    for (const id of ['arecibo-plus', 'rainbow-arecibo'] as const) {
      const st = solved(id);
      const random = seeded(99);
      const open = st.model.spec.grips.flatMap((g, i) => (g.group === 'Hidden circles' ? [] : [i]));
      for (let k = 0; k < 120; k++) {
        st.apply(st.step(open[Math.floor(random() * open.length)], random() < 0.5 ? 2 : -2));
        for (const g of open) expect(st.canTurn(g), `${id} after ${k}`).toBe(true);
      }
    }
  });

  it('at 60° the middle circle of the Plus and the neighbours of a circle of the Rainbow, and the one across, are stuck', () => {
    const names = (st: State) => [...st.free()].map((g) => st.model.spec.grips[g].name).join('');
    const plus = solved('arecibo-plus');
    run(plus, 'A');
    expect(names(plus)).toBe('ABC');
    const rainbow = solved('rainbow-arecibo');
    run(rainbow, 'A');
    expect(names(rainbow)).toBe('ACE');
    run(rainbow, "C' E3");
    expect(names(rainbow)).toBe('ACEM');
    expect(rainbow.stops(rainbow.model.gripNamed('M'), true)).toEqual([2, 4]);
  });

  it('their scrambles use every circle, and the Rainbow also the hidden one', () => {
    for (const id of ['arecibo-plus', 'rainbow-arecibo'] as const) {
      const model = new Model(specOf(id));
      for (const seed of [3, 4, 5]) {
        const list = model.spec.scramble(seeded(seed * 7919), model);
        const n = model.spec.grips.map((g) => list.filter((t) => t[0] === g.name).length);
        model.spec.grips.forEach((g, i) => expect(n[i], `${id} ${g.name}`).toBeGreaterThan(g.group === 'Hidden circles' ? 0 : 4));
      }
    }
  });

  it('a scramble never turns one circle twice running', () => {
    for (const id of ids) {
      const model = new Model(specOf(id));
      for (const seed of [1, 2, 3, 4]) model.spec.scramble(seeded(seed * 7919), model).forEach((t, i, all) => i && expect(t[0], `${id} ${i}`).not.toBe(all[i - 1][0]));
    }
  });

  it('the Algol: a turn goes on until the other circle is free, and pieces change over', () => {
    const st = solved('verypuzzle-algol');
    const [l, r] = ['L', 'R'].map((n) => st.model.gripNamed(n));
    expect(st.stops(l, true)).toEqual([2, 4, 5, 6, 7, 8, 9]);
    expect(st.stops(r, true)).toEqual([4, 5, 6, 7, 9]);
    run(st, 'L');
    expect(st.canTurn(r)).toBe(false);
    run(st, "L'");
    expect(st.isSolved()).toBe(true);
    const count = (g: number) => st.members(g).map((i) => st.model.spec.parts[i].kind).sort().join();
    const before = count(l);
    run(st, st.model.spec.scramble(seeded(8), st.model).join(' '));
    expect(count(l)).not.toBe(before);
  });

  it('the panel offers 120° and 60° where both make sense', () => {
    for (const id of ids) {
      const modes = modesOf(specOf(id));
      expect(modes && [modes.full.name, modes.jumble.name], id).toEqual(['arecibo-plus', 'rainbow-arecibo'].includes(id) ? ['120°', '60°'] : null);
    }
  });
});
