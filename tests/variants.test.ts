import { describe, expect, it } from 'vitest';
import { PLACEMENTS } from '../src/ui/classification';
import { ALL_PUZZLES, PUZZLE_LIBRARY, activeLibraryEntry, filterPuzzleLibrary, puzzleById } from '../src/ui/puzzleLibrary';
import { VARIANT_FAMILIES, familyOf, mainOf } from '../src/ui/variants';

const listed = new Set(PUZZLE_LIBRARY.map((e) => e.id));

describe('the variants of a puzzle', () => {
  it('are puzzles of the app, each in one family, with a name and a note of its own', () => {
    const ids = VARIANT_FAMILIES.flatMap((f) => f.variants.map((v) => v.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of VARIANT_FAMILIES) {
      expect(f.variants.length, f.variants[0].id).toBeGreaterThan(1);
      expect(new Set(f.variants.map((v) => v.label)).size, f.variants[0].id).toBe(f.variants.length);
      for (const v of f.variants) {
        expect(puzzleById(v.id), v.id).toBeDefined();
        expect(v.note.length, v.id).toBeGreaterThan(5);
        expect(v.note.length, v.id).toBeLessThan(75);
      }
    }
  });

  it('share one entry of the library, that of the first', () => {
    for (const { variants: [first, ...others] } of VARIANT_FAMILIES) {
      expect(listed.has(first.id), first.id).toBe(true);
      expect(PLACEMENTS.has(first.id), first.id).toBe(true);
      expect(PUZZLE_LIBRARY.find((e) => e.id === first.id)!.versions).toBe(others.length + 1);
      for (const { id } of others) {
        expect(listed.has(id), id).toBe(false);
        expect(PLACEMENTS.has(id), id).toBe(false);
        expect(mainOf(id)).toBe(first.id);
        expect(puzzleById(id)!.subGroup).toBe(puzzleById(first.id)!.subGroup);
      }
    }
    expect(PUZZLE_LIBRARY.length + VARIANT_FAMILIES.reduce((n, f) => n + f.variants.length - 1, 0)).toBe(ALL_PUZZLES.length);
    expect(mainOf('curvy-copter')).toBe('curvy-copter');
    expect(familyOf('curvy-copter')).toBeUndefined();
  });

  it('are found by their own names', () => {
    const found = (query: string) => filterPuzzleLibrary(query).map((e) => e.id);
    expect(found('venus cube')).toContain('mefferts-venus-cube');
    expect(found('crazy megaminx mars')).toEqual(['dayan-crazy-megaminx-mars']);
    expect(found('sail')).toEqual(expect.arrayContaining(['qiyi-sail-2x2', 'qiyi-sail-3x3', 'qiyi-sail-skewb']));
    // The ordinary cube stands for its variants where the search fits it too.
    expect(found("rubik's cube")).toContain('cuboid:3x3x3');
    for (const e of ALL_PUZZLES.filter((p) => !listed.has(p.id))) expect(found(e.title).some((id) => id === e.id || id === mainOf(e.id)), e.id).toBe(true);
  });

  it('keep their own names and addresses', () => {
    expect(activeLibraryEntry('qiyi-sail-3x3', new URLSearchParams()).title).toBe('QiYi Sail 3×3');
    expect(new Set(ALL_PUZZLES.map((e) => e.href)).size).toBe(ALL_PUZZLES.length);
  });
});
