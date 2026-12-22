import { describe, expect, it } from 'vitest';
import { type Ladder, ladderId } from '../src/rungs/data';
import { affectsText, exampleText, hiddenText, positionsText, rungNames, solvesText } from '../src/rungs/text';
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
  it('has a ladder for every puzzle of the library, and no other', () => {
    expect([...new Set(PUZZLE_LIBRARY.map(ladderId))].sort()).toEqual([...files].sort());
    expect(new Set(PUZZLE_LIBRARY.map(ladderId)).size).toBe(PUZZLE_LIBRARY.length);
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
    l.rungs.forEach((r, i) => {
      expect(r.before.length).toBe(n);
      expect(r.example.at.length).toBe(n);
      expect(r.pieces.length).toBe(r.parts.reduce((sum, [, c]) => sum + c, 0));
      expect(Math.max(...r.before, ...r.example.at)).toBeLessThan(l.motions.length);
      // Everything earlier rungs solved shows its colours in the right places.
      const earlier = l.rungs.slice(0, i).flatMap((x) => x.pieces);
      for (const p of earlier) {
        expect(r.touched).not.toContain(p);
        for (const s of l.stickers[p]) {
          const at = move(l.motions[r.before[p]], s);
          const near = Math.min(...looks.get(String(s[6]))!.map((x) => Math.hypot(x[0] - at[0], x[1] - at[1], x[2] - at[2])));
          expect(near).toBeLessThan(0.05);
        }
      }
      expect(r.pieces.some((p) => r.before[p] !== 0)).toBe(true);
    });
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
    expect(rungNames(l)[0]).toBe('Edges, part 1 of 3');
    expect(rungNames(read('maltese'))).toEqual(['Corners', 'Edges and centres, part 1 of 2', 'Edges and centres, part 2 of 2', 'Gears']);
    expect(affectsText(l, l.rungs.length - 1)).toBe('Everything from rungs 1 to 4 stays solved. No pieces are left after this rung, so the puzzle is solved.');
    expect(exampleText(l.rungs[0])).toMatch(/^One turn, played on the solved puzzle\. It moves \d+ pieces\.$/);
    expect(hiddenText(0, 5)).toBe('');
    expect(hiddenText(8, 32)).toBe(' 8 of them are inside the puzzle, where you can’t see them.');
    expect([positionsText(1.4), positionsText(3.6), positionsText(6.6), positionsText(13.8), positionsText(14)]).toEqual(['25', '4,000', '4 million', '6 × 10¹³', '10¹⁴']);
  });
});
