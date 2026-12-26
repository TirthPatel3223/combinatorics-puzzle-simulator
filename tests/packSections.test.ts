import { describe, expect, it } from 'vitest';
import { CLASSIFICATION } from '../src/ui/classification';
import { packSections } from '../src/ui/packSections';

describe('sections side by side in the library', () => {
  it('fills every row, and gives no section less than one tile or more than a row', () => {
    for (let columns = 1; columns <= 10; columns++) {
      for (const c of CLASSIFICATION) {
        const counts = c.sections.map((s) => s.puzzles.length);
        const spans = packSections(counts, columns);
        expect(spans).toHaveLength(counts.length);
        let used = 0;
        for (const span of spans) {
          expect(span).toBeGreaterThanOrEqual(1);
          used += span;
          // The next section starts a new row exactly where this one ends.
          expect(used, `${c.id} in ${columns} columns`).toBeLessThanOrEqual(columns);
          if (used === columns) used = 0;
        }
        expect(used, `${c.id} in ${columns} columns`).toBe(0);
      }
    }
  });

  it('gives a long section more room than a short one beside it', () => {
    const [a, b] = packSections([12, 3], 8);
    expect(a + b).toBe(8);
    expect(a).toBeGreaterThan(b);
  });
});
