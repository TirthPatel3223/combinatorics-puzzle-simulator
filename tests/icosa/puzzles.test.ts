import { describe, expect, it } from 'vitest';
import { GROUP } from '../../src/icosa/frame';
import { ICOSA_PUZZLES, type IcosaId } from '../../src/icosa/ids';
import { type Model, modelOf as storedModelOf } from '../../src/icosa/model';
import { formatMove, invertMove, parseSequence, resolveMove } from '../../src/icosa/notation';
import { SPECS, specOf } from '../../src/icosa/specs';
import { State, flowerTurns, gripAxis, gripLayer, stepsIn } from '../../src/icosa/state';

const models = new Map<string, Model>();
const modelOf = (id: string) => models.get(id) ?? models.set(id, storedModelOf(specOf(id))).get(id)!;

/** Turning parts and what shows, checked against the makers' and the museum's descriptions (docs/icosahedra.md). */
const COUNTS: Record<IcosaId, { axes: number; pieces: number; stickers: number }> = {
  'mf8-icosaminx': { axes: 12, pieces: 62, stickers: 140 },
  'mf8-icosamate': { axes: 12, pieces: 32, stickers: 80 },
  'mf8-regular-astrominx': { axes: 12, pieces: 102, stickers: 180 },
  'evgeniy-icosahedron-standard': { axes: 12, pieces: 80, stickers: 80 },
  'evgeniy-icosahedron-dogix': { axes: 12, pieces: 80, stickers: 80 },
  'evgeniy-icosahedron-carousel': { axes: 12, pieces: 80, stickers: 80 },
  'yuxin-20-axis-soccer-cube': { axes: 20, pieces: 62, stickers: 212 },
  'mf8-eitans-star': { axes: 20, pieces: 152, stickers: 260 },
  'mf8-radiolarian': { axes: 20, pieces: 162, stickers: 300 },
  'mf8-oskars-icosaix': { axes: 20, pieces: 102, stickers: 180 },
  'yuxin-petal-icosahedron': { axes: 30, pieces: 122, stickers: 140 },
  'yuxin-petal-icosahedron-ultimate': { axes: 30, pieces: 182, stickers: 200 },
  'shengshou-3-layer-helicopter-icosahedron': { axes: 30, pieces: 122, stickers: 140 },
  'shengshou-5-layer-helicopter-icosahedron': { axes: 30, pieces: 182, stickers: 200 },
  'aj-clover-icosahedron-12-color': { axes: 20, pieces: 90, stickers: 120 },
  'xj-curvy-face-turning-rhombic-triacontahedron-plus': { axes: 30, pieces: 170, stickers: 330 },
  'verypuzzle-clover-icosahedron-d1': { axes: 72, pieces: 302, stickers: 500 },
  'verypuzzle-classical-tuttminx': { axes: 32, pieces: 182, stickers: 392 },
  'verypuzzle-speed-tuttminx': { axes: 32, pieces: 182, stickers: 392 },
  'verypuzzle-wandering-tuttminx': { axes: 32, pieces: 182, stickers: 392 },
  'verypuzzle-lovebird': { axes: 32, pieces: 60, stickers: 180 },
  'verypuzzle-void-tuttminx': { axes: 32, pieces: 150, stickers: 360 },
  'verypuzzle-truncated-icosidodecahedron': { axes: 62, pieces: 362, stickers: 782 },
  'verypuzzle-void-truncated-icosidodecahedron': { axes: 62, pieces: 330, stickers: 720 },
  'zepuzzles-hexecontaminx': { axes: 32, pieces: 182, stickers: 420 },
  // The maker's cards, but for two slips on them (docs/rhombic-tuttminx.md).
  'verypuzzle-rhombic-tuttminx': { axes: 42, pieces: 242, stickers: 560 },
  'verypuzzle-rhombic-tuttminx-f1': { axes: 42, pieces: 362, stickers: 680 },
  'verypuzzle-rhombic-tuttminx-f2': { axes: 42, pieces: 302, stickers: 452 },
  'verypuzzle-rhombic-tuttminx-66': { axes: 42, pieces: 266, stickers: 416 },
  'verypuzzle-giga-rhombic-tuttminx': { axes: 42, pieces: 962, stickers: 1232 },
  'verypuzzle-tuttminx-f2': { axes: 32, pieces: 362, stickers: 492 },
  'verypuzzle-gigatuttminx': { axes: 32, pieces: 722, stickers: 1112 },
  // The maker's cards again (docs/big-stingrays.md).
  'verypuzzle-big-stingray': { axes: 50, pieces: 122, stickers: 360 },
  'verypuzzle-big-stingray-f1': { axes: 50, pieces: 302, stickers: 390 },
  'verypuzzle-big-stingray-f2': { axes: 50, pieces: 302, stickers: 380 },
  'verypuzzle-rhombic-triacontahedron-f1': { axes: 30, pieces: 182, stickers: 332 },
  // Its middles have two stickers to a colour, which makes the 312 of the card.
  'verypuzzle-icosahedron-chaotic': { axes: 20, pieces: 182, stickers: 252 },
  // The card says 202 pieces; its own photos and its 270 stickers give 206.
  'verypuzzle-icosahedron-77': { axes: 20, pieces: 206, stickers: 270 },
};

describe('the icosahedral puzzles', () => {
  it('are the listed ones, in the listed order', () => {
    expect(SPECS.map((s) => s.id).sort()).toEqual(ICOSA_PUZZLES.map((p) => p.id).sort());
    for (const p of ICOSA_PUZZLES) expect(specOf(p.id).name).toBe(p.title);
    for (const s of SPECS) expect(s.about.length, s.id).toBeGreaterThan(80);
  });

  it.each(ICOSA_PUZZLES.map((p) => p.id))('%s: pieces, colours and stops', (id) => {
    const m = modelOf(id);
    expect({ axes: m.axes.length, pieces: m.visibleCount, stickers: m.stickerCount }).toEqual(COUNTS[id]);
    // The solid has all sixty rotations, and the pieces keep them.
    expect(GROUP).toHaveLength(60);
    // Where parts carry rings of their own the pieces of all rings are alike, however many that makes.
    if (!m.spec.petals) for (const s of m.shapes) expect(60 % s.count, s.name).toBe(0);
    const s = State.solved(m);
    expect(s.isSolved()).toBe(true);
    m.axes.forEach((x, axis) =>
      x.cuts.forEach((_, layer) => {
        // Of the 66's edges only those turn that both rings beside them are in line with; the 77 is much the same.
        if ((m.spec.rings || m.spec.petals) && !s.canTurn(axis, layer)) return;
        expect(s.canTurn(axis, layer)).toBe(true);
        expect(s.members(axis, layer).length).toBeGreaterThan(0);
        const n = m.spec.families[x.family].order;
        if (n < 2) return;
        const t = s.clone();
        for (let k = 1; k <= n; k++) {
          t.apply(t.step(axis, layer, 1));
          expect(t.inShape()).toBe(true);
        }
        // Every piece is home; the flowers beside a face have rolled on by as many petals as it has corners.
        expect(t.isSolved()).toBe(!m.flowers);
        for (let i = 0; i < m.pieces.length; i++) expect(t.deltaId(i)).toBe(s.deltaId(i));
      }),
    );
    // Only the jumbling ones stop anywhere else.
    const extra = m.axes.some((x, axis) => s.stops(axis).some(({ angle }) => Math.abs(Math.sin((angle * m.spec.families[x.family].order) / 2)) > 1e-3));
    expect(extra).toBe(m.spec.jumbles);
  });
});

describe('the Rhombic Tuttminxes', () => {
  const at = (m: Model, name: string) => m.axes.findIndex((x) => x.name === name);
  const degrees = (s: State, axis: number) => s.stops(axis).map((x) => Math.round((x.angle * 1800) / Math.PI) / 10);

  it('stop an edge at 63.4 degrees too, and a hexagon at 60 on the Tuttminx F2', () => {
    for (const id of ['verypuzzle-rhombic-tuttminx', 'verypuzzle-rhombic-tuttminx-f1', 'verypuzzle-rhombic-tuttminx-f2', 'verypuzzle-giga-rhombic-tuttminx']) {
      const m = modelOf(id);
      expect(degrees(State.solved(m), at(m, 'eUF')), id).toEqual([63.4, 116.6, 180, 243.4, 296.6]);
      expect(degrees(State.solved(m), at(m, 'U')), id).toEqual([72, 144, 216, 288]);
    }
    const m = modelOf('verypuzzle-tuttminx-f2');
    expect(degrees(State.solved(m), at(m, 'hUF'))).toEqual([60, 120, 180, 240, 300]);
    const s = State.solved(m);
    for (const x of parseSequence(m, 'hUF+')) s.apply(resolveMove(s, x)!);
    // The pentagons round it still turn; the hexagons beside it do not.
    m.axes.forEach((x, i) => {
      const near = m.axes[at(m, 'hUF')].a.reduce((sum, v, k) => sum + v * x.a[k], 0);
      if (i !== at(m, 'hUF')) expect(s.canTurn(i), x.name).toBe(x.family === 0 || near < 0.7);
    });
  });

  it('turn an edge of the 66 only with both pentagons in line, and solve whichever way round the rings stand', () => {
    const m = modelOf('verypuzzle-rhombic-tuttminx-66');
    const s = State.solved(m);
    const free = () => m.axes.filter((x, i) => x.family === 1 && s.canTurn(i));
    expect(free()).toHaveLength(6);
    expect(degrees(s, at(m, 'U'))).toEqual(Array.from({ length: 29 }, (_, k) => 12 * (k + 1)));
    s.apply(s.stops(at(m, 'U'))[0].turn);
    expect(free()).toHaveLength(5);
    expect(s.isSolved()).toBe(true);
    const e = m.axes.indexOf(free()[0]);
    s.apply(s.step(e, 0, 1));
    expect(s.isSolved()).toBe(false);
    s.apply(s.step(e, 0, 1));
    expect(s.isSolved()).toBe(true);
  });
});

describe('the balls whose parts do not fit each other', () => {
  const degrees = (s: State, axis: number) => s.stops(axis).map((x) => Math.round((x.angle * 1800) / Math.PI) / 10);

  it('turn a hexagon of the Chaotic by a sixth only while all three overlaps beside it have its own cuts', () => {
    const m = modelOf('verypuzzle-icosahedron-chaotic');
    const s = State.solved(m);
    const sixth = () => m.axes.flatMap((_, i) => (degrees(s, i).includes(60) ? [i] : []));
    expect(s.free()).toHaveLength(20);
    expect(sixth()).toHaveLength(8);
    // Two of them are never side by side.
    for (const i of sixth()) for (const j of sixth()) if (i !== j) expect(m.axes[i].a.reduce((n, v, k) => n + v * m.axes[j].a[k], 0)).toBeLessThan(0.5);
    const [first] = sixth();
    s.apply(s.stops(first)[0].turn);
    expect(s.isSolved()).toBe(false);
    // Every hexagon still turns by thirds.
    expect(s.free()).toHaveLength(20);
    m.axes.forEach((_, i) => expect(degrees(s, i)).toEqual(expect.arrayContaining([120, 240])));
  });

  it('line a heptagon of the 77 up with one neighbour at a time', () => {
    const m = modelOf('verypuzzle-icosahedron-77');
    const s = State.solved(m);
    // One heptagon of each pair, and the two hexagons that have all three heptagons beside them in line.
    const free = s.free().map(gripAxis);
    expect(free.filter((i) => m.axes[i].family === 0)).toHaveLength(6);
    expect(free.filter((i) => m.axes[i].family === 1)).toHaveLength(2);
    const [seven] = free;
    expect(degrees(s, seven)).toEqual(Array.from({ length: 20 }, (_, k) => Math.round((3600 * (k + 1)) / 21) / 10));
    // A whole seventh changes nothing that can be seen: the ring looks as before.
    const before = s.free();
    s.apply(s.step(seven, 0, 1));
    expect(s.free()).toEqual(before);
    expect(s.isSolved()).toBe(true);
    // Fewer pieces are in a hexagon's way once the heptagons round it are turned towards it.
    const six = m.axes.findIndex((x, i) => x.family === 1 && !free.includes(i));
    const dot = (a: readonly number[], b: readonly number[]) => a.reduce((n, v, k) => n + v * b[k], 0);
    const crossing = (t: State) => m.pieces.filter((_, i) => t.relation(i).across[six >> 5] & (1 << (six & 31))).length;
    m.axes.forEach((x, i) => {
      if (x.family || dot(x.a, m.axes[six].a) < 0.7) return;
      const best = [null, ...s.stops(i).map((q) => q.turn)].map((turn) => {
        const t = s.clone();
        if (turn) t.apply(turn);
        return { turn, n: crossing(t) };
      });
      const least = best.reduce((a, b) => (b.n < a.n ? b : a));
      if (least.turn) s.apply(least.turn);
    });
    expect(crossing(s)).toBeLessThan(crossing(State.solved(m)));
  });
});

describe('moves and their names', () => {
  it('reads back what it writes, inner layers, stops and flowers too', () => {
    const cases: [string, string][] = [
      ['mf8-icosaminx', "F F' F2 F2' DBR"],
      ['evgeniy-icosahedron-dogix', "2F F' 2BR2"],
      ['verypuzzle-truncated-icosidodecahedron', "U hUF hUF' sUF"],
      ['verypuzzle-wandering-tuttminx', "gF hUF ghUF' U2"],
    ];
    for (const [id, text] of cases) {
      const m = modelOf(id);
      const moves = parseSequence(m, text);
      expect(moves.map((x) => formatMove(m, x)).join(' ')).toBe(text);
      const s = State.solved(m);
      for (const x of moves) s.apply(resolveMove(s, x)!);
      for (const x of [...moves].reverse()) s.apply(resolveMove(s, invertMove(x))!);
      expect(s.isSolved()).toBe(true);
    }
    expect(() => parseSequence(modelOf('mf8-icosaminx'), 'Q')).toThrow();
  });
});

describe('the Wandering Tuttminx', () => {
  it('rolls the flowers round a turned face one petal for every corner that goes by', () => {
    const m = modelOf('verypuzzle-wandering-tuttminx');
    const s = State.solved(m);
    m.axes.forEach((x, axis) => {
      const turns = flowerTurns(m, s.step(axis, 0, 1));
      const sides = m.flowers!.sides[axis];
      const own = turns.find((t) => t.axis === axis)!;
      // Its own flower goes with it; its neighbours each roll the other way.
      expect((own.sectors * 360) / sides).toBeCloseTo(360 / m.spec.families[x.family].order);
      expect(turns).toHaveLength(1 + sides);
      expect(new Set(turns.filter((t) => t.axis !== axis).map((t) => Math.sign(t.sectors))).size).toBe(1);
      expect(Math.sign(turns.find((t) => t.axis !== axis)!.sectors)).toBe(-Math.sign(own.sectors));
    });
  });

  it('is not solved while a flower is turned, and turning one alone moves no piece', () => {
    const m = modelOf('verypuzzle-wandering-tuttminx');
    const s = State.solved(m);
    for (const x of parseSequence(m, 'gF')) s.apply(resolveMove(s, x)!);
    expect(m.pieces.every((_, i) => s.deltaId(i) === State.solved(m).deltaId(i))).toBe(true);
    expect(s.isSolved()).toBe(false);
    for (const x of parseSequence(m, "gF'")) s.apply(resolveMove(s, x)!);
    expect(s.isSolved()).toBe(true);
    expect(stepsIn(m, 0, 1)).toBe(m.flowers!.sides[0]);
  });
});

it('grips name an axis and a layer', () => {
  const m = modelOf('evgeniy-icosahedron-standard');
  const free = State.solved(m).free();
  expect(free).toHaveLength(24);
  expect(new Set(free.map(gripLayer))).toEqual(new Set([0, 1]));
  expect(new Set(free.map(gripAxis)).size).toBe(12);
});
