import { beforeAll, describe, expect, it } from 'vitest';
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { CORNER_MM, LOOK, MM, STICKER_MARGIN, STICKER_RADIUS } from '../../src/gearocta/config';
import { CORNERS, CORNER_AXIS, CORNER_SLOTS, EDGE_SLOTS } from '../../src/gearocta/geometry';
import type { Move } from '../../src/gearocta/notation';
import { PIECES } from '../../src/gearocta/pieces';
import { midTurn } from '../../src/gearocta/render/animator';
import { FACE_DIST, PART_KINDS, buildGearOctaGeometry, buildParts, defaultFillet, roundedSolid } from '../../src/gearocta/render/solids';
import { generateScramble } from '../../src/gearocta/scramble';
import { GearOctaState } from '../../src/gearocta/state';
import { type Mat3, axisAngleMat3, dot, mat3Mul, mat3Vec } from '../../src/puzzle/vec';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
});
const mat4 = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as Parameters<Manifold['transform']>[0];

describe('bodies', () => {
  it('are single watertight solids, sharp and rounded', () => {
    scoped((keep) => {
      const parts = buildParts(wasm, keep);
      for (const k of PART_KINDS) {
        const r = roundedSolid(parts[k], defaultFillet());
        for (const m of [parts[k].solid, r]) {
          expect(m.status(), k).toBe('NoError');
          expect([k, m.decompose().map(keep).length]).toEqual([k, 1]);
        }
        expect(r.volume()).toBeGreaterThan(0.9 * parts[k].solid.volume());
      }
    });
  });

  it('carry 56 stickers, each on the plastic with a border on every side', () => {
    const g = buildGearOctaGeometry(wasm);
    expect([g.cornerGear, g.edgeGear, g.face].map((x) => x.stickers.length)).toEqual([4, 2, 1]);
    scoped((keep) => {
      const parts = buildParts(wasm, keep);
      for (const kind of ['cornerGear', 'edgeGear', 'face'] as const) {
        for (const s of parts[kind].stickers) {
          // turn the sticker's normal to z, cut the body just below the face and compare the two outlines
          const n = s.normal;
          const up = Math.abs(n[2]) > 0.9999 ? ([1, 0, 0] as const) : ([n[1], -n[0], 0] as const);
          const l = Math.hypot(...up);
          const m = axisAngleMat3([up[0] / l, up[1] / l, up[2] / l], Math.acos(Math.min(1, n[2])));
          const top = keep(keep(parts[kind].solid.transform(mat4(m))).slice(FACE_DIST - 1e-6));
          const pts = Array.from({ length: s.positions.length / 3 }, (_, i) => mat3Vec(m, [s.positions[3 * i], s.positions[3 * i + 1], s.positions[3 * i + 2]]));
          for (const p of pts) expect(p[2]).toBeCloseTo(FACE_DIST + LOOK.stickerLiftMm * MM, 6);
          const rim = top.toPolygons();
          let min = Infinity;
          let max = 0;
          for (const [x, y] of pts) {
            let d = Infinity;
            for (const poly of rim)
              poly.forEach((a, i) => {
                const b = poly[(i + 1) % poly.length];
                const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
                const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)));
                d = Math.min(d, Math.hypot(a[0] + t * ex - x, a[1] + t * ey - y));
              });
            min = Math.min(min, d);
            max = Math.max(max, d);
          }
          console.info(`${kind} border ${(min * CORNER_MM).toFixed(2)} to ${(max * CORNER_MM).toFixed(2)} mm`);
          expect(min).toBeGreaterThan(0.97 * STICKER_MARGIN);
          // wider only where a corner is rounded (at most by that radius) and at the notches of the corner stickers
          expect(max).toBeLessThan(kind === 'cornerGear' ? 2.1 * STICKER_MARGIN : STICKER_MARGIN + STICKER_RADIUS);
        }
      }
    });
  });
});

describe('nothing collides', () => {
  /** Largest shared volume (mm3) between a moving and a resting part, `steps` times along each quarter turn. */
  const check = (moves: readonly Move[], prefix: readonly Move[], steps: number) =>
    scoped((keep) => {
      const parts = buildParts(wasm, keep);
      const st = GearOctaState.solved().applyAll(prefix);
      let worst = { mm3: 0, at: '' };
      for (const mv of moves) {
        const moving = new Set(st.moving(mv.corner));
        for (let i = 0; i <= steps; i++) {
          const q = i / steps;
          scoped((k) => {
            const layer = axisAngleMat3(CORNER_AXIS[mv.corner], (-q * Math.PI) / 2);
            const body = [
              ...PIECES.map((p) => ({ name: p.name, on: moving.has(p.id), solid: parts[p.kind === 'corner' ? 'cornerGear' : p.kind === 'edge' ? 'edgeGear' : 'face'].solid, m: moving.has(p.id) ? midTurn(st, mv, q, p.id) : st.matrix(p.id) })),
              ...[...CORNER_SLOTS.map((s) => ({ s, solid: parts.cornerCarrier.solid })), ...EDGE_SLOTS.map((s) => ({ s, solid: parts.edgeCarrier.solid }))].map(({ s, solid }) => {
                const on = dot(CORNER_AXIS[mv.corner], s.dir) > 0.3;
                return { name: `carrier ${s.id}`, on, solid, m: on ? mat3Mul(layer, s.frame) : s.frame };
              }),
            ].map((b) => ({ ...b, placed: k(b.solid.transform(mat4(b.m))) }));
            const boxes = body.map((b) => b.placed.boundingBox());
            for (let a = 0; a < body.length; a++) {
              for (let b = a + 1; b < body.length; b++) {
                if (!body[a].on && !body[b].on && i > 0) continue;
                if ([0, 1, 2].some((x) => boxes[a].min[x] > boxes[b].max[x] || boxes[b].min[x] > boxes[a].max[x])) continue;
                const v = k(body[a].placed.intersect(body[b].placed)).volume() * CORNER_MM ** 3;
                if (v > worst.mm3) worst = { mm3: v, at: `${body[a].name} / ${body[b].name} at ${q} of ${mv.corner}` };
              }
            }
          });
        }
        st.apply({ corner: mv.corner, amount: 1 });
      }
      return worst;
    });

  it('at rest and through a quarter turn of the solved puzzle', () => {
    const w = check([{ corner: 'U', amount: 1 }], [], 12);
    console.info(`solved: ${w.mm3.toFixed(5)} mm3 ${w.at}`);
    expect(w.mm3).toBeLessThan(0.01);
  }, 60_000);
  it('at rest and through turns of scrambled puzzles', () => {
    for (const seed of [3, 8]) {
      const w = check(CORNERS.slice(seed % 3, (seed % 3) + 2).map((corner) => ({ corner, amount: 1 })), generateScramble(seed), 6);
      console.info(`scrambled: ${w.mm3.toFixed(5)} mm3 ${w.at}`);
      expect(w.mm3).toBeLessThan(0.01);
    }
  }, 60_000);
});
