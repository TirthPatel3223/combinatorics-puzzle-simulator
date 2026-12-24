import { describe, expect, it } from 'vitest';
import { CUBOID_CATALOG, getCuboidSpec } from '../../src/cuboids/catalog';
import { type Vec3, rotateFace, rotateVec } from '../../src/cuboids/geometry';
import { buildCuboidModel } from '../../src/cuboids/model';
import { formatSequence, invertMove, parseAlgorithm } from '../../src/cuboids/notation';
import { cubeOutline, cubeShape } from '../../src/cuboids/proportions';
import { pieceKinds } from '../../src/cuboids/render/bigCube';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const BIG = Array.from({ length: 12 }, (_, i) => i + 10);
const cube = (n: number) => buildCuboidModel(getCuboidSpec(`${n}x${n}x${n}`));

describe('the cubes from 10×10×10 to 21×21×21', () => {
  it('are all in the catalog, in order', () => {
    expect(CUBOID_CATALOG.filter((c) => c.shape).map((c) => c.id)).toEqual(BIG.map((n) => `${n}x${n}x${n}`));
  });

  it.each(BIG)('%i: pieces, stickers, slices and turns', (n) => {
    const model = cube(n);
    expect(model.pieces.length).toBe(n ** 3 - (n - 2) ** 3);
    expect(model.totalStickers).toBe(6 * n * n);
    const st = CuboidState.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.hasOverlaps()).toBe(false);
    // Every cut can be turned from the nearer side, the middle one of an even cube from both.
    const deep = Math.floor(n / 2);
    expect(st.catalog.primary.length).toBe(6 * deep);
    for (const s of st.catalog.primary) {
      const t = CuboidState.solved(model).apply({ token: s.token, amount: 1 });
      expect(t.isSolved(), s.token).toBe(false);
      expect(t.isCuboidShape(), s.token).toBe(true);
      t.apply({ token: s.token, amount: 1 }).apply({ token: s.token, amount: 2 });
      expect(t.ori.every((o) => o === 0), s.token).toBe(true);
    }
    const alg = parseAlgorithm(model.spec.exampleAlg!, st.catalog);
    expect(alg.ok && CuboidState.solved(model).applyAll(alg.moves).isCuboidShape()).toBe(true);
  });

  it.each(BIG)('%i: a scramble is repeatable, reads back, mixes every kind of piece and undoes', (n) => {
    const model = cube(n);
    const { moves, text } = generateDetailedScramble(model, mulberry32(n));
    expect(formatSequence(generateDetailedScramble(model, mulberry32(n)).moves)).toBe(formatSequence(moves));
    const st = CuboidState.solved(model).applyAll(moves);
    const read = parseAlgorithm(text, st.catalog);
    expect(read.ok && CuboidState.solved(model).applyAll(read.moves).boxes).toEqual(st.boxes);
    expect(st.hasOverlaps()).toBe(false);

    const turned = (p: number) => st.ori[p] !== 0 || st.boxes[p].some((x, i) => x !== model.pieces[p].homeBox[i]);
    for (const kind of pieceKinds(model)) {
      // The middle piece of a face can come back to it by chance, and so can one or two others.
      if (kind.pieces.length > 6) expect(kind.pieces.filter(turned).length).toBeGreaterThan(kind.pieces.length / 2);
    }
    // One centre piece in six is on its own face when they are mixed.
    const centres = model.pieces.filter((p) => p.stickers.length === 1);
    const home = centres.filter((p) => {
      const face = p.stickers[0].face;
      return rotateFace(st.ori[p.id], face) === face;
    });
    expect(home.length / centres.length).toBeGreaterThan(0.09);
    expect(home.length / centres.length).toBeLessThan(0.27);
    // Hardly any two neighbours of a face are still side by side.
    const at = new Map(model.pieces.map((p) => [p.gridIdx.join(), p.id]));
    let pairs = 0;
    let together = 0;
    for (const p of centres) {
      for (const step of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
        const q = at.get(p.gridIdx.map((x, i) => x + step[i]).join());
        if (q === undefined || model.pieces[q].stickers[0].face !== p.stickers[0].face || model.pieces[q].stickers.length > 1) continue;
        pairs++;
        if (st.ori[p.id] === st.ori[q]) together += rotateVec(st.ori[q], model.pieces[q].homeCenter).join() === [0, 1, 2].map((i) => (st.boxes[q][2 * i] + st.boxes[q][2 * i + 1]) / 2).join() ? 1 : 0;
      }
    }
    expect(together / pairs).toBeLessThan(0.12);
    expect(st.applyAll(moves.slice().reverse().map(invertMove)).isSolved()).toBe(true);
  });
});

describe('the outline of the big cubes', () => {
  it('has a corner that stays on when a face is turned 45°', () => {
    for (const n of BIG) expect(Math.SQRT2 * (n / 2 - 1)).toBeLessThan(n / 2 - 1 + cubeShape(n).outer);
  });

  it.each([13, 16, 17, 20, 21])('%i: is the same all round, leaves every cut flat, and ends on the faces it should', (n) => {
    const { outer, pillow, round } = cubeShape(n);
    const cut = n / 2 - 1;
    const half = cut + outer;
    const o = cubeOutline(half, cut, pillow, round);
    const rng = mulberry32(n);
    const some = () => (2 * rng() - 1) * half;
    const near = (a: readonly number[], b: readonly number[], d = 1e-9) => a.forEach((x, i) => expect(Math.abs(x - b[i])).toBeLessThan(d));
    for (let k = 0; k < 300; k++) {
      const p: Vec3 = [some(), some(), some()];
      const q = o.at(p);
      const g = Math.floor(rng() * 24);
      near(o.at(rotateVec(g, p)), rotateVec(g, q));
      p.forEach((x, i) => {
        // Inside a layer nothing changes sides: between the cuts it stays where it is, beyond them it stays beyond.
        if (Math.abs(x) <= cut) expect(q[i]).toBeCloseTo(x, 9);
        else expect(Math.abs(q[i])).toBeGreaterThan(cut);
        const on = [...p] as [number, number, number];
        on[i] = cut;
        expect(o.at(on)[i]).toBeCloseTo(cut, 9);
      });
    }
    near(o.at([0, 0, half]), [0, 0, half]);
    if (pillow < 1) {
      // Every face is one sphere, up to the edges and the corners.
      const corner = pillow * half;
      near(o.at([half, half, half]), [corner, corner, corner]);
      const d = (3 * corner ** 2 - half ** 2) / (2 * (half - corner));
      for (let k = 0; k < 200; k++) {
        const [x, y, z] = o.at([some(), some(), half]);
        expect(Math.hypot(x, y, z + d)).toBeCloseTo(half + d, 8);
        const [, , a, b, c] = [0, 0, ...o.normal([x / 2, y / 2, half], [0, 0, 1])];
        expect(Math.hypot(a, b, c)).toBeCloseTo(1, 9);
        expect(c).toBeGreaterThan(0.7);
      }
    } else {
      // The corner is a ball.
      for (let k = 0; k < 100; k++) {
        const p: Vec3 = [half, half - round * rng(), half - round * rng()];
        expect(Math.hypot(...o.at(p).map((x) => x - (half - round)))).toBeCloseTo(round, 8);
      }
    }
  });
});
