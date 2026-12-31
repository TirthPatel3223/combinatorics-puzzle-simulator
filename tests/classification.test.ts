import { describe, expect, it } from 'vitest';
import { ASSORTED } from '../src/assorted/ids';
import { specOf as assortedSpec } from '../src/assorted/specs';
import { BANDAGED } from '../src/bandaged/ids';
import { specOf as bandagedSpec } from '../src/bandaged/specs';
import { CLOCKS } from '../src/clocks/ids';
import { CUBEMODS } from '../src/cubemods/ids';
import { specOf as cubemodSpec } from '../src/cubemods/specs';
import { DODECA_SPECS } from '../src/dodeca/specs';
import { GEAR3_CATALOG } from '../src/gear3/catalog';
import { GEM_SPECS } from '../src/gem/specs';
import { GRID_MODS } from '../src/gridmods/ids';
import { specOf as gridmodSpec } from '../src/gridmods/specs';
import { SPECS as ICOSA_SPECS } from '../src/icosa/specs';
import { MIXUP_CATALOG } from '../src/mixup/catalog';
import { OCTA_SPECS } from '../src/octahedra/specs';
import { PRISMS } from '../src/prisms/ids';
import { specOf as prismSpec } from '../src/prisms/specs';
import { type Vec3, dot, normalize } from '../src/puzzle/vec';
import { REMOLDS } from '../src/remold/ids';
import { specOf as remoldSpec } from '../src/remold/specs';
import { SHAPE_MODS } from '../src/shapemods/ids';
import { specOf as shapemodSpec } from '../src/shapemods/specs';
import { tetraModel } from '../src/tetra/pieces';
import { TETRA_IDS } from '../src/tetra/specs';
import { CLASSIFICATION, type LibraryCategoryId } from '../src/ui/classification';
import { PUZZLE_LIBRARY } from '../src/ui/puzzleLibrary';

const categoryOf = new Map(PUZZLE_LIBRARY.map((e) => [e.id, e.category]));
const idsIn = (category: LibraryCategoryId) => PUZZLE_LIBRARY.filter((e) => e.category === category).map((e) => e.id);

describe('the groups of the library', () => {
  it('gives every puzzle exactly one place, and no place to a puzzle that is not there', () => {
    const placed = CLASSIFICATION.flatMap((c) => c.sections.flatMap((s) => [...s.puzzles] as string[]));
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual(PUZZLE_LIBRARY.map((e) => (e.cuboidId && e.tabId === 'cuboids' ? `cuboid:${e.cuboidId}` : e.mixupId ? `mixup:${e.mixupId}` : e.gear3Id ? `gear3:${e.gear3Id}` : e.id)).sort());
  });

  it('lists the library category by category and section by section', () => {
    const order = CLASSIFICATION.flatMap((c) => c.sections.map((s) => `${c.id}/${s.name}`));
    expect(new Set(order).size).toBe(order.length);
    const seen = PUZZLE_LIBRARY.map((e) => order.indexOf(`${e.category}/${e.subGroup}`));
    expect(seen).not.toContain(-1);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(seen).size).toBe(order.length);
  });

  it('has no catch-all and no group that is too big to look through', () => {
    for (const c of CLASSIFICATION) {
      expect(c.turns.length, c.id).toBeGreaterThan(30);
      for (const s of c.sections) {
        expect(s.name, c.id).not.toMatch(/^(other|others|misc.*|more.*|various)$/i);
        expect(s.puzzles.length, s.name).toBeLessThanOrEqual(36);
      }
    }
  });
});

describe('a puzzle stands with its family', () => {
  it('has all cubes with equal sides in one section, by size, and the other cuboids in theirs', () => {
    const plain = (id = '') => /^(\d+)x\1x\1$/.test(id);
    const cubes = PUZZLE_LIBRARY.filter((p) => p.tabId === 'cuboids' && plain(p.cuboidId));
    expect(new Set(cubes.map((e) => `${e.category}/${e.subGroup}`)).size).toBe(1);
    expect(cubes.map((e) => parseInt(e.cuboidId!, 10))).toEqual(cubes.map((_, i) => i + 2));
    for (const e of PUZZLE_LIBRARY.filter((p) => p.tabId === 'cuboids' && !plain(p.cuboidId))) expect(e.category, e.id).toBe(/-super/.test(e.cuboidId!) && e.cuboidId !== '1x3x3-super' ? 'crazy' : 'cuboids');
  });

  it('keeps circles, mirrors and Bermudas in one place each', () => {
    // A name may hold two of these words; the shape mods keep the crazy Fisher and Windmill Cubes, the gears their own.
    for (const e of PUZZLE_LIBRARY) {
      if (/bermuda/i.test(e.title)) expect(e.category, e.id).toBe('bermuda');
      else if (/mirror|ghost/i.test(e.title) && !/camouflage/i.test(e.title)) expect(e.category, e.id).toBe('mirrors');
      else if (/^(?!.*(fisher|windmill|gear|chopper|pyraminx$)).*\bcrazy\b/i.test(e.title)) expect(e.category, e.id).toBe('crazy');
      if (/dayan gem/i.test(e.title)) expect(e.subGroup, e.id).toBe('DaYan Gem Cubes');
    }
  });

  it('puts whole families of engines into their category', () => {
    for (const { id } of CLOCKS) expect(categoryOf.get(id), id).toBe('clocks');
    expect(idsIn('clocks')).toHaveLength(CLOCKS.length);
    for (const e of PUZZLE_LIBRARY.filter((p) => p.gear3Id)) expect(e.category, e.id).toBe('gears');
    expect(GEAR3_CATALOG.length).toBeGreaterThan(3);
    for (const e of PUZZLE_LIBRARY.filter((p) => p.mixupId)) expect(e.category, e.id).toBe('mixups');
    expect(MIXUP_CATALOG.length).toBeGreaterThan(30);
    // More than one body in a puzzle: joined, or a pair of mirrors.
    for (const { id } of BANDAGED) {
      const bodies = bandagedSpec(id, null).bodies ?? [];
      if (bodies.length > 1) expect(['joined', 'mirrors'], id).toContain(categoryOf.get(id));
    }
  });

  /** The lines the parts of a puzzle turn round, with the smallest turn of each as a share of a full one. */
  function linesOf(turns: readonly (readonly [axis: Vec3, order: number])[]): number[] {
    const lines: { n: Vec3; order: number }[] = [];
    for (const [axis, order] of turns) {
      const n = normalize(axis);
      const line = lines.find((l) => Math.abs(dot(l.n, n)) > 0.9999);
      if (line) line.order = Math.max(line.order, order);
      else lines.push({ n, order });
    }
    return lines.map((l) => Math.round(l.order * 100) / 100);
  }
  const byGrips = (id: string, grips: readonly { readonly axis: Vec3; readonly degrees: number }[]) => [id, linesOf(grips.map((g) => [g.axis, 360 / (g.degrees || 360)]))] as const;
  const byRows = (spec: { readonly id: string; readonly rows: readonly { readonly grips: readonly { readonly n: Vec3; readonly order: number }[] }[] }) =>
    [spec.id, linesOf(spec.rows.flatMap((r) => r.grips).map((g) => [g.n, g.order]))] as const;
  const LINES = new Map<string, readonly number[]>([
    ...REMOLDS.map(({ id }) => byGrips(id, remoldSpec(id).grips.filter((g) => !g.odd))),
    ...SHAPE_MODS.map(({ id }) => byGrips(id, shapemodSpec(id).grips)),
    ...CUBEMODS.map(({ id }) => byGrips(id, cubemodSpec(id).grips)),
    ...ASSORTED.map(({ id }) => byGrips(id, assortedSpec(id).grips)),
    ...PRISMS.map(({ id }) => byGrips(id, prismSpec(id).grips)),
    ...GRID_MODS.map(({ id }) => byGrips(id, gridmodSpec(id).grips)),
    ...BANDAGED.map(({ id }) => byGrips(id, bandagedSpec(id, null).grips)),
    ...Object.values(DODECA_SPECS).map((s) => [s.id, linesOf(s.grips.map((g) => [g.n, g.order]))] as const),
    ...TETRA_IDS.map((id) => byRows(tetraModel(id).spec)),
    ...Object.values(OCTA_SPECS).map(byRows),
    ...Object.values(GEM_SPECS).map(byRows),
    ...ICOSA_SPECS.map((s) => [s.id, linesOf(s.families.flatMap((f) => f.axes.map((a) => [a.a, f.order] as const)))] as const),
  ]);

  /** What the lines of a category look like, where one mechanism makes the family, and the puzzles that are known to be different. */
  const RULES: Partial<Record<LibraryCategoryId, { readonly fits: (lines: readonly number[]) => boolean; readonly but?: readonly string[] }>> = {
    // The slip cube also slides along its corners and edges.
    cubes: { fits: (l) => l.length === 3, but: ['verypuzzle-slip-3x3'] },
    // Three lines as in a cube, or a prism's own one and three across it. The sides of the Star Barrel turn by 180° but also stop halfway.
    cuboids: { fits: (l) => l.length === 3 || l.filter((o) => o === 2).length === l.length - 1 || l.every((o) => o === 2), but: ['yj-star-barrel'] },
    shapemods: { fits: (l) => l.length <= 3 },
    bandaged: { fits: (l) => l.length <= 3 },
    // The leaves of the Maple Leaf Skewb turn as well; the Domino Skewb is a Skewb inside a flat box.
    skewbs: { fits: (l) => l.length === 4 && l.filter((o) => o % 3 === 0).length >= 3, but: ['mfjs-maple-leaf-skewb', 'ze-domino-skewb'] },
    corners: { fits: (l) => l.length === 4 && l.every((o) => o === 3), but: ['ze-circle-compy'] },
    megaminxes: { fits: (l) => l.length === 6 && l.filter((o) => o === 5 || o === 10).length >= 3 },
    // Dodecahedra and icosahedra: their corners, edges or faces. The clovers count each side of an edge, with other turns by jumbling.
    solids: { fits: (l) => [6, 10, 15].includes(l.length) && new Set(l).size === 1, but: ['fangshi-limcube-void-star-wheel', 'verypuzzle-clover-dodecahedron', 'verypuzzle-clover-icosahedron-d1'] },
    // The Crazy Choppers are balls with the axes of a cube.
    balls: { fits: (l) => l.length >= 10, but: ['verypuzzle-crazy-chopper', 'verypuzzle-crazy-chopper-f1'] },
    mixups: { fits: (l) => l.includes(8) && l.every((o) => o === 8 || o === 4) },
    tilted: { fits: (l) => l.length >= 6 },
  };
  it.each(Object.entries(RULES))('%s', (category, { fits, but = [] }) => {
    const own = idsIn(category as LibraryCategoryId).filter((id) => LINES.has(id));
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter((id) => !fits(LINES.get(id)!) && !but.includes(id)).map((id) => `${id}: ${LINES.get(id)}`)).toEqual([]);
    // An exception that is none any more has to go.
    expect(but.filter((id) => fits(LINES.get(id)!))).toEqual([]);
  });
});
