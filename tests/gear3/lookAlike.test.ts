import { beforeAll, describe, expect, it } from 'vitest';
import { GEAR3_CATALOG } from '../../src/gear3/catalog';
import { CUBE_GROUP } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { buildGear3Geometry } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import type { BodyData } from '../../src/render/fillet';
import { loadManifoldKernel } from '../../src/render/manifold';

/** States per puzzle; all 1,327,104 were checked once with 2_000_000 (15 s each). */
const STATES = 25_000;

/** Every state the turns of three neighbouring sides reach (the opposite sides only add whole-puzzle rotations). */
function* states(start: Gear3State, limit: number): Generator<Gear3State> {
  const key = (s: Gear3State): string => String.fromCharCode(...s.ori.map((x) => x + 40), ...s.spin.map((x) => x + 40));
  const seen = new Set<string>([key(start)]);
  const queue = [start];
  for (const s of queue) {
    yield s;
    if (--limit === 0) return;
    for (const face of ['U', 'R', 'F'] as const) {
      const next = s.clone();
      next.apply({ face, amount: 2 });
      const k = key(next);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push(next);
    }
  }
}

/** Middle and spread of a sticker, weighted by area: together they tell where it lies and how it stands. */
function outlineOf({ positions: p, indices: x }: BodyData): { mid: Vec3; spread: Mat3 } {
  let area = 0;
  const mid = [0, 0, 0];
  const m = new Array<number>(9).fill(0);
  for (let t = 0; t < x.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => p[3 * x[t + k] + j]));
    const [u, v] = [b.map((q, j) => q - a[j]), c.map((q, j) => q - a[j])];
    const w = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    const g = [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3);
    area += w;
    for (let i = 0; i < 3; i++) {
      mid[i] += w * g[i];
      for (let j = 0; j < 3; j++) m[3 * i + j] += w * g[i] * g[j];
    }
  }
  return { mid: mid.map((q) => q / area) as unknown as Vec3, spread: m.map((q) => q / area) as unknown as Mat3 };
}

describe('the seven LanLan shapes are solved exactly when they look solved', () => {
  let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
  beforeAll(async () => {
    wasm = await loadManifoldKernel();
  }, 30_000);

  it.each(GEAR3_CATALOG.filter((s) => s.family === 'lanlan'))('$id', (spec) => {
    const model = buildGear3Model(spec);
    const geo = buildGear3Geometry(wasm, model);
    const own = model.pieces.flatMap((p) => [
      ...geo.parts[p.id].stickers.map((s) => ({ p, gear: false, color: s.color, ...outlineOf(s) })),
      ...(p.kind === 'edge' ? geo.cogs[p.edgeIndex]!.stickers.map((s) => ({ p, gear: true, color: s.color, ...outlineOf(s) })) : []),
    ]);
    const turned = (m: Mat3, s: (typeof own)[number]) => ({ color: s.color, mid: mat3Vec(m, s.mid), spread: mat3Mul(m, mat3Mul(s.spread, mat3Transpose(m))) });
    const home = own.map((s) => turned(CUBE_GROUP.elements[s.p.homeOri], s));
    const close = (a: readonly number[], b: readonly number[]): boolean => a.every((x, i) => Math.abs(x - b[i]) < 0.006);
    // The whole puzzle may be turned.
    const looksSolved = (st: Gear3State): boolean =>
      CUBE_GROUP.elements.some((whole) =>
        own.every((s) => {
          const now = turned(mat3Mul(whole, s.gear ? st.cogMatrix(s.p.edgeIndex) : st.baseMatrix(s.p.id)), s);
          return home.some((h) => h.color === now.color && close(h.mid, now.mid) && close(h.spread, now.spread));
        }),
      );
    let solved = 0;
    let wrong = 0;
    let all = 0;
    for (const s of states(Gear3State.solved(model), STATES)) {
      const looks = looksSolved(s);
      all++;
      if (looks) solved++;
      if (looks !== s.isSolved()) wrong++;
    }
    if (STATES > 1e6) console.log(spec.id, 'states', all, 'look solved', solved);
    expect(wrong).toBe(0);
    expect(solved).toBeGreaterThan(0);
  }, 400_000);
});
