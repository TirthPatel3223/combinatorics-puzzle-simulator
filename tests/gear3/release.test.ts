import { describe, expect, it } from 'vitest';
import { GEAR3_CATALOG, gear3CatalogFor, getReleasedGear3Spec } from '../../src/gear3/catalog';

describe('unreleased Gear 3×3 puzzles stay off the production site', () => {
  const hiddenIds = GEAR3_CATALOG.filter((s) => s.unreleased).map((s) => s.id);

  it('marks exactly the Geary, Valentine, Extreme and Ultimate Gear Cubes as unreleased', () => {
    expect([...hiddenIds].sort()).toEqual([
      'gear-cube-extreme',
      'gear-cube-ultimate',
      'geary-cube',
      'valentine-gear-cube',
    ]);
  });

  it('removes unreleased puzzles from the production catalog', () => {
    const production = gear3CatalogFor(true);
    for (const id of hiddenIds) expect(production.some((s) => s.id === id)).toBe(false);
    expect(production.length).toBe(GEAR3_CATALOG.length - hiddenIds.length);
  });

  it('keeps every puzzle in the development catalog', () => {
    expect(gear3CatalogFor(false)).toHaveLength(GEAR3_CATALOG.length);
  });

  it('sends a hidden puzzle id back to the first released puzzle', () => {
    const production = gear3CatalogFor(true);
    for (const id of hiddenIds) {
      expect(getReleasedGear3Spec(id, production).id).toBe(production[0].id);
    }
  });

  it('keeps the default puzzle (first catalog entry) released', () => {
    expect(gear3CatalogFor(true)[0].id).toBe(GEAR3_CATALOG[0].id);
  });
});
