import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { CUBE_GROUP, FACE_NORMAL, UF_FRAME, rotAxisAngle } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { GEAR_SPIN_PER_HALF_RAD, QUARTER_RAD, SLICE_RATIO } from '../../src/gear3/moves';
import { meshVolume, toManifold } from '../../src/gear3/render/ballSolid';
import { buildLanlanStickerSolids, lanlanShape, lanlanShell } from '../../src/gear3/render/lanlan';
import { type Gear3Geometry, buildGear3Geometry, buildGear3Solids } from '../../src/gear3/render/pieces';
import { shellHit } from '../../src/gear3/render/shellSolid';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../../src/puzzle/vec';
import type { BodyData } from '../../src/render/fillet';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

const toMat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
/** Largest overlap allowed between two parts, in model units³ (1 unit = 30 mm): nothing but rounding noise. */
const LIMIT = 1e-8;

interface Item {
  m: Manifold;
  owner: string;
}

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
      if (v > vol) [vol, pair] = [v, `${items[i].owner} x ${items[j].owner}`];
    }
  }
  return { vol, pair };
}

export interface LanlanFacts {
  readonly id: string;
  /** Stickers on all corners, centres, edge bases and gears. */
  readonly stickers: readonly [number, number, number, number];
  readonly colours: number;
}

/** The checks every LanLan gear shape has to pass. */
export function checkLanlan({ id, stickers, colours }: LanlanFacts): void {
  describe(id, () => {
    const model = buildGear3Model(getGear3Spec(id));
    const shape = lanlanShape(model.spec.shape);
    const shell = lanlanShell(shape);
    let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
    let geo: Gear3Geometry;
    beforeAll(async () => {
      wasm = await loadManifoldKernel();
      geo = buildGear3Geometry(wasm, model);
    }, 60_000);

    it('has every sticker of the real puzzle, each on the face of its colour', () => {
      const count = { corner: 0, centre: 0, edge: 0, gear: 0 };
      const seen = new Set<string>();
      const check = (part: Gear3Geometry['parts'][number], ori: number, key: keyof typeof count): void => {
        count[key] += part.stickers.length;
        expect(part.volume, key).toBeGreaterThan(0.004);
        for (const s of part.stickers) {
          seen.add(s.color);
          // Every point of a sticker looks at its own face.
          const faces = new Set<string>();
          for (let i = 0; i < s.positions.length; i += 3 * 17) {
            const at = mat3Vec(CUBE_GROUP.elements[ori], normalize([s.positions[i], s.positions[i + 1], s.positions[i + 2]]));
            faces.add(shape.faces[shellHit(shell, at).face].color);
          }
          expect([...faces]).toEqual([s.color]);
        }
      };
      for (const p of model.pieces) {
        check(geo.parts[p.id], p.homeOri, p.kind);
        if (p.kind === 'edge') check(geo.cogs[p.edgeIndex]!, p.homeOri, 'gear');
      }
      expect(Object.values(count)).toEqual([...stickers]);
      expect(seen.size).toBe(colours);
    });

    it('all bodies and stickers are closed, outward-facing solids with matching normals', () => {
      const meshes = new Map<Float32Array, { name: string; mesh: BodyData }>();
      const add = (name: string, part: Gear3Geometry['parts'][number]): void =>
        part.stickers.forEach((mesh, i) => meshes.set(mesh.positions, { name: `${name} sticker ${i}`, mesh }));
      const bodies = new Map<Float32Array, { name: string; mesh: BodyData }>();
      model.pieces.forEach((p) => {
        add(p.name, geo.parts[p.id]);
        bodies.set(geo.parts[p.id].body.positions, { name: p.name, mesh: geo.parts[p.id].body });
        if (p.kind !== 'edge') return;
        add(`${p.name} gear`, geo.cogs[p.edgeIndex]!);
        bodies.set(geo.cogs[p.edgeIndex]!.body.positions, { name: `${p.name} gear`, mesh: geo.cogs[p.edgeIndex]!.body });
      });
      for (const { name, mesh } of meshes.values()) {
        const v = meshVolume(mesh);
        expect(v, name).toBeGreaterThan(0);
        const solid = toManifold(wasm, mesh);
        expect(solid.status(), name).toBe('NoError');
        expect(solid.volume(), name).toBeCloseTo(v, 5);
        expect(solid.genus(), name).toBe(0);
        solid.delete();
      }
      for (const { name, mesh } of [...meshes.values(), ...bodies.values()]) {
        const { positions: p, normals: n, indices: x } = mesh;
        let bad = 0;
        let off = 0;
        for (let t = 0; t < x.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => x[t + k] * 3);
          const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
          const w = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
          const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
          const l = Math.hypot(...g);
          if (l < 2e-6) continue; // slivers have no reliable direction
          for (const q of [a, b, c]) {
            const cos = (g[0] * n[q] + g[1] * n[q + 1] + g[2] * n[q + 2]) / l;
            if (Math.abs(Math.hypot(n[q], n[q + 1], n[q + 2]) - 1) > 1e-4 || cos <= 0) bad += l / 2;
            // The hidden undersides are flat facets with the normals of a sphere: they only have to face inwards.
            const down = n[q] * p[q] + n[q + 1] * p[q + 1] + n[q + 2] * p[q + 2] < -0.999 * Math.hypot(p[q], p[q + 1], p[q + 2]);
            if (!down && cos < Math.cos((45 * Math.PI) / 180)) off += l / 2;
          }
        }
        expect(bad, `${name}: inside out`).toBeLessThan(1e-4);
        expect(off, `${name}: shading`).toBeLessThan(2e-3);
      }
    });

    it('every piece is one solid, and no part passes through another (solved, one move, scrambled, mid-turn)', () => {
      scoped((keep) => {
        const solids = buildGear3Solids(wasm, keep, model);
        const vinyl = buildLanlanStickerSolids(wasm, keep, model);
        for (const s of [...solids.parts, ...solids.cogs]) {
          const list = s!.decompose();
          expect(list).toHaveLength(1);
          list.forEach((m) => m.delete());
        }
        const place = (out: Item[], pid: number, gear: boolean, d: Mat3): void => {
          const p = model.pieces[pid];
          const owner = gear ? `${p.name}.gear` : p.name;
          const body = gear ? solids.cogs[p.edgeIndex]! : solids.parts[pid];
          for (const m of [body, ...(gear ? vinyl.cogs[p.edgeIndex] : vinyl.parts[pid])]) out.push({ m: keep(m.transform(toMat4(d))), owner });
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
        const mixed = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(123)));
        check(pose(mixed), 'scrambled');

        // Turning from the scrambled state too: the pieces of these bodies differ from place to place.
        for (const [st, face, times] of [
          [Gear3State.solved(model), 'R', [0.07, 0.125, 0.25, 0.375, 0.44]],
          [mixed, 'U', [0.1, 0.3]],
        ] as const) {
          const { layer, slice } = st.movingParts(face);
          const axis = FACE_NORMAL[face];
          for (const t of times) {
            const outer = rotAxisAngle(axis, -QUARTER_RAD * 2 * t);
            const middle = rotAxisAngle(axis, -QUARTER_RAD * 2 * SLICE_RATIO * t);
            const [c, s] = [Math.cos(GEAR_SPIN_PER_HALF_RAD * t), Math.sin(GEAR_SPIN_PER_HALF_RAD * t)];
            const spin = mat3Mul(mat3Mul(UF_FRAME, [c, -s, 0, s, c, 0, 0, 0, 1]), mat3Transpose(UF_FRAME));
            const out: Item[] = [{ m: solids.core, owner: 'core' }];
            for (const p of model.pieces) {
              const back = mat3Transpose(CUBE_GROUP.elements[p.homeOri]);
              const m: Mat3 = layer.includes(p.id) ? outer : slice.includes(p.id) ? middle : [1, 0, 0, 0, 1, 0, 0, 0, 1];
              const base = st.baseMatrix(p.id);
              place(out, p.id, false, mat3Mul(m, mat3Mul(base, back)));
              if (p.kind !== 'edge') continue;
              const cog = st.cogMatrix(p.edgeIndex);
              place(out, p.id, true, mat3Mul(m, mat3Mul(slice.includes(p.id) ? mat3Mul(cog, spin) : cog, back)));
            }
            check(out, `mid-turn ${face}2 t=${t}`);
          }
        }
      });
    }, 300_000);
  });
}

