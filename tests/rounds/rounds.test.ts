import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { formatMove, invertMove, parseSequence } from '../../src/assorted/notation';
import { groupHtml, turnKeys, turnLayout } from '../../src/assorted/ui/turns';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/puzzle/vec';
import { ROUNDS, type RoundId } from '../../src/rounds/ids';
import { CIRCLE, TILES, wave } from '../../src/rounds/puzzles/circles';
import { BALLS, EIGHTHS, ballAt, frameOf } from '../../src/rounds/puzzles/ufo';
import { buildParts } from '../../src/rounds/render/csg';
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
const PIECES: Record<RoundId, number> = { 'kanyon-2-circle-puzzle': 23, 'kanyon-wavy-2-circle-puzzle': 23, 'verypuzzle-seven-star-ufo': 56 };

describe.each(IDS)('%s', (id) => {
  it('has the pieces of the real puzzle', () => expect(new Model(specOf(id)).count).toBe(PIECES[id]));

  it('every turn takes places to places, and enough of them lead back', () => {
    const model = new Model(specOf(id));
    const homes = model.spec.parts.map((p) => p.center);
    model.spec.grips.forEach(({ degrees, name }, g) => {
      const st = State.solved(model);
      const t = st.step(g, 1);
      const n = Math.round(360 / degrees);
      for (let k = 0; k < n; k++) {
        st.apply(t);
        const now = homes.map((_, i) => st.center(i));
        for (const p of now) expect(homes.some((q) => length(sub(p, q)) < 1e-6), name).toBe(true);
        for (const q of homes) expect(now.filter((p) => length(sub(p, q)) < 1e-6), name).toHaveLength(1);
      }
      expect(homes.every((_, i) => st.poseId(i) === 0), name).toBe(true);
      st.apply(t);
      st.apply(invertTurn(model, t));
      expect(homes.every((_, i) => st.poseId(i) === 0), name).toBe(true);
    });
  });

  it('writes and reads its moves', () => {
    const model = new Model(specOf(id));
    model.spec.grips.forEach(({ name }, g) => {
      for (const [text, back] of [[name, `${name}'`], [`${name}2`, null]] as const) {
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
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const list = model.spec.scramble(seeded(seed * 7919));
      const st = State.solved(model);
      const turns = run(st, list.join(' '));
      expect(turns).toHaveLength(list.length);
      expect(st.isSolved()).toBe(false);
      const movable = model.spec.parts.flatMap((p, i) => (p.housing || p.kind === 'middle' ? [] : [i]));
      expect(movable.filter((i) => st.poseId(i) === 0).length / movable.length).toBeLessThan(0.35);
      for (const t of [...turns].reverse()) st.apply(invertTurn(model, t));
      expect(st.isSolved()).toBe(true);
      expect(model.spec.parts.every((_, i) => st.poseId(i) === 0)).toBe(true);
    }
    // Poses that come back are found again.
    expect(model.poses.size).toBeLessThan(2500);
  });

  it('has a button for every turn, in styled rows', () => {
    const model = new Model(specOf(id));
    const layout = turnLayout(model);
    const html = layout.groups.map((g) => groupHtml(model, g)).join('');
    model.spec.grips.forEach((g, i) => expect(html.match(new RegExp(`data-grip="${i}"[ >]`, 'g')), g.name).toHaveLength(2));
    for (const [, name] of html.matchAll(/<div class="([^"]+)"/g)) expect(['btn-row', 'face-grid', 'face-grid face-grid--4']).toContain(name);
    layout.groups.forEach((_, shown) => expect(turnKeys(model, layout, shown).size).toBeGreaterThan(0));
  });

  it('builds sound solids whose pieces lie round their middles', async () => {
    const { parts, colors, radius } = specOf(id);
    const built = await buildParts(id, kernel);
    expect(built.length).toBe(parts.length + (id.startsWith('kanyon') ? 1 : 0));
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
        expect(length(p)).toBeLessThan(radius + 0.01);
        if (k < parts.length && !parts[k].housing && id.startsWith('very') && length(n) > 1e-7) {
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
