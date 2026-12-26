import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { CUBE_GROUP, FACE_NORMAL, UF_FRAME, rotAxisAngle } from '../../src/gear3/geometry';
import { buildGear3Model } from '../../src/gear3/model';
import { GEAR_SPIN_PER_HALF_RAD, QUARTER_RAD, SLICE_RATIO } from '../../src/gear3/moves';
import { BALL, BALL_COLORS, buildBallTileSolids } from '../../src/gear3/render/ball';
import { buildGear3Geometry, buildGear3Solids } from '../../src/gear3/render/pieces';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, mat3Mul, mat3Vec, normalize, scale } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 30_000);

const toMat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

type Box = { min: [number, number, number]; max: [number, number, number] };
const disjoint = (a: Box, b: Box): boolean =>
  a.max[0] < b.min[0] || b.max[0] < a.min[0] || a.max[1] < b.min[1] || b.max[1] < a.min[1] || a.max[2] < b.min[2] || b.max[2] < a.min[2];

/** Worst pairwise overlap volume in model units³ (1 unit = 30 mm). */
function worstOverlap(solids: readonly Manifold[]): { vol: number; pair: string } {
  const bbs = solids.map((s) => s.boundingBox());
  let vol = 0;
  let pair = '';
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      if (disjoint(bbs[i], bbs[j])) continue;
      const inter = solids[i].intersect(solids[j]);
      const v = inter.volume();
      inter.delete();
      if (v > vol) {
        vol = v;
        pair = `${i} vs ${j}`;
      }
    }
  }
  return { vol, pair };
}

/** Largest overlap allowed between two pieces, in model units³: 0.0003 mm³, i.e. nothing but rounding noise. */
const LIMIT = 1e-8;

describe("Meffert's Gear Ball (Oskar van Deventer, 2012) — photo-fitted geometry", () => {
  const model = buildGear3Model(getGear3Spec('gear-ball'));

  it('is the 80 mm stickered-base Gear Cube mechanism', () => {
    expect(model.spec.stickeredEdgeBases).toBe(true);
    expect(model.spec.designer).toContain('Deventer');
    expect(model.spec.producer).not.toMatch(/qiyi/i);
    expect(model.spec.year).toBe(2012);
    // 80 mm sphere = radius 40 mm = 1.333 model units (1 unit = 30 mm): the tallest black parts reach it.
    expect(BALL.hub.dist + BALL.hub.radius).toBeCloseTo(40 / 30, 1);
    expect(BALL.apex.dist + BALL.apex.radius).toBeCloseTo(40 / 30, 1);
  });

  it('has 26 bodies, 12 cogs and exactly 78 coloured tiles (13 per face) in the real colour scheme', () => {
    const geo = buildGear3Geometry(wasm, model);
    expect(geo.parts).toHaveLength(26);
    expect(geo.cogs.filter(Boolean)).toHaveLength(12);

    const perKind = { corner: 0, centre: 0, edge: 0 };
    const perColor = new Map<string, number>();
    for (const p of model.pieces) {
      const part = geo.parts[p.id];
      expect(part.volume, p.name).toBeGreaterThan(0.004);
      perKind[p.kind] += part.stickers.length;
      for (const s of part.stickers) perColor.set(s.color, (perColor.get(s.color) ?? 0) + 1);
      for (let i = 0; i < part.body.normals.length; i += 3) {
        expect(Math.hypot(part.body.normals[i], part.body.normals[i + 1], part.body.normals[i + 2])).toBeCloseTo(1, 3);
      }
    }
    let cogTiles = 0;
    for (const c of geo.cogs) {
      expect(c!.volume).toBeGreaterThan(0.004);
      cogTiles += c!.stickers.length;
      for (const s of c!.stickers) perColor.set(s.color, (perColor.get(s.color) ?? 0) + 1);
    }
    expect(perKind).toEqual({ corner: 24, centre: 6, edge: 24 }); // crosses, centres, Pi bases
    expect(cogTiles).toBe(24); // crowns
    expect(perKind.corner + perKind.centre + perKind.edge + cogTiles).toBe(78);
    // 13 tiles of each of the six colours.
    expect([...perColor.values()].sort()).toEqual([13, 13, 13, 13, 13, 13]);
    expect(new Set(perColor.keys())).toEqual(new Set(Object.values(BALL_COLORS)));
  }, 60_000);

  it('has ZERO pairwise body overlap solved, scrambled, after one move and mid-turn', () => {
    scoped((keep) => {
      const solids = buildGear3Solids(wasm, keep, model);
      const solvedList: Manifold[] = [...solids.parts, ...solids.cogs.filter((c): c is Manifold => c !== null), solids.core];
      const solved = worstOverlap(solvedList);
      expect(solved.vol, `solved ${solved.pair}`).toBeLessThan(LIMIT);

      const poseList = (st: Gear3State, extra?: (id: number, isCog: boolean) => Mat3 | null): Manifold[] => {
        const out: Manifold[] = [solids.core];
        for (const p of model.pieces) {
          let d = mat3Mul(st.baseMatrix(p.id), transpose(CUBE_GROUP.elements[p.homeOri]));
          const e = extra?.(p.id, false);
          if (e) d = mat3Mul(e, d);
          out.push(keep(solids.parts[p.id].transform(toMat4(d))));
          if (p.kind === 'edge' && p.geared) {
            let cd = mat3Mul(st.cogMatrix(p.edgeIndex), transpose(CUBE_GROUP.elements[p.homeOri]));
            const ce = extra?.(p.id, true);
            if (ce) cd = mat3Mul(ce, cd);
            out.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(cd))));
          }
        }
        return out;
      };

      const oneMove = Gear3State.solved(model);
      oneMove.apply({ face: 'R', amount: 2 });
      const o = worstOverlap(poseList(oneMove));
      expect(o.vol, `after R2 ${o.pair}`).toBeLessThan(LIMIT);

      const scr = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(123)));
      expect(scr.isFlatShape()).toBe(false);
      const s = worstOverlap(poseList(scr));
      expect(s.vol, `scrambled ${s.pair}`).toBeLessThan(LIMIT);

      // Mid-turn R2 with the conjugate 20:6 bevel sweep.
      const face = 'R' as const;
      const { layer, slice } = Gear3State.solved(model).movingParts(face);
      const inLayer = new Set(layer);
      const inSlice = new Set(slice);
      const axis = FACE_NORMAL[face];
      const fT = transpose(UF_FRAME);
      for (const t of [0.125, 0.25, 0.375, 0.5]) {
        const outerM = rotAxisAngle(axis, -QUARTER_RAD * 2 * t);
        const sliceM = rotAxisAngle(axis, -QUARTER_RAD * 2 * SLICE_RATIO * t);
        const spin = GEAR_SPIN_PER_HALF_RAD * t;
        const c = Math.cos(spin);
        const sn = Math.sin(spin);
        const rz: Mat3 = [c, -sn, 0, sn, c, 0, 0, 0, 1];
        const protoSpin = mat3Mul(mat3Mul(UF_FRAME, rz), fT);
        const mid: Manifold[] = [solids.core];
        for (const p of model.pieces) {
          const homeM = CUBE_GROUP.elements[p.homeOri];
          if (inLayer.has(p.id)) {
            mid.push(keep(solids.parts[p.id].transform(toMat4(outerM))));
            if (p.kind === 'edge' && p.geared) mid.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(outerM))));
          } else if (inSlice.has(p.id)) {
            mid.push(keep(solids.parts[p.id].transform(toMat4(sliceM))));
            if (p.kind === 'edge' && p.geared) {
              const worldSpin = mat3Mul(homeM, mat3Mul(protoSpin, transpose(homeM)));
              mid.push(keep(solids.cogs[p.edgeIndex]!.transform(toMat4(mat3Mul(sliceM, worldSpin)))));
            }
          } else {
            mid.push(solids.parts[p.id]);
            if (p.kind === 'edge' && p.geared) mid.push(solids.cogs[p.edgeIndex]!);
          }
        }
        const m = worstOverlap(mid);
        expect(m.vol, `mid-turn R2 t=${t} ${m.pair}`).toBeLessThan(LIMIT);
      }
    });
  }, 120_000);

  it('every piece is one solid; gear bars end with the gear and corner arms run on to the end of the corner', () => {
    scoped((keep) => {
      const solids = buildGear3Solids(wasm, keep, model);
      for (const solid of [...solids.parts, ...solids.cogs]) {
        const pieces = solid!.decompose();
        expect(pieces).toHaveLength(1);
        pieces.forEach((m) => m.delete());
      }

      /** Point on the ridge, `g` (tangent) from the hub axis towards `tangent`, at radius `dist`. */
      const onRidge = (g: number, tangent: Vec3, hub: Vec3, dist: number): Vec3 =>
        scale(normalize([hub[0] + g * tangent[0], hub[1] + g * tangent[1], hub[2] + g * tangent[2]]), dist);
      const filled = (solid: Manifold, home: number, p: Vec3): number => {
        const [x, y, z] = mat3Vec(CUBE_GROUP.elements[home], p);
        const probe = keep(keep(wasm.Manifold.sphere(0.01, 16)).translate([x, y, z]));
        return keep(solid.intersect(probe)).volume() / probe.volume();
      };

      const hubUF: Vec3 = [0, Math.SQRT1_2, Math.SQRT1_2];
      for (const p of model.edges) {
        const cog = solids.cogs[p.edgeIndex]!;
        for (const sign of [1, -1]) {
          const t: Vec3 = [sign, 0, 0];
          expect(filled(cog, p.homeOri, onRidge(BALL.bar.tip - 0.02, t, hubUF, 1.24)), `${p.name} bar`).toBeGreaterThan(0.99);
          expect(filled(cog, p.homeOri, onRidge(BALL.bar.tip + 0.012, t, hubUF, 1.24)), `${p.name} bar overruns`).toBe(0);
        }
      }

      const arms: { hub: Vec3; tangent: Vec3 }[] = [
        { hub: hubUF, tangent: [1, 0, 0] },
        { hub: [Math.SQRT1_2, 0, Math.SQRT1_2], tangent: [0, 1, 0] },
        { hub: [Math.SQRT1_2, Math.SQRT1_2, 0], tangent: [0, 0, 1] },
      ];
      // Where the arm ends, as a tangent from the hub axis.
      const end = Math.tan(Math.acos(Math.sqrt(2 / 3)) - Math.atan(BALL.arm.tip) - BALL.rim);
      expect(end).toBeGreaterThan(BALL.bar.tip + 0.01);
      for (const p of model.pieces) {
        if (p.kind !== 'corner') continue;
        for (const [k, a] of arms.entries()) {
          for (const g of [end + 0.025, end + 0.12, end + 0.25]) {
            // Solid from the body up into the arm: nothing hovers.
            for (const d of [1.1, BALL.body, 1.2, 1.24]) {
              expect(filled(solids.parts[p.id], p.homeOri, onRidge(g, a.tangent, a.hub, d)), `${p.name} arm ${k}`).toBeGreaterThan(0.99);
            }
          }
          expect(filled(solids.parts[p.id], p.homeOri, onRidge(end - 0.012, a.tangent, a.hub, 1.24)), `${p.name} arm ${k} overruns`).toBe(0);
        }
      }
    });
  }, 60_000);

  it('plates and black parts never pass through another piece (solved, one move, scrambled, mid-turn)', () => {
    scoped((keep) => {
      const solids = buildGear3Solids(wasm, keep, model);
      const tiles = buildBallTileSolids(wasm, keep, model);
      type Item = { m: Manifold; owner: string };
      const worst = (items: Item[]): { vol: number; pair: string } => {
        const bbs = items.map((i) => i.m.boundingBox());
        let vol = 0;
        let pair = '';
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            if (items[i].owner === items[j].owner || disjoint(bbs[i], bbs[j])) continue; // a plate sits on its own body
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
      };
      const place = (out: Item[], pieceId: number, isCog: boolean, d: Mat3): void => {
        const p = model.pieces[pieceId];
        const owner = isCog ? `${p.name}.cog` : p.name;
        const body = isCog ? solids.cogs[p.edgeIndex]! : solids.parts[pieceId];
        const plates = isCog ? tiles.cogs[p.edgeIndex]! : tiles.parts[pieceId];
        out.push({ m: keep(body.transform(toMat4(d))), owner });
        for (const t of plates) out.push({ m: keep(t.transform(toMat4(d))), owner });
      };
      const fromState = (st: Gear3State): Item[] => {
        const out: Item[] = [];
        for (const p of model.pieces) {
          const homeT = transpose(CUBE_GROUP.elements[p.homeOri]);
          place(out, p.id, false, mat3Mul(st.baseMatrix(p.id), homeT));
          if (p.kind === 'edge') place(out, p.id, true, mat3Mul(st.cogMatrix(p.edgeIndex), homeT));
        }
        return out;
      };

      const limit = LIMIT;
      const solved = worst(fromState(Gear3State.solved(model)));
      expect(solved.vol, `solved ${solved.pair}`).toBeLessThan(limit);
      const oneMove = Gear3State.solved(model);
      oneMove.apply({ face: 'R', amount: 2 });
      const o = worst(fromState(oneMove));
      expect(o.vol, `after R2 ${o.pair}`).toBeLessThan(limit);
      const scr = Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(123)));
      const s = worst(fromState(scr));
      expect(s.vol, `scrambled ${s.pair}`).toBeLessThan(limit);

      const face = 'R' as const;
      const { layer, slice } = Gear3State.solved(model).movingParts(face);
      const inLayer = new Set(layer);
      const inSlice = new Set(slice);
      const axis = FACE_NORMAL[face];
      const fT = transpose(UF_FRAME);
      const ident: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
      for (const t of [0.125, 0.25, 0.375, 0.5]) {
        const outerM = rotAxisAngle(axis, -QUARTER_RAD * 2 * t);
        const sliceM = rotAxisAngle(axis, -QUARTER_RAD * 2 * SLICE_RATIO * t);
        const spin = GEAR_SPIN_PER_HALF_RAD * t;
        const c = Math.cos(spin);
        const sn = Math.sin(spin);
        const rz: Mat3 = [c, -sn, 0, sn, c, 0, 0, 0, 1];
        const protoSpin = mat3Mul(mat3Mul(UF_FRAME, rz), fT);
        const out: Item[] = [];
        for (const p of model.pieces) {
          const homeM = CUBE_GROUP.elements[p.homeOri];
          const geared = p.kind === 'edge' && p.geared;
          if (inLayer.has(p.id)) {
            place(out, p.id, false, outerM);
            if (geared) place(out, p.id, true, outerM);
          } else if (inSlice.has(p.id)) {
            place(out, p.id, false, sliceM);
            if (geared) place(out, p.id, true, mat3Mul(sliceM, mat3Mul(homeM, mat3Mul(protoSpin, transpose(homeM)))));
          } else {
            place(out, p.id, false, ident);
            if (geared) place(out, p.id, true, ident);
          }
        }
        const m = worst(out);
        expect(m.vol, `mid-turn R2 t=${t} ${m.pair}`).toBeLessThan(limit);
      }
    });
  }, 300_000);
});
