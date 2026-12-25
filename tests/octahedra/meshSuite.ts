import { describe, expect, it } from 'vitest';
import { LOOK } from '../../src/octahedra/config';
import { type OctaModel, octaModel } from '../../src/octahedra/pieces';
import { bodyGeometry, shrink, slitFilling, stickerOutline } from '../../src/octahedra/render/meshes';
import { generateScramble } from '../../src/octahedra/scramble';
import type { OctaId } from '../../src/octahedra/specs';
import type { OctaState } from '../../src/octahedra/state';
import type { Plane } from '../../src/puzzle/planes';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { signedArea, to2D } from '../../src/render/polygon2d';
import { type Mat3, type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const turned = (p: Plane, m: Mat3): Plane => ({ n: mat3Vec(m, p.n), d: p.d });
/** Largest volume two drawn pieces share, in cubic millimetres. */
function worstOverlap(model: OctaModel, bodies: readonly ConvexPolyhedron[], state: OctaState): number {
  const planes = bodies.map((b, i) => b.planes.map((p) => turned(p, state.matrix(i))));
  const verts = bodies.map((b, i) => b.vertices.map((v) => mat3Vec(state.matrix(i), v)));
  let worst = 0;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      // A plane of either body with the other one wholly behind it keeps them apart.
      const apart = (a: number, b: number) => planes[a].some((p) => verts[b].every((v) => dot(p.n, v) >= p.d - 1e-9));
      if (apart(i, j) || apart(j, i)) continue;
      worst = Math.max(worst, (polyhedronFromPlanes([...planes[i], ...planes[j]], 1e-12)?.volume ?? 0) / model.mm ** 3);
    }
  }
  return worst;
}

export function meshSuite(id: OctaId): void {
  describe(`${id} meshes`, () => {
  const model = octaModel(id);
  const outside = model.pieces.slice(0, model.surface);
  const bodies = outside.map((p) => shrink(model, p));

  it('puts the same border on every side of every sticker', () => {
    const { small } = model.spec;
    outside.forEach((p, i) => {
      for (const s of p.stickers) {
        const o = stickerOutline(model, bodies[i], s.face)!;
        expect(o, `${p.id}`).not.toBeNull();
        const ring = bodies[i].faces.find((f) => dot(f.plane.n, model.faces[s.face].n) > 1 - 1e-9)!.verts.map((v) => to2D(o.b, bodies[i].vertices[v]));
        const border = small && signedArea(ring) < small.below * model.mm ** 2 ? small.borderMm : model.spec.borderMm;
        const margins = ring.flatMap((a, k) => {
          const b = ring[(k + 1) % ring.length];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const m = Math.min(...o.outline.map((q) => Math.abs((q[1] - a[1]) * (b[0] - a[0]) - (q[0] - a[0]) * (b[1] - a[1])) / l)) / model.mm;
          // A side much shorter than the border disappears between its neighbours' borders.
          expect(m).toBeGreaterThan(border - 1e-3);
          return l / model.mm < 2.5 * border ? [] : [m];
        });
        expect(margins.length).toBeGreaterThanOrEqual(3);
        for (const m of margins) expect(m, `piece ${p.id}`).toBeCloseTo(border, 3);
      }
    });
  });

  it('keeps every body mesh inside its own piece', () => {
    outside.forEach((p, i) => {
      const at = bodyGeometry(model, bodies[i]).getAttribute('position');
      for (let k = 0; k < at.count; k++) {
        for (const f of p.atom.planes) expect(dot(f.n, [at.getX(k), at.getY(k), at.getZ(k)])).toBeLessThan(f.d + 1e-6);
      }
    });
  });

  it('never runs two pieces into each other, scrambled or not', () => {
    for (const seed of [7, 8]) {
      const { state } = generateScramble(model, seed);
      expect(worstOverlap(model, bodies, state)).toBeLessThan(0.01);
    }
  });

  it('never lets the hidden filling cover a sticker', () => {
    for (const seed of [11, 12, 13]) {
      const { state } = generateScramble(model, seed);
      const filling = model.pieces.slice(model.surface).map((p) => p.atom.planes.map((q) => turned(q, state.matrix(p.id))));
      for (const p of outside) {
        for (const s of p.stickers) {
          for (const v of s.verts) {
            // Points of the face near its corners, just above the plastic.
            const mean = s.verts[0].map((_, k) => s.verts.reduce((a, w) => a + w[k], 0) / s.verts.length);
            const at = mat3Vec(state.matrix(p.id), v.map((x, k) => x + (mean[k] - x) * 0.3 + s.normal[k] * 1e-4) as unknown as Vec3);
            expect(filling.some((c) => c.every((q) => dot(q.n, at) < q.d - 1e-4)), `piece ${p.id}`).toBe(false);
          }
        }
      }
    }
  });

  it('closes the cuts through the centre just below the surface', () => {
    const central = [...new Map(model.pieces.flatMap((p) => p.atom.planes).filter((q) => Math.abs(q.d) < 1e-9)
      .map((q) => [q.n.map((x) => Math.abs(x) < 1e-9 ? 0 : x).map((x) => x.toFixed(6)).join(), q])).values()];
    const fillings = model.pieces.map((p) => slitFilling(model, p));
    // Never outside its own piece, and at least a sticker's thickness below the surface.
    model.pieces.forEach((p, i) => {
      for (const v of fillings[i]?.vertices ?? []) {
        for (const f of p.atom.planes) expect(dot(f.n, v)).toBeLessThan(f.d + 1e-9);
        for (const f of model.faces) expect(dot(f.n, v)).toBeLessThan(f.d - LOOK.fillingDepthMm * model.mm + 1e-9);
      }
    });
    const others = model.pieces.flatMap((p) => p.atom.planes).filter((q) => Math.abs(q.d) > 1e-9);
    const deep = (model.spec.roundMm ?? 0) + LOOK.fillingDepthMm + 0.01;
    let looked = 0;
    let open = 0;
    for (const q of central) {
      for (let k = 0; k < 400; k++) {
        const raw = [Math.sin(k * 12.9898) * 43758.5453, Math.sin(k * 78.233) * 12543.123, Math.sin(k * 37.719) * 9631.77].map((x) => 2 * (x - Math.floor(x)) - 1);
        const off = dot(q.n, raw as unknown as Vec3);
        const at = raw.map((x, i) => x - off * q.n[i]) as unknown as Vec3;
        if (model.faces.some((f) => dot(f.n, at) > f.d - deep * model.mm)) continue;
        if ([...others, ...central].some((o) => Math.abs(Math.abs(dot(o.n, q.n)) - 1) > 1e-6 && Math.abs(dot(o.n, at) - o.d) < LOOK.gapMm * model.mm)) continue;
        looked++;
        if (!fillings.some((c) => c?.planes.every((o) => dot(o.n, at) <= o.d + 1e-9))) open++;
      }
    }
    expect(open).toBe(0);
    if (central.length) expect(looked).toBeGreaterThan(50);
  });

  it('leaves a gap no wider than the real one', () => {
    expect(LOOK.gapMm).toBeLessThanOrEqual(0.5);
  });
  });
}
