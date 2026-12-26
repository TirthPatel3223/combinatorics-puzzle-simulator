import { describe, expect, it } from 'vitest';
import { SCRAMBLE_RECIPES, recipeFor } from '../../src/cuboids/algorithms';
import { CUBOID_CATALOG, getCuboidSpec } from '../../src/cuboids/catalog';
import { type Vec3, boxCenter } from '../../src/cuboids/geometry';
import { type CuboidModel, buildCuboidModel } from '../../src/cuboids/model';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/cuboids/notation';
import { symmetries, turnedTo } from '../../src/cuboids/recipeScramble';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { circlesTogether, intactOutline, keepsShape, outline } from '../../src/cuboids/shape';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const IDS = CUBOID_CATALOG.filter((c) => recipeFor(c.id)).map((c) => c.id);

function openTest(model: CuboidModel) {
  const home = CuboidState.solved(model);
  const can = (s: CuboidState, token: string, quarter: boolean) => s.checkMove(token, quarter ? 1 : 2).ok;
  const first = home.catalog.primary.filter((x) => can(home, x.token, x.quarterAllowed));
  return (s: CuboidState) => first.every((x) => can(s, x.token, x.quarterAllowed));
}

/**
 * Per puzzle: the most of its boxes that may be left in the solved outline, and of the contacts between them, on average. Each is
 * below what 500 random turns leave (docs/super-cuboids.md).
 */
const JUMBLED: Record<string, readonly [number, number]> = {
  '2x2x4-super': [0.45, 0.15],
  '3x3x5-super-i': [0.57, 0.3],
  '3x3x5-super-ii': [0.57, 0.35],
  '3x3x5-super-00': [0.57, 0.6],
  '3x3x5-super-01': [0.58, 0.65],
  '3x3x6-super': [0.35, 0.5],
  '3x3x5-super-cuboid': [0.4, 0.2],
  '3x3x4-super-icube': [0.3, 0.1],
  '3x3x5-super-semi': [0.41, 0.25],
  '3x3x5-super-l-cube': [0.43, 0.25],
  '3x3x5-super-t-cube': [0.56, 0.42],
  '3x3x5-super-trio': [0.56, 0.44],
  '3x3x5-super-crossoid': [0.7, 0.63],
  '3x3x5-super-temple': [0.86, 0.82],
  '4x4x6-super': [0.4, 0.3],
};

describe('scramble algorithms of the super cuboids', () => {
  it('cover the ten WitEdens, the eight of Calvin, the TomZ and the Cubic 3×3×4', () => {
    const want = CUBOID_CATALOG.filter((c) => c.family === 'super' || c.id === '3x3x4-cubic').map((c) => c.id);
    expect(IDS.slice().sort()).toEqual(want.sort());
    expect(IDS.filter((id) => recipeFor(id)!.finish === 'outline').sort()).toEqual(Object.keys(JUMBLED).sort());
    for (const id of IDS) expect(keepsShape(buildCuboidModel(getCuboidSpec(id))), id).toBe(recipeFor(id)!.finish !== 'outline');
  });

  it.each(Object.entries(SCRAMBLE_RECIPES))('%s: each one is legal, does something and leaves every layer free, from every side', (id, recipe) => {
    const model = buildCuboidModel(getCuboidSpec(id));
    const home = CuboidState.solved(model);
    const isOpen = openTest(model);
    const holds = symmetries(model);
    expect(holds.length).toBeGreaterThan(1);
    expect(new Set([...recipe.fine, ...recipe.wide]).size).toBe(recipe.fine.length + recipe.wide.length);
    const touched = new Set<number>();
    for (const text of [...recipe.fine, ...recipe.wide]) {
      const p = parseAlgorithm(text, home.catalog);
      if (!p.ok) throw new Error(`${text}: ${p.error}`);
      expect(formatSequence(p.moves)).toBe(text);
      for (const g of holds) {
        const moves = turnedTo(p.moves, g, home.catalog);
        expect(moves, `${text} from side ${g}`).not.toBeNull();
        const s = home.clone().applyAll(moves!, true);
        expect(isOpen(s), `${text} from side ${g}`).toBe(true);
        if (!recipe.anyShape) expect(s.isCuboidShape(), `${text} from side ${g}`).toBe(true);
        const moved = s.boxes.flatMap((b, i) => (s.ori[i] !== 0 || String(b) !== String(model.pieces[i].homeBox) ? [i] : []));
        expect(moved.length, text).toBeGreaterThan(0);
        for (const i of moved) touched.add(i);
        if (g === 0 && recipe.fine.includes(text)) expect(moved.length, `${text} is a fine one`).toBeLessThan(model.pieces.length * 0.4);
        expect(s.applyAll(moves!.slice().reverse().map(invertMove), true).isSolved()).toBe(true);
      }
    }
    // The rest are middle pieces, and circle pieces that only change ends while the puzzle is out of shape.
    expect(touched.size / model.pieces.length, id).toBeGreaterThan(0.75);
  });
});

describe('scrambles of the super cuboids', () => {
  const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  it.each(IDS)('%s: algorithms from solved, then the last stage, all of it listed', (id) => {
    const model = buildCuboidModel(getCuboidSpec(id));
    const recipe = recipeFor(id)!;
    const isOpen = openTest(model);
    const homes = model.pieces.map((p) => boxCenter(p.homeBox));
    const near = homes.flatMap((a, i) => homes.flatMap((b, j) => (j > i && dist(a, b) < 2.3 ? [[i, j, dist(a, b)]] : [])));
    const N = 12;
    const used = new Map<string, number>();
    let [kept, home, whole, touching, circles] = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= N; seed++) {
      const { moves, text, lastStage } = generateDetailedScramble(model, mulberry32(seed * 31));
      const listed = parseAlgorithm(text, CuboidState.solved(model).catalog);
      expect(listed.ok && listed.moves).toEqual(moves);
      expect(moves.length).toBeLessThan(200);
      // No layer turns twice running.
      for (let i = 1; i < moves.length; i++) expect(moves[i].token).not.toBe(moves[i - 1].token);
      for (const m of moves) used.set(m.token, (used.get(m.token) ?? 0) + 1);
      const s = CuboidState.solved(model).applyAll(moves.slice(0, lastStage), true);
      expect(isOpen(s) && (recipe.anyShape || s.isCuboidShape()), 'open before the last stage').toBe(true);
      const before = intactOutline(s);
      s.applyAll(moves.slice(lastStage), true);
      expect(s.hasOverlaps()).toBe(false);
      expect(moves.length - lastStage!).toBeGreaterThanOrEqual(12);
      if (recipe.finish === 'outline') {
        expect(intactOutline(s)).toBeLessThan(before);
        expect(s.isCuboidShape()).toBe(false);
      }
      const o = outline(s);
      whole += o.whole / N;
      touching += o.touching / N;
      circles += circlesTogether(s) / N;
      for (const [i, j, d] of near) if (s.ori[i] === s.ori[j] && Math.abs(dist(boxCenter(s.boxes[i]), boxCenter(s.boxes[j])) - d) < 1e-6) kept++;
      s.boxes.forEach((b, i) => s.ori[i] === 0 && String(b) === String(model.pieces[i].homeBox) && home++);
    }
    for (const slice of CuboidState.solved(model).catalog.primary) {
      expect((used.get(slice.token) ?? 0) / N, `${slice.token} per scramble`).toBeGreaterThan(1);
    }
    // As mixed as 700 random turns leave it. The circles that stay with the core keep some puzzles' centres where they are.
    expect(kept / N / Math.max(1, near.length)).toBeLessThan(0.21);
    expect(home / N / model.pieces.length).toBeLessThan(0.28);
    if (recipe.finish === 'outline') {
      expect(whole, 'left in the outline').toBeLessThanOrEqual(JUMBLED[id][0]);
      expect(touching, 'side by side').toBeLessThanOrEqual(JUMBLED[id][1]);
    }
    if (recipe.finish === 'circles') expect(circles, 'solved is 0.5, spread evenly 0.167').toBeLessThan(0.19);
  });
});
