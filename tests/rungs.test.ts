import { describe, expect, it } from 'vitest';
import { type Ladder, WITHOUT_LADDER, hasLadder, ladderId } from '../src/rungs/data';
import { PIECE_TYPES, affectsText, exampleText, hiddenText, placeText, positionsText, rungNames, seriesText, sharedRungs, solvesText } from '../src/rungs/text';
import { PUZZLE_LIBRARY } from '../src/ui/puzzleLibrary';

const FILES = import.meta.glob<string>('../public/rungs/*.json', { query: '?raw', import: 'default', eager: true });
const files = Object.keys(FILES).map((f) => f.replace(/^.*\/|\.json$/g, ''));
const read = (id: string) => JSON.parse(FILES[`../public/rungs/${id}.json`]) as Ladder;

type V = [number, number, number];
/** x turned by the unit quaternion q and shifted. */
function move(m: readonly number[], [x, y, z]: readonly number[], shift = true): V {
  const [a, b, c, w, tx, ty, tz] = m;
  const [ux, uy, uz] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  const s = shift ? 1 : 0;
  return [x + w * ux + b * uz - c * uy + s * tx, y + w * uy + c * ux - a * uz + s * ty, z + w * uz + a * uy - b * ux + s * tz];
}

describe('solver rungs', () => {
  it('has a ladder for every puzzle of the library but the listed ones, and no other', () => {
    // Every model of an entry counts by itself.
    const library = PUZZLE_LIBRARY.flatMap((e) => (e.models ? e.models.map((tabId) => ({ ...e, tabId })) : [e]));
    expect([...new Set(library.filter(hasLadder).map(ladderId))].sort()).toEqual([...files].sort());
    // Every name on the list is a puzzle's, and none has a file after all.
    expect(library.map(ladderId).filter((id) => WITHOUT_LADDER.has(id)).sort()).toEqual([...WITHOUT_LADDER].sort());
    expect(new Set(library.map(ladderId)).size).toBe(library.length);
  });

  it.each(files)('%s: every piece is solved once and then stays', (id) => {
    const l = read(id);
    expect(l.format).toBe('rungs/1');
    expect(l.puzzle).toBe(id);
    expect(l.motions[0]).toEqual([0, 0, 0, 1, 0, 0, 0]);
    for (const m of l.motions) expect(Math.hypot(m[0], m[1], m[2], m[3])).toBeCloseTo(1, 3);
    const n = l.kindOf.length;
    expect(l.stickers.length).toBe(n);
    const solved = l.rungs.flatMap((r) => r.pieces);
    expect(new Set(solved).size).toBe(solved.length);
    l.kinds.forEach((k, i) => expect(l.kindOf.filter((x) => x === i).length).toBe(k.n));

    // A solved piece may have changed places with one that looks the same, so only the colours are compared.
    const looks = new Map<string, V[]>();
    for (const s of [...l.stickers.flat(), ...l.fixed]) looks.set(String(s[6]), [...(looks.get(String(s[6])) ?? []), [s[0], s[1], s[2]]]);
    const checked = new Set<string>();
    l.rungs.forEach((r, i) => {
      expect(r.before.length).toBe(n);
      expect(r.example.at.length).toBe(n);
      expect(r.pieces.length).toBe(r.parts.reduce((sum, [, c]) => sum + c, 0));
      expect(Math.max(...r.before, ...r.example.at)).toBeLessThan(l.motions.length);
      // Everything earlier rungs solved shows its colours in the right places.
      const earlier = l.rungs.slice(0, i).flatMap((x) => x.pieces);
      const touched = new Set(r.touched);
      expect(earlier.filter((p) => touched.has(p))).toEqual([]);
      for (const p of earlier) {
        // Most pieces stay where the rung before had them, and were looked at there.
        const at = `${p} ${r.before[p]}`;
        if (checked.has(at)) continue;
        checked.add(at);
        for (const s of l.stickers[p]) {
          const at = move(l.motions[r.before[p]], s);
          const near = Math.min(...looks.get(String(s[6]))!.map((x) => Math.hypot(x[0] - at[0], x[1] - at[1], x[2] - at[2])));
          expect(near).toBeLessThan(0.05);
        }
      }
      expect(r.pieces.some((p) => r.before[p] !== 0)).toBe(true);
    });
  });

  const series = files.filter((id) => read(id).series);
  it('has the same few rungs at every size of the cubes and the minxes', () => {
    expect(series.length).toBe(28);
    for (const id of series) {
      const l = read(id);
      const { shape, order, rungs } = l.series!;
      const all = read(shape === 'cube' ? 'cuboid-21x21x21' : 'petaminx');
      // Rungs of one type: the same moves, the same number of positions and of pieces, on other layers.
      const facts = (x: Ladder['rungs'][number]) => [x.log10, x.moves, x.actions, x.pieces.length];
      for (const r of l.rungs) expect(facts(r), `${id} ${r.type}`).toEqual(facts(all.rungs.find((x) => x.type === r.type)!));
      expect(new Set(all.rungs.map((r) => r.type)).size).toBe(rungs);
      // A rung solves a whole set of alike pieces: no set is split over two.
      for (const r of l.rungs) expect(r.parts).toEqual([[r.parts[0][0], l.kinds[r.parts[0][0]].n]]);
      // Every sticker of the puzzle is there once, and its type is the one its place on the face says.
      const inner = Math.floor(order / 2);
      const n = shape === 'cube' ? 6 * order * order : 12 * (5 * inner * (inner + (order % 2)) + (order % 2));
      // the 8×8 Kilominx has a sticker in the middle of every face, though its order is even
      expect(l.stickers.flat().length + l.fixed.length, id).toBe(n + (id === 'kilominx-8x8' ? 12 : 0));
      expect(l.kinds.every((k) => k.name in PIECE_TYPES)).toBe(true);
      if (shape === 'cube') {
        l.stickers.forEach((stickers, p) => {
          for (const s of stickers) {
            // the distances from the two middle lines, in layers from the middle; the outermost layer is (order - 1) / 2
            const [a, b] = [0, 1, 2].filter((i) => Math.abs(s[3 + i]) < 0.5).map((i) => Math.round(Math.abs(s[i]) * order) / 2).sort((x, y) => x - y);
            const rim = (order - 1) / 2;
            const type = b === rim ? (a === rim ? 'corner' : a === 0 ? 'edge' : 'wing') : a === b ? 'x-centre' : a === 0 ? 't-centre' : 'oblique centre';
            expect(l.kinds[l.kindOf[p]].name).toBe(type);
          }
        });
      }
    }
  });

  it('says what a rung of a cube is about', () => {
    const l = read('cuboid-7x7x7');
    expect(rungNames(l)).toEqual([
      'X-centres, layer 2', 'X-centres, layer 3', 'T-centres, layer 2', 'T-centres, layer 3', 'Oblique centres, layers 2 and 3',
      'Oblique centres, layers 3 and 2', 'Edges', 'Corners', 'Wings, layer 2', 'Wings, layer 3',
    ]);
    expect(sharedRungs(l, 9)).toEqual([8, 9]);
    expect(sharedRungs(read('maltese'), 1)).toEqual([1]);
    expect(placeText(l, l.rungs[4])).toBe('Oblique centres: on neither line. Layer 1 is the outer one, layer 2 the next one in. Layers 2 and 3 and layers 3 and 2 are mirror images.');
    expect(placeText(read('maltese'), read('maltese').rungs[0])).toBe('');
    expect(seriesText(l)).toBe('Cubes of every size are solved with the same 6 rungs, one for each type of piece, used again for every inner layer. This one uses all of them, some more than once, which makes 10.');
    expect(seriesText(read('cuboid-3x3x3'))).toMatch(/This one needs 2 of them\.$/);
  });

  it('says what a rung solves', () => {
    const kinds = [
      { name: 'edge', n: 30, turns: 2 },
      { name: 'centre piece', n: 60, turns: 1 },
      { name: 'centre piece', n: 60, turns: 1 },
      { name: 'corner', n: 1, turns: 3 },
      { name: 'corner', n: 1, turns: 3 },
    ];
    const say = (...parts: [number, number][]) => solvesText({ kinds }, { parts });
    expect(say([0, 10])).toBe('Puts 10 of the 30 edges in place and turns them the right way.');
    expect(say([0, 30])).toBe('Puts all 30 edges in place and turns them the right way.');
    expect(say([1, 10])).toBe('Puts 10 centre pieces from a set of 60 in place.');
    expect(say([1, 60], [2, 60])).toBe('Puts all 120 centre pieces in place.');
    expect(say([3, 1], [4, 1])).toBe('Turns both corners the right way.');
  });

  it('names rungs, numbers the repeated ones, and words the rest', () => {
    const l = read('megaminx-faces');
    expect(rungNames(l)).toEqual(['Edges', 'Corners']);
    expect(rungNames(read('mf8-sunminx')).some((x) => /, part 1 of \d$/.test(x))).toBe(true);
    expect(rungNames(read('maltese'))).toEqual(['Corners', 'Edges and centres, part 1 of 2', 'Edges and centres, part 2 of 2', 'Gears']);
    expect(affectsText(l, l.rungs.length - 1)).toBe('Everything from rung 1 stays solved. No pieces are left after this rung, so the puzzle is solved.');
    expect(exampleText(l.rungs[0])).toMatch(/^One turn, played on the solved puzzle\. It moves \d+ pieces\.$/);
    expect(hiddenText(0, 5)).toBe('');
    expect(hiddenText(8, 32)).toBe(' 8 of them are inside the puzzle, where you can’t see them.');
    expect([positionsText(1.4), positionsText(3.6), positionsText(6.6), positionsText(13.8), positionsText(14)]).toEqual(['25', '4,000', '4 million', '6 × 10¹³', '10¹⁴']);
  });
});
