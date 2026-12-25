import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MIXUP_CATALOG, getMixupSpec } from '../../src/mixup/catalog';
import { type SliceId } from '../../src/mixup/geometry';
import { octaMix } from '../../src/mixup/octaScramble';
import { OctaSweeper, overlapDepth } from '../../src/mixup/octaTurn';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { coreRadiusForFamily } from '../../src/mixup/config';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { mulberry32 } from '../../src/puzzle/moves';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
/** A body as a solid; throws when its surface is not closed. */
function solid(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position');
  const ids = new Map<string, number>();
  const at: number[] = [];
  const tri = Array.from({ length: g.index?.count ?? p.count }, (_, k) => {
    const i = g.index ? g.index.getX(k) : k;
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    const key = v.map((x) => Math.round(x * 1e5) + 0).join();
    if (!ids.has(key)) {
      ids.set(key, ids.size);
      at.push(...v);
    }
    return ids.get(key)!;
  });
  const faces = tri.filter((_, k) => new Set(tri.slice(k - (k % 3), k - (k % 3) + 3)).size === 3);
  return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(at), triVerts: new Uint32Array(faces) }));
}

const SPECS = MIXUP_CATALOG.filter((s) => s.octa);
/** Rigid pieces and stickers of each. */
const COUNTS: Record<string, [number, number]> = {
  'octahedral-mixup-1': [26, 56],
  'octahedral-mixup-1-plus': [50, 88],
  'octahedral-mixup-2': [26, 56],
  'mike-armbrust-octahedral-mixup': [50, 104],
  'octahedral-mixup-3': [26, 44],
  'octahedral-mixup-4': [26, 56],
  'octahedral-mixup-30deg': [74, 152],
};

describe.each(SPECS.map((s) => [s.id, s] as const))('%s', (id, spec) => {
  const solved = () => MixupState.solved(spec);

  it('has the pieces, stickers and colours of the real puzzle', () => {
    const { pieces } = solved();
    const rigid = new Set(pieces.map((p, i) => (p.group === undefined ? `p${i}` : `g${p.group}`)));
    expect([rigid.size, pieces.reduce((n, p) => n + p.stickers.length, 0)]).toEqual(COUNTS[id]);
    expect(new Set(pieces.flatMap((p) => p.stickers.map((s) => s.color))).size).toBe(8);
  });

  it('has no two pieces in the same place when solved', () => {
    const s = solved();
    for (let i = 0; i < s.pieces.length; i++) {
      for (let j = i + 1; j < s.pieces.length; j++) {
        if (s.pieces[i].group !== undefined && s.pieces[i].group === s.pieces[j].group) continue;
        expect(overlapDepth(s.pieces[i], s.getPieceMatrix(i), s.pieces[j], s.getPieceMatrix(j))).toBeLessThan(1e-6);
      }
    }
  });

  it('turns every layer all the way round from solved', () => {
    const s = solved();
    for (const sl of s.slices) {
      for (let k = 1; k <= sl.stepOrder; k++) {
        s.turn(sl.id, 1);
        expect(s.isSolved().solved).toBe(k === sl.stepOrder);
      }
    }
  });

  it('draws closed bodies clear of the core and of each other', () => {
    const { pieces } = solved();
    const core = coreRadiusForFamily(spec.family, spec.octa!.mech);
    const meshes = buildAllPieceMeshSpecs(pieces, core, wasm, spec.octa);
    scoped((keep) => {
      const ball = keep(wasm.Manifold.sphere(core, 36));
      const bodies = meshes.map((m, i) => {
        const body = keep(solid(m.bodyGeo));
        expect(body.isEmpty(), pieces[i].label).toBe(false);
        expect(body.volume(), pieces[i].label).toBeGreaterThan(0);
        expect(keep(body.intersect(ball)).volume(), pieces[i].label).toBeLessThan(1e-6);
        return body;
      });
      const boxes = bodies.map((b) => b.boundingBox());
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          if (pieces[i].group !== undefined && pieces[i].group === pieces[j].group) continue;
          if ([0, 1, 2].some((x) => boxes[i].min[x] >= boxes[j].max[x] || boxes[j].min[x] >= boxes[i].max[x])) continue;
          expect(keep(bodies[i].intersect(bodies[j])).volume(), `${pieces[i].label} and ${pieces[j].label}`).toBeLessThan(1e-6);
        }
      }
    });
    expect(meshes.reduce((n, m) => n + m.stickers.length, 0)).toBe(COUNTS[id][1]);
  });

  it('decides turns with 15 degree steps as with 5 degree ones', () => {
    const fine = new OctaSweeper(solved().pieces, spec.play!, 5);
    const rng = mulberry32(77);
    for (let walk = 0; walk < 2; walk++) {
      const s = solved();
      for (let k = 0; k < 10; k++) {
        const open: [SliceId, number][] = [];
        for (const sl of s.slices) {
          for (const steps of [1, -1]) {
            const { ok } = s.checkTurn(sl.id, steps);
            const { depth } = fine.sweep(sl, sl.cwSign * steps * sl.stepTicks15 * 15, (i) => s.getOrientationIndex(i), (i) => s.getPieceMatrix(i));
            expect(depth <= spec.play!, `${sl.id} ${steps}`).toBe(ok);
            if (ok) open.push([sl.id, steps]);
          }
        }
        const [slice, steps] = open[Math.floor(rng() * open.length)];
        s.turn(slice, steps);
      }
    }
  }, 30_000);

  it('undoes every turn it allows, half turns too', () => {
    const rng = mulberry32(5);
    const s = solved();
    for (let k = 0; k < 40; k++) {
      const sl = s.slices[Math.floor(rng() * s.slices.length)];
      const steps = (1 + Math.floor((rng() * sl.stepOrder) / 2)) * (rng() < 0.5 ? 1 : -1);
      if (!s.checkTurn(sl.id, steps).ok) continue;
      // The way the animation goes round is itself free.
      const way = s.openWay(sl.id, steps);
      expect(s.sweepOcta(sl, way).depth).toBeLessThanOrEqual(spec.play!);
      s.turn(sl.id, steps);
      expect(s.checkTurn(sl.id, -steps).ok, `${sl.id} ${steps}`).toBe(true);
    }
  });

  it('scrambles with legal turns only, mixes every kind of neighbour, ends jumbled, and undoes', () => {
    const SEEDS = 5;
    const together: Record<string, number> = {};
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s = solved();
      const moves = scrambleMixup(s, undefined, seed * 101);
      const replay = solved();
      for (const m of moves) expect(replay.tryTurn(m.slice, m.steps)).toBe(true);
      const mix = octaMix(replay);
      for (const [k, v] of Object.entries(mix.together)) together[k] = (together[k] ?? 0) + v / SEEDS;
      expect(mix.chunk).toBeLessThan(0.5);
      expect(mix.crossed).toBeGreaterThan(0.3);
      // It is not left stuck.
      expect(replay.slices.filter((sl) => replay.checkTurn(sl.id, 1).ok || replay.checkTurn(sl.id, -1).ok).length).toBeGreaterThanOrEqual(3);
      for (const m of [...moves].reverse()) expect(replay.tryTurn(m.slice, -m.steps)).toBe(true);
      expect(replay.isSolved().solved).toBe(true);
    }
    for (const [kind, share] of Object.entries(together)) expect(share, kind).toBeLessThan(0.08);
  }, 60_000);
});

describe('what stops a turn', () => {
  it('lets a middle layer of the II go 45 degrees after another and no further, as reviewers of the real one found', () => {
    const s = MixupState.solved(getMixupSpec('octahedral-mixup-2'));
    expect(s.tryTurn('E', 1)).toBe(true);
    const free = (['M', 'S'] as const).map((id) => [1, -1, 2, -2].map((k) => s.checkTurn(id, k).ok));
    expect(free.flat().some((ok) => ok)).toBe(true);
    expect(free.every(([, , a, b]) => !a && !b)).toBe(true);
  });

  it('lets the outer layers of the IV turn from solved, though its belt is turned 45 degrees', () => {
    const s = MixupState.solved(getMixupSpec('octahedral-mixup-4'));
    for (const sl of s.slices) expect(s.checkTurn(sl.id, 1).ok || s.checkTurn(sl.id, -1).ok, sl.id).toBe(true);
  });
});
