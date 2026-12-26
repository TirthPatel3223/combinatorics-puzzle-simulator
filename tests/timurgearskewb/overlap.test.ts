import type { Manifold } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Mat3 } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { BODIES, bodyMatrix } from '../../src/timurgearskewb/bodies';
import { EDGE_MM } from '../../src/timurgearskewb/config';
import { CORNERS } from '../../src/timurgearskewb/geometry';
import { type Move, SPIN, parseAlgorithm } from '../../src/timurgearskewb/notation';
import { type PartKind, PART_KINDS, buildParts, defaultFillet, roundedSolid } from '../../src/timurgearskewb/render/solids';
import { TimurGearSkewbState } from '../../src/timurgearskewb/state';

const MM3 = (EDGE_MM / 2) ** 3;
let solids: Record<PartKind, Manifold>;
let rounded: Record<PartKind, Manifold>;
beforeAll(async () => {
  const wasm = await loadManifoldKernel();
  const parts = buildParts(wasm, (m) => m);
  // Rounding only takes plastic away, so what holds for the sharp bodies holds for the rounded ones.
  solids = Object.fromEntries(PART_KINDS.map((k) => [k, parts[k].solid])) as typeof solids;
  rounded = Object.fromEntries(PART_KINDS.map((k) => [k, roundedSolid(parts[k], defaultFillet())])) as typeof solids;
}, 60000);
const place = (m: Manifold, r: Mat3) => m.transform([r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, 0, 0, 0, 1]);

/** Overlaps in mm³ between any two bodies, by pair of kinds. */
export function overlaps(s: TimurGearSkewbState, m: Move | null = null, t = 0): Map<string, number> {
  const placed = BODIES.map((b) => {
    const solid = place(solids[b.part], bodyMatrix(s, b, m, t));
    return { b, solid, box: solid.boundingBox() };
  });
  const out = new Map<string, number>();
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      const [a, b] = [placed[i], placed[j]];
      if ([0, 1, 2].some((k) => a.box.min[k] > b.box.max[k] || b.box.min[k] > a.box.max[k])) continue;
      const x = a.solid.intersect(b.solid);
      const v = x.volume() * MM3;
      x.delete();
      const key = [a.b.part, b.b.part].sort().join('+');
      if (v > 1e-6) out.set(key, Math.max(out.get(key) ?? 0, v));
    }
  for (const p of placed) p.solid.delete();
  return out;
}
const after = (text: string) => TimurGearSkewbState.solved().applyAll(parseAlgorithm(text) as Move[]);
const worst = (o: Map<string, number>) => Math.max(0, ...o.values());

describe('Timur Gear Skewb: parts keep clear of each other', () => {
  it('each part is one solid', () => {
    for (const k of PART_KINDS) {
      expect(solids[k].decompose(), k).toHaveLength(1);
      expect(rounded[k].decompose(), k).toHaveLength(1);
      // and rounding takes off a rim, not a post
      expect(rounded[k].volume() / solids[k].volume(), k).toBeGreaterThan(0.93);
      expect(rounded[k].boundingBox().max[2], k).toBeCloseTo(solids[k].boundingBox().max[2], 2);
      expect(rounded[k].subtract(solids[k]).volume() * MM3, k).toBeLessThan(0.01);
    }
  });
  it('at rest, with gears at every tooth', () => {
    for (const text of ['', 'UFR', 'G', "UFL' DFR UBL G2"]) expect(worst(overlaps(after(text))), text).toBeLessThan(0.01);
  });
  it('through a whole turn of a pronged and of a tall corner, and while the gears run', () => {
    const report: string[] = [];
    let max = 0;
    for (const [from, corner] of [['', 0], ["UBR DFL'", 1], ['', SPIN]] as const) {
      const s = after(from);
      for (let i = 1; i < 24; i++) {
        const o = overlaps(s, { corner, dir: 1 }, i / 24);
        max = Math.max(max, worst(o));
        if (o.size) report.push(`${corner === SPIN ? 'G' : CORNERS[corner].name} ${i}/24 ${[...o].map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ')}`);
      }
    }
    expect(max, report.join('\n')).toBeLessThan(0.01);
  }, 120000);
});
