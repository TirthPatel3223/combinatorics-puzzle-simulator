import { describe, expect, it } from 'vitest';
import { VIEW_RADIUS } from '../../src/octahedra/config';
import { measure, pieceKinds } from '../../src/octahedra/mixing';
import { resolveAlgorithm } from '../../src/octahedra/notation';
import { octaModel } from '../../src/octahedra/pieces';
import { stickerOutline, shrink } from '../../src/octahedra/render/meshes';
import { generateScramble } from '../../src/octahedra/scramble';
import { OctaState } from '../../src/octahedra/state';
import { polygonArea } from '../../src/puzzle/polyhedron';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { signedArea, to3D } from '../../src/render/polygon2d';
import { octaSuite } from './suite';

octaSuite('lanlan-4x4-octahedron', { pieces: 56, stickers: 56, grips: 12, angles: ['90.0'] });

describe('lanlan-4x4-octahedron as a 4x4x4', () => {
  const model = octaModel('lanlan-4x4-octahedron');
  const outside = model.pieces.slice(0, model.surface);
  // Named by their outline: the only triangles are the 4x4x4's corners; wings are trapezoids touching them.
  const sides = outside.map((p) => p.stickers[0].verts.length);
  const isCorner = sides.map((n) => n === 3);
  const bodies = outside.map((p) => shrink(model, p));
  const cornerAt = outside.filter((_, i) => isCorner[i]);
  const isWing = outside.map(
    (p, i) => !isCorner[i] && cornerAt.some((c) => c.stickers[0].face === p.stickers[0].face && p.stickers[0].verts.filter((v) => c.stickers[0].verts.some((w) => Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) < 1e-6)).length === 2),
  );
  const kind = outside.map((_, i) => (isCorner[i] ? 'corner' : isWing[i] ? 'wing' : 'centre'));
  const tally = (ids: readonly number[]) => ['corner', 'wing', 'centre'].map((k) => ids.filter((i) => kind[i] === k).length);
  const play = (text: string) => {
    const s = OctaState.solved(model);
    const r = resolveAlgorithm(s, text);
    expect(r.error).toBeNull();
    for (const t of r.turns) expect(s.apply(t).ok).toBe(true);
    return s;
  };
  /** Pieces that show on a face of another colour. */
  const wrong = (s: OctaState) =>
    outside.flatMap((p, i) => (dot(model.faces[p.stickers[0].face].n, mat3Vec(s.matrix(i), p.stickers[0].normal)) < 1 - 1e-6 ? [i] : []));

  it('has 8 small triangles, 24 wings and 24 centres, one sticker each, seven to a face', () => {
    expect(outside.every((p) => p.stickers.length === 1)).toBe(true);
    expect(tally(outside.map((p) => p.id))).toEqual([8, 24, 24]);
    expect(new Set(pieceKinds(model)).size).toBe(3);
    model.faces.forEach((_, f) => expect(tally(outside.flatMap((p) => (p.stickers[0].face === f ? [p.id] : [])))).toEqual([1, 3, 3]));
  });

  it('has its triangles the same way up as the face (the cuts are short of where three lines meet)', () => {
    for (const p of cornerAt) {
      const face = model.faces[p.stickers[0].face].n;
      // Each corner of the triangle points at a corner of the face.
      const mid = p.stickers[0].verts.reduce((s, v) => [s[0] + v[0] / 3, s[1] + v[1] / 3, s[2] + v[2] / 3], [0, 0, 0]);
      for (const v of p.stickers[0].verts) {
        const d = v.map((x, k) => x - mid[k]);
        const along = d.map((x, k) => x * Math.sign(face[k]));
        expect(Math.max(...along)).toBeGreaterThan(0);
        expect(along.filter((x) => x > 1e-6)).toHaveLength(1);
      }
      expect(polygonArea(p.stickers[0].verts, p.stickers[0].normal)).toBeLessThan(polygonArea(outside.find((q) => !isCorner[q.id])!.stickers[0].verts, face) / 2);
    }
  });

  it('gives every small triangle a sticker that can be seen', () => {
    for (const p of cornerAt) {
      const o = stickerOutline(model, shrink(model, p), p.stickers[0].face)!;
      // At least 4 mm a side.
      expect(signedArea(o.outline) / model.mm ** 2).toBeGreaterThan(7);
    }
  });

  it('turns the same pieces as a 4x4x4', () => {
    for (const g of model.grips) {
      const moving = OctaState.solved(model).check(g.index).moving.filter((i) => i < model.surface);
      expect(tally(moving), g.id).toEqual(g.hi === null ? [4, 8, 4] : [0, 4, 8]);
    }
  });

  it('never takes a small triangle off the small triangle places', () => {
    const { state } = generateScramble(model, 4);
    for (const p of cornerAt) {
      const at = mat3Vec(state.matrix(p.id), p.centroid);
      expect(cornerAt.some((q) => Math.hypot(q.centroid[0] - at[0], q.centroid[1] - at[1], q.centroid[2] - at[2]) < 1e-6)).toBe(true);
    }
  });

  it('does the 4x4x4 edge-swap algorithm: four wings, and eight centres a cube would not show', () => {
    // 2R2 U2 2R2 Uw2 2R2 2U2, the usual swap of two edge pairs (Uw2 = U2 2U2). On a cube the eight centres
    // stay on their own colour; here the four centres round a corner all have different colours.
    const s = play('2R2 U2 2R2 U2 2U2 2R2 2U2');
    expect(tally(wrong(s))).toEqual([0, 4, 8]);
    expect(tally(wrong(play('2R2 U2 2R2 U2 2U2 2R2 2U2 2R2 U2 2R2 U2 2U2 2R2 2U2')))).toEqual([0, 0, 0]);
  });

  it('keeps the colours in the order of the shop photos', () => {
    const colour = Object.fromEntries(model.spec.faces.map((f) => [f.key, f.color]));
    const [grey, yellow, red, green, orange, purple, white, blue] = ['UFR', 'DFR', 'DFL', 'UFL', 'DBR', 'DBL', 'UBL', 'UBR'].map((k) => colour[k]);
    expect([grey, yellow, red, green, orange, purple, white, blue]).toEqual([0x9aa3ad, 0xffd21f, 0xd0202c, 0x11a94f, 0xf57414, 0x7a3aa8, 0xf5f5f2, 0x1557d6]);
  });

  it('mixes every kind of piece and of neighbouring pair to what chance gives', () => {
    const runs = Array.from({ length: 60 }, (_, i) => generateScramble(model, 500 + i).state);
    expect(generateScramble(model, 500).turns).toHaveLength(model.spec.turns);
    // A sticker is on its own colour's face 1 time in 8.
    for (const k of ['corner', 'wing', 'centre']) {
      const ids = outside.flatMap((p) => (kind[p.id] === k ? [p.id] : []));
      const home = runs.reduce((s, r) => s + ids.length - wrong(r).filter((i) => kind[i] === k).length, 0) / (runs.length * ids.length);
      expect(home, k).toBeGreaterThan(0.07);
      expect(home, k).toBeLessThan(0.19);
    }
    const pairs = runs.map((r) => measure(r));
    for (const [name, [, of]] of pairs[0].byKind) {
      expect(pairs.reduce((s, m) => s + m.byKind.get(name)![0], 0) / (of * runs.length), name).toBeLessThan(0.09);
    }
  });

  it('rounds the outer edges and the six points', () => {
    const r = model.spec.roundMm!;
    const reach = Math.max(...bodies.flatMap((b) => b.vertices.map((v) => Math.hypot(...v))));
    // A sharp point is at VIEW_RADIUS; a ball of radius r rolled into it stops r (sqrt 3 - 1) short.
    expect(Math.abs(reach / model.mm - (VIEW_RADIUS / model.mm - r * (Math.sqrt(3) - 1)))).toBeLessThan(0.1);
  });

  it('cuts every sticker from the flat part of its face, the border clear of the round', () => {
    const { roundMm, borderMm, small } = model.spec;
    const flatEnds = roundMm! / Math.SQRT2;
    outside.forEach((p, i) => {
      const face = p.stickers[0].face;
      const o = stickerOutline(model, bodies[i], face)!;
      const border = Math.min(borderMm, small!.borderMm);
      for (const q of o.outline) {
        const at = to3D(o.b, q);
        // Distance within the face to the nearest of its three edges, where one coordinate is zero.
        const inward = Math.min(...at.map((x, k) => x * Math.sign(model.faces[face].n[k]))) / Math.sqrt(2 / 3);
        expect(inward / model.mm).toBeGreaterThan(flatEnds + border - 1e-3);
      }
    });
  });
});
