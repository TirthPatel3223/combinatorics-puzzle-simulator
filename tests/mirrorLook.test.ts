import Module, { type ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { ASSORTED } from '../src/assorted/ids';
import { specOf as assorted } from '../src/assorted/specs';
import { BANDAGED } from '../src/bandaged/ids';
import { specOf as bandaged } from '../src/bandaged/specs';
import { CUBEMODS } from '../src/cubemods/ids';
import { specOf as cubemods } from '../src/cubemods/specs';
import { GRID_MODS } from '../src/gridmods/ids';
import { specOf as gridmods } from '../src/gridmods/specs';
import { type Vec3, dot, length } from '../src/puzzle/vec';
import { REMOLD_IDS } from '../src/remold/ids';
import { specOf as remold } from '../src/remold/specs';
import { bodyData, type Surface } from '../src/render/fillet';
import { type FittedFace, type Growing, addStickers } from '../src/render/fitted';
import { BLACK, SILVER, silver } from '../src/render/silver';
import { SHAPE_MODS } from '../src/shapemods/ids';
import { specOf as shapemods } from '../src/shapemods/specs';
import { PUZZLE_LIBRARY } from '../src/ui/puzzleLibrary';

/** What the test needs to know of a spec, whatever its engine. */
interface Dressed {
  readonly colors: readonly string[];
  readonly look: { readonly plastic: string; readonly silver?: true };
}
const ids = (list: readonly (string | { readonly id: string })[]) => list.map((x) => (typeof x === 'string' ? x : x.id));
const SPECS = new Map<string, () => Dressed>([
  ...ids(ASSORTED).map((id) => [id, () => assorted(id as never)] as const),
  ...ids(BANDAGED).map((id) => [id, () => bandaged(id as never)] as const),
  ...ids(CUBEMODS).map((id) => [id, () => cubemods(id as never)] as const),
  ...ids(GRID_MODS).map((id) => [id, () => gridmods(id as never)] as const),
  ...ids(REMOLD_IDS).map((id) => [id, () => remold(id as never)] as const),
  ...ids(SHAPE_MODS).map((id) => [id, () => shapemods(id as never)] as const),
]);

/** Called a ghost by its maker only. */
const NOT = new Set(['ghost-hand-phoenix-3x3']);
/** Mirrors and ghosts whose names do not say so. */
const ALSO = ['bump-meson-cube-6x6-xu-mod', 'calvins-irregular-cube', 'golden-dodecahedron', 'lam-curvy-square-5', 'lee-square-2-barrel', 'mfjs-asymmetric-cube', 'shengshou-crazy-tower', 'yj-inequilateral-3x3'];
const NAMED = PUZZLE_LIBRARY.filter((p) => /ghost|mirror/i.test(p.title) && !NOT.has(p.id)).map((p) => p.id as string);

describe('mirror and ghost puzzles', () => {
  it.each([...new Set([...NAMED, ...ALSO])])('%s is black with silver stickers', (id) => {
    const spec = SPECS.get(id)?.();
    expect(spec, 'its engine').toBeDefined();
    expect(spec!.look.silver).toBe(true);
    expect(spec!.look.plastic).toBe(BLACK);
    expect(spec!.colors).toEqual([SILVER]);
  });
});

describe('stickers cut to the piece', () => {
  let wasm: ManifoldToplevel;
  beforeAll(async () => {
    wasm = await Module();
    wasm.setup();
  });
  const look = silver(0.05);
  const margin = look.border - 0.003 - look.round;
  const empty = (): Growing => ({ positions: [], normals: [], paint: [], indices: [] });
  const points = ({ positions }: Growing): Vec3[] => Array.from({ length: positions.length / 3 }, (_, i) => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]]);

  it('has one margin on all sides of a pointed face, and hardly blunts the point', () => {
    const corners: [number, number][] = [[0, 0], [1, 0], [0, 0.35]];
    const mesh = new wasm.CrossSection([corners]).extrude(0.2).getMesh();
    const data = bodyData(mesh, [], new Map());
    const n: Vec3 = [0, 0, 1];
    const face: FittedFace = { plane: { n, d: 0.2 }, gap: (p) => p[2] - 0.2, normal: () => n, paint: 0 };
    const out = empty();
    addStickers(wasm, out, data, [face], look);
    const top = points(out);
    expect(top.length).toBeGreaterThan(6);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 3];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const inside = top.map(([x, y]) => ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l);
      expect(Math.min(...inside)).toBeCloseTo(margin, 3);
    });
    // The sharp corner at (1, 0): as far from it as the margin asks, and a little for the rounding.
    const half = Math.atan(0.35) / 2;
    const away = Math.min(...top.map(([x, y]) => Math.hypot(1 - x, y)));
    expect(away).toBeLessThan((margin + look.corner) / Math.sin(half) - look.corner + 1e-3);
  });

  it('does the same on a curved face', () => {
    // A quarter of a drum: its round side runs from the x axis to the y axis and from z = 0 to z = 0.6.
    const drum = wasm.Manifold.cylinder(0.6, 1, 1, 96).intersect(wasm.Manifold.cube([2, 2, 2]));
    const normal = (p: Vec3): Vec3 => {
      const r = Math.hypot(p[0], p[1]) || 1;
      return [p[0] / r, p[1] / r, 0];
    };
    const raw = drum.getMesh();
    const flat = bodyData(raw, [] as Surface[], new Map());
    // On the round side the normals are those of the round.
    const normals = Float32Array.from(flat.normals);
    for (let i = 0; i < normals.length / 3; i++) {
      const p: Vec3 = [flat.positions[3 * i], flat.positions[3 * i + 1], flat.positions[3 * i + 2]];
      const own: Vec3 = [normals[3 * i], normals[3 * i + 1], normals[3 * i + 2]];
      if (dot(own, normal(p)) > 0.99 && Math.abs(length([p[0], p[1], 0]) - 1) < 1e-3) normals.set(normal(p), 3 * i);
    }
    const face: FittedFace = { gap: (p) => Math.hypot(p[0], p[1]) - 1, normal, paint: 0 };
    const out = empty();
    addStickers(wasm, out, { ...flat, normals }, [face], look);
    const all = points(out);
    expect(all.length).toBeGreaterThan(20);
    const least = (f: (p: Vec3) => number) => Math.min(...all.map(f));
    expect(least((p) => p[2])).toBeCloseTo(margin, 2);
    expect(least((p) => 0.6 - p[2])).toBeCloseTo(margin, 2);
    expect(least((p) => Math.atan2(p[1], p[0]))).toBeCloseTo(margin, 2);
    expect(least((p) => Math.PI / 2 - Math.atan2(p[1], p[0]))).toBeCloseTo(margin, 2);
  });
});
