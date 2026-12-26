import { beforeAll, describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { createNotation } from '../../src/sunfamily/notation';
import { SHAPES, shapeKind } from '../../src/sunfamily/pieces';
import { measure } from '../../src/sunfamily/mixing';
import { scramble } from '../../src/sunfamily/scramble';
import { loadSpec } from '../../src/sunfamily/specs';
import { type Model, type Move, SunState, createModel, invertMove } from '../../src/sunfamily/state';

let model: Model;
let notation: ReturnType<typeof createNotation>;
beforeAll(async () => {
  model = createModel(await loadSpec('cullinan'));
  notation = createNotation(model.spec.faces.map((f) => f.name));
});

const play = (text: string, state = SunState.solved(model)): SunState => {
  for (const m of notation.parseSequence(text)) if (!state.apply(m)) throw new Error(`${notation.formatMove(m)} is blocked`);
  return state;
};
/** Pieces away from home, by kind. */
const moved = (s: SunState): Record<string, number> => {
  const out: Record<string, number> = {};
  model.pieces.forEach((p, id) => {
    const kind = shapeKind(p.shape);
    if (kind !== 'hidden' && s.place(id) !== model.home[id]) out[kind] = (out[kind] ?? 0) + 1;
  });
  return out;
};
const names = (fs: readonly number[]) => fs.map((f) => model.spec.faces[f].name);

describe('MF8 Cullinan Cube', () => {
  it('has the pieces of the article: 12 faces, 30 corners, 25 edges, 120 petals, 120 rays', () => {
    const n: Record<string, number> = {};
    for (const p of model.pieces) n[shapeKind(p.shape)] = (n[shapeKind(p.shape)] ?? 0) + 1;
    expect(n).toMatchObject({ centre: 12, corner: 30, edge: 25, kite: 120, sliver: 120 });
    expect(n.hidden).toBe(175);
    expect(model.pieceCount).toBe(307);
    expect(model.stickerCount).toBe(392);
    expect(model.pieces.filter((p) => p.cluster >= 0)).toHaveLength(20);
  });

  it('is two pentagons and ten side faces that mirror each other', () => {
    const { faces } = model.geometry;
    expect(faces.map((f) => f.neighbours.length)).toEqual([5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5]);
    // slots between neighbours: 2 at a three-face corner, 3 at a sunken square, and those two side by side
    for (const f of faces.slice(1, 11)) {
      const s = f.neighbours.map((x) => x.slot);
      const gaps = s.map((x, i) => (s[(i + 1) % 4] - x + 10) % 10);
      expect([...gaps].sort()).toEqual([2, 2, 3, 3]);
      expect(gaps.some((g, i) => g === 3 && gaps[(i + 1) % 4] === 3)).toBe(true);
      expect(Math.max(...f.neighbours.map((x) => Math.abs(x.fudge)))).toBeLessThan(2);
    }
    for (let i = 1; i <= 5; i++) {
      const [a, b] = [faces[i].normal, faces[i + 5].normal];
      expect(b[0]).toBeCloseTo(a[0], 9);
      expect(b[1]).toBeCloseTo(-a[1], 9);
      expect(b[2]).toBeCloseTo(a[2], 9);
    }
  });

  it("has the colours of the museum's net, the right way round", () => {
    const color = (n: string) => model.spec.faces[model.geometry.faceIndex(n)].color;
    // seen from above white, counterclockwise: green, orange, light blue, cream, pink
    const ring = ['F', 'R', 'BR', 'BL', 'L'];
    expect(ring.map(color)).toEqual(['#6cb320', '#ff8538', '#64b2ea', '#efdcaa', '#f09cc6']);
    const az = ring.map((n) => {
      const v = model.geometry.faces[model.geometry.faceIndex(n)].normal;
      return Math.round(((Math.atan2(v[0], v[2]) * 180) / Math.PI + 360) % 360);
    });
    expect(az).toEqual([0, 72, 144, 216, 288]);
    // the sunken squares, from the museum's net and the CubeIn photos
    const square = (...fs: string[]) => {
      const c = model.geometry.clusters.find((k) => fs.every((f) => names(k.faces).includes(f)))!;
      return model.spec.faces[c.color].name;
    };
    expect([square('F', 'DR'), square('R', 'DBR'), square('BR', 'DBL'), square('BL', 'DL'), square('L', 'DF')]).toEqual(['L', 'F', 'R', 'BR', 'BL']);
  });

  it('gives the faces around white one hand of loose kite and those around yellow the other', () => {
    const hands = (f: number) => model.pieces.filter((p) => p.face === f && SHAPES[p.shape].name === 'kite-a').length;
    expect(model.geometry.faces.map((_, f) => hands(f))).toEqual([5, 6, 6, 6, 6, 6, 4, 4, 4, 4, 4, 5]);
  });

  it('turns every face freely when solved; ten 36° turns are the identity', () => {
    const s = SunState.solved(model);
    expect(s.freeFaces()).toHaveLength(12);
    for (let face = 0; face < 12; face++) {
      const t = SunState.solved(model);
      const turned = t.apply({ face, k: 1 })!;
      // centre, ten kites, ten petals, ten rim pieces (and the hidden ones)
      expect(turned.filter((id) => shapeKind(model.pieces[id].shape) !== 'hidden').length).toBeGreaterThanOrEqual(31);
      expect(t.isSolved()).toBe(false);
      for (let i = 0; i < 9; i++) expect(t.apply({ face, k: 1 })).not.toBeNull();
      expect(moved(t)).toEqual({});
    }
  });

  it("swaps two corners and two edges with the reviewer's triple commutator", () => {
    // PeteTheGeek196, youtube FVNqctLYZSQ 14:03-15:07: "swap those two corners ... swap the centers of the two edges"
    expect(moved(play("(F DF F' DF')3"))).toMatchObject({ corner: 2, edge: 2 });
    // around a corner of the white pentagon it is the Megaminx's: only corners
    expect(moved(play("(F U F' U')3"))).toEqual({ corner: 4 });
  });

  it('blocks a face when a half step leaves pieces across its cut', () => {
    const s = play('R+ U+');
    expect(names(s.freeFaces())).not.toContain('R');
    for (const e of model.spec.examples) expect(() => play(e.text)).not.toThrow();
    const block = model.spec.examples.find((e) => e.name === 'Block')!;
    expect(play(block.text).freeFaces().length).toBeLessThan(12);
  });

  it('undoes a long random walk', () => {
    const rand = mulberry32(5);
    const s = SunState.solved(model);
    const done: Move[] = [];
    while (done.length < 300) {
      const free = s.freeFaces();
      const m: Move = { face: free[Math.floor(rand() * free.length)], k: [1, 2, 3, 4, 5, -1, -2, -3, -4][Math.floor(rand() * 9)] };
      expect(s.apply(m)).not.toBeNull();
      done.push(m);
    }
    expect(s.wrongStickers()).toBeGreaterThan(200);
    const text = done.map(notation.formatMove).join(' ');
    expect(notation.parseSequence(text)).toEqual(done);
    for (const m of done.reverse()) expect(s.apply(invertMove(m))).not.toBeNull();
    expect(moved(s)).toEqual({});
  });

  it('scrambles with listed, legal turns that mix every face and undo to solved', () => {
    const steps = scramble(model, 11);
    expect(steps.length).toBeGreaterThan(100);
    const text = steps.map((x) => notation.formatMove(x.move)).join(' ');
    const s = play(text);
    const m = measure(s);
    expect(m.largestBlock).toBeLessThan(0.1);
    expect(m.calmestFace).toBeGreaterThanOrEqual(15);
    for (const [kind, share] of Object.entries(m.together)) expect(share, kind).toBeLessThan(0.6);
    for (const x of [...steps].reverse()) expect(s.apply(invertMove(x.move))).not.toBeNull();
    expect(s.isSolved()).toBe(true);
    expect(scramble(model, 11).map((x) => notation.formatMove(x.move)).join(' ')).toBe(text);
  });
});
