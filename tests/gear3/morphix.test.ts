import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { CUBE_GROUP, FACE_NORMAL, UF_FRAME, rotAxisAngle } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { GEAR_SPIN_PER_HALF_RAD, QUARTER_RAD, SLICE_RATIO } from '../../src/gear3/moves';
import { meshVolume, toManifold } from '../../src/gear3/render/ballSolid';
import { MORPHIX, MORPHIX_COLORS, buildMorphixParts, buildMorphixStickerSolids } from '../../src/gear3/render/morphix';
import { TETRA_FACES, pillowRadius } from '../../src/gear3/render/morphixSolid';
import { buildGear3Geometry, buildGear3Solids } from '../../src/gear3/render/pieces';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 30_000);

const toMat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
/** Largest overlap allowed between two parts, in model units³ (1 unit = 30 mm): nothing but rounding noise. */
const LIMIT = 1e-8;

interface Item { m: Manifold; owner: string }

function worstOverlap(items: readonly Item[]): { vol: number; pair: string } {
  const boxes = items.map((i) => i.m.boundingBox());
  let vol = 0;
  let pair = '';
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (items[i].owner === items[j].owner) continue; // a sticker lies on its own body
      if ([0, 1, 2].some((k) => boxes[i].max[k] < boxes[j].min[k] || boxes[j].max[k] < boxes[i].min[k])) continue;
      const x = items[i].m.intersect(items[j].m);
      const v = x.volume();
      x.delete();
      if (v > vol) {
        vol = v;
        pair = `${items[i].owner} x ${items[j].owner}`;
      }
    }
  }
  return { vol, pair };
}

describe('Gear Mastermorphix — photo-fitted geometry', () => {
  const model = buildGear3Model(getGear3Spec('gear-mastermorphix'));

  it('is the 2012 puzzle, 82.5 mm high, with stickered edge bases', () => {
    expect(model.spec.year).toBe(2012);
    expect(model.spec.stickeredEdgeBases).toBe(true);
    expect(model.spec.supercubeCentres).toBe(true);
    // From the middle of a face to the opposite tip.
    const height = pillowRadius(TETRA_FACES[0], MORPHIX.pillow) + pillowRadius(TETRA_FACES[0].map((x) => -x) as unknown as Vec3, MORPHIX.pillow);
    expect(height * 30).toBeCloseTo(82.55, 0);
  });

  it('has 64 stickers, 16 per colour, each on the face of its colour', () => {
    const geo = buildGear3Geometry(wasm, model);
    expect(geo.parts).toHaveLength(26);
    const perColor = new Map<string, number>();
    const perPiece = new Map<string, number>();
    const check = (part: (typeof geo.parts)[number], ori: number, key: string): void => {
      perPiece.set(key, (perPiece.get(key) ?? 0) + part.stickers.length);
      expect(part.volume, key).toBeGreaterThan(0.004);
      for (const s of part.stickers) {
        perColor.set(s.color, (perColor.get(s.color) ?? 0) + 1);
        const mid = [0, 1, 2].map((k) => s.positions.reduce((a, x, i) => (i % 3 === k ? a + x : a), 0)) as unknown as Vec3;
        const at = mat3Vec(CUBE_GROUP.elements[ori], mid);
        const best = TETRA_FACES.map((n) => dot(n, at)).reduce((b, x, i, l) => (x > l[b] ? i : b), 0);
        expect(s.color).toBe(MORPHIX_COLORS[best]);
      }
    };
    for (const p of model.pieces) {
      check(geo.parts[p.id], p.homeOri, p.kind);
      if (p.kind === 'edge') check(geo.cogs[p.edgeIndex]!, p.homeOri, 'gear');
    }
    // 4 tips with 3 stickers and 4 plates with 1; 6 centres and 12 edge bases with 2; 12 gears with 1.
    expect(Object.fromEntries(perPiece)).toEqual({ corner: 16, centre: 12, edge: 24, gear: 12 });
    expect([...perColor.values()]).toEqual([16, 16, 16, 16]);
  }, 60_000);

  it('colours run yellow, red, blue counter-clockwise around the UFR tip, as on the real puzzle', () => {
    const [y, r, b] = TETRA_FACES;
    const turn = [y[1] * r[2] - y[2] * r[1], y[2] * r[0] - y[0] * r[2], y[0] * r[1] - y[1] * r[0]] as const;
    expect(dot(turn, b)).toBeGreaterThan(0);
  });

  const parts = buildMorphixParts();
  const meshes = Object.entries(parts).flatMap(([k, p]) => [
    ...p.black.map(({ mesh }, i) => ({ name: `${k} black ${i}`, mesh })),
    ...p.stickers.map(({ mesh }, i) => ({ name: `${k} sticker ${i}`, mesh })),
  ]);
  it.each(meshes)('$name is a closed, outward-facing solid with matching normals', ({ name, mesh }) => {
    const v = meshVolume(mesh);
    expect(v).toBeGreaterThan(0);
    const solid = toManifold(wasm, mesh);
    expect(solid.status()).toBe('NoError');
    expect(solid.volume()).toBeCloseTo(v, 5);
    expect(solid.genus()).toBe(0);
    solid.delete();
    const { positions: p, normals: n, indices: x } = mesh;
    let worst = 1;
    let under = 1; // the hidden undersides are flat facets under a sphere: they only have to face inwards
    for (let t = 0; t < x.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => x[t + k] * 3);
      const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
      const w = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
      const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...g);
      if (l < 2e-6) continue; // slivers have no reliable direction
      for (const q of [a, b, c]) {
        expect(Math.abs(Math.hypot(n[q], n[q + 1], n[q + 2]) - 1)).toBeLessThan(1e-4);
        const c = (g[0] * n[q] + g[1] * n[q + 1] + g[2] * n[q + 2]) / l;
        const down = n[q] * p[q] + n[q + 1] * p[q + 1] + n[q + 2] * p[q + 2] < -0.999 * Math.hypot(p[q], p[q + 1], p[q + 2]);
        if (down) under = Math.min(under, c);
        else worst = Math.min(worst, c);
      }
    }
    expect(under).toBeGreaterThan(0);
    // The rolled edge of the vinyl is only 0.2 mm wide, so its facets may turn further in the tight corners.
    expect(worst).toBeGreaterThan(Math.cos(((name.includes('sticker') ? 45 : 35) * Math.PI) / 180));
  });

  it('every piece is one solid, and no part ever passes through another (solved, one move, scrambled, mid-turn)', () => {
    scoped((keep) => {
      const solids = buildGear3Solids(wasm, keep, model);
      const vinyl = buildMorphixStickerSolids(wasm, keep, model);
      for (const s of [...solids.parts, ...solids.cogs]) {
        const list = s!.decompose();
        expect(list).toHaveLength(1);
        list.forEach((m) => m.delete());
      }
      const place = (out: Item[], id: number, gear: boolean, d: Mat3): void => {
        const p = model.pieces[id];
        const owner = gear ? `${p.name}.gear` : p.name;
        const body = gear ? solids.cogs[p.edgeIndex]! : solids.parts[id];
        for (const m of [body, ...(gear ? vinyl.cogs[p.edgeIndex] : vinyl.parts[id])]) out.push({ m: keep(m.transform(toMat4(d))), owner });
      };
      const pose = (st: Gear3State): Item[] => {
        const out: Item[] = [{ m: solids.core, owner: 'core' }];
        for (const p of model.pieces) {
          const back = mat3Transpose(CUBE_GROUP.elements[p.homeOri]);
          place(out, p.id, false, mat3Mul(st.baseMatrix(p.id), back));
          if (p.kind === 'edge') place(out, p.id, true, mat3Mul(st.cogMatrix(p.edgeIndex), back));
        }
        return out;
      };
      const check = (items: Item[], what: string): void => {
        const o = worstOverlap(items);
        expect(o.vol, `${what} ${o.pair}`).toBeLessThan(LIMIT);
      };
      check(pose(Gear3State.solved(model)), 'solved');
      const one = Gear3State.solved(model);
      one.apply({ face: 'R', amount: 2 });
      check(pose(one), 'after R2');
      check(pose(Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(123)))), 'scrambled');

      const face = 'R' as const;
      const { layer, slice } = Gear3State.solved(model).movingParts(face);
      const axis = FACE_NORMAL[face];
      for (const t of [0.07, 0.125, 0.25, 0.375, 0.44, 0.5]) {
        const outer = rotAxisAngle(axis, -QUARTER_RAD * 2 * t);
        const middle = rotAxisAngle(axis, -QUARTER_RAD * 2 * SLICE_RATIO * t);
        const [c, s] = [Math.cos(GEAR_SPIN_PER_HALF_RAD * t), Math.sin(GEAR_SPIN_PER_HALF_RAD * t)];
        const spin = mat3Mul(mat3Mul(UF_FRAME, [c, -s, 0, s, c, 0, 0, 0, 1]), mat3Transpose(UF_FRAME));
        const out: Item[] = [{ m: solids.core, owner: 'core' }];
        for (const p of model.pieces) {
          const home = CUBE_GROUP.elements[p.homeOri];
          const m: Mat3 = layer.includes(p.id) ? outer : slice.includes(p.id) ? middle : [1, 0, 0, 0, 1, 0, 0, 0, 1];
          place(out, p.id, false, m);
          if (p.kind === 'edge') place(out, p.id, true, slice.includes(p.id) ? mat3Mul(m, mat3Mul(home, mat3Mul(spin, mat3Transpose(home)))) : m);
        }
        check(out, `mid-turn R2 t=${t}`);
      }
    });
  }, 300_000);
});
