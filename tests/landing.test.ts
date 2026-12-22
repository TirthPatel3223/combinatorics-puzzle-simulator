import { describe, expect, it } from 'vitest';
import { DEMOS, FAMILY_GROUPS } from '../src/landing/content';
import { pageHtml } from '../src/landing/landing';
import { LIBRARY_CATEGORIES, PUZZLE_LIBRARY } from '../src/ui/puzzleLibrary';

const PUBLIC = import.meta.glob(['../public/landing/*.webp', '../public/favicons/home.svg'], { query: '?url' });

describe('landing page', () => {
  it('has one tile for every library category, in the same order', () => {
    expect(FAMILY_GROUPS.flatMap((g) => g.families.map((f) => f.category))).toEqual(LIBRARY_CATEGORIES.map((c) => c.id));
  });

  it('only offers puzzles that are in the library', () => {
    const hrefs = PUZZLE_LIBRARY.map((e) => e.href);
    for (const d of DEMOS) expect(hrefs, d.name).toContain(`?${d.query}`);
  });

  it('shows the library count and pictures that exist', () => {
    const html = pageHtml('home', './') + pageHtml('about', './');
    expect(html).toContain(`Turn ${PUZZLE_LIBRARY.length} twisty puzzles`);
    const pictures = [...html.matchAll(/src="\.\/([^"]+)"/g)].map((m) => m[1]);
    expect(pictures.length).toBeGreaterThan(15);
    for (const p of pictures) expect(PUBLIC, p).toHaveProperty([`../public/${p}`]);
  });
});
