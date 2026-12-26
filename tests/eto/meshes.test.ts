import { describe, expect, it } from 'vitest';
import { rotationByAngle } from '../../src/curvy/orient';
import { STICKER } from '../../src/eto/config';
import { etoModel } from '../../src/eto/pieces';
import { bodyGeometry, shrink, stickerOutline } from '../../src/eto/render/meshes';
import { generateScramble } from '../../src/eto/scramble';
import { EtoState } from '../../src/eto/state';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { insetConvex, to2D } from '../../src/render/polygon2d';

const model = etoModel();
const bodies = model.pieces.map((p) => shrink(model, p));
const all = model.pieces.map((p) => p.id);
/** Shared by the two slow tests. */
const first = generateScramble(model, 12);

/** Largest volume two drawn pieces share, in cubic millimetres. */
function worstOverlap(at: (piece: number) => Mat3): number {
  const planes = bodies.map((b, i) => b.planes.map((p) => ({ n: mat3Vec(at(i), p.n), d: p.d })));
  const verts = bodies.map((b, i) => b.vertices.map((v) => mat3Vec(at(i), v)));
  let worst = 0;
  for (const i of all) {
    for (let j = i + 1; j < bodies.length; j++) {
      const apart = (a: number, b: number) => planes[a].some((p) => verts[b].every((v) => dot(p.n, v) >= p.d - 1e-9));
      if (apart(i, j) || apart(j, i)) continue;
      worst = Math.max(worst, (polyhedronFromPlanes([...planes[i], ...planes[j]], 1e-12)?.volume ?? 0) / model.mm ** 3);
    }
  }
  return worst;
}

describe('Edge Turning Octahedron: meshes', () => {
  it('puts the same border on every side of every sticker', () => {
    for (const p of model.pieces.slice(0, model.surface)) {
      const kind = p.kind as keyof typeof STICKER;
      const { borderMm } = STICKER[kind];
      for (const s of p.stickers) {
        const o = stickerOutline(model, kind, bodies[p.id], s.face)!;
        expect(o, p.kind).not.toBeNull();
        const ring = bodies[p.id].faces.find((f) => dot(f.plane.n, model.faces[s.face].n) > 1 - 1e-9)!.verts.map((v) => to2D(o.b, bodies[p.id].vertices[v]));
        expect(insetConvex(ring, borderMm * model.mm), 'room for the full border').not.toBeNull();
        ring.forEach((a, k) => {
          const b = ring[(k + 1) % ring.length];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const m = Math.min(...o.outline.map((q) => Math.abs((q[1] - a[1]) * (b[0] - a[0]) - (q[0] - a[0]) * (b[1] - a[1])) / l)) / model.mm;
          expect(m, p.kind).toBeCloseTo(borderMm, 3);
        });
      }
    }
  });

  it('keeps every body mesh inside its own piece', () => {
    for (const p of model.pieces.slice(0, model.surface)) {
      const at = bodyGeometry(model, bodies[p.id]).getAttribute('position');
      for (let k = 0; k < at.count; k++) {
        for (const f of p.atom.planes) expect(dot(f.n, [at.getX(k), at.getY(k), at.getZ(k)])).toBeLessThan(f.d + 1e-6);
      }
    }
  });

  it('never runs two pieces into each other, solved or scrambled', () => {
    expect(worstOverlap(() => [1, 0, 0, 0, 1, 0, 0, 0, 1])).toBeLessThan(1e-6);
    for (const { state } of [first, generateScramble(model, 7), generateScramble(model, 8)]) {
      expect(worstOverlap((i) => state.matrix(i))).toBeLessThan(0.05);
    }
  }, 120_000);

  it('never runs two pieces into each other on the way, in jumbled turns past overhangs', () => {
    const { turns } = first;
    const s = EtoState.solved(model);
    let tried = 0;
    for (const t of turns) {
      if (!s.isClear(t.grip)) {
        tried++;
        const moving = new Set(s.parts(t.grip).moving);
        for (let k = 1; k < 8; k++) {
          const r = rotationByAngle(model.grips[t.grip].normal as Vec3, (-t.angle * k) / 8);
          expect(worstOverlap((i) => (moving.has(i) ? mat3Mul(r, s.matrix(i)) : s.matrix(i))), t.label).toBeLessThan(0.05);
        }
      }
      s.apply(t);
    }
    expect(tried).toBeGreaterThan(0);
  }, 120_000);
});
