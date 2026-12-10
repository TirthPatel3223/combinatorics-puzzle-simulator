import { describe, expect, it } from 'vitest';
import { ARRANGEMENT, PIECE_COUNT, PIECES, SHAPES, STICKER_COUNT, VISIBLE_PIECE_COUNT } from '../../src/grilles2/pieces';
import { ROTATIONS, GRID, gridPoint, signature, gridIndex } from '../../src/grilles2/cells';
import { type Mat3, mat3Vec } from '../../src/puzzle/vec';
import { DEEP_CIRCLE, DEEP_RADIUS, FACE_PLANE, SPHERE_CENTRE, TIP_CIRCLE, TIP_RADIUS } from '../../src/grilles2/config';

describe('cut design (fitted to the product photos)', () => {
  it('runs the shallow circle through the slab-line crossing and the deep one through the line\'s middle', () => {
    const c = SPHERE_CENTRE;
    const a = FACE_PLANE;
    expect(Math.hypot(a - c, a - c)).toBeCloseTo(TIP_CIRCLE, 12);
    expect(Math.hypot(0 - c, a - c)).toBeCloseTo(DEEP_CIRCLE, 12);
    // the 3D sphere cuts the face in exactly that circle
    expect(Math.sqrt(TIP_RADIUS ** 2 - (c - 1) ** 2)).toBeCloseTo(TIP_CIRCLE, 12);
    expect(Math.sqrt(DEEP_RADIUS ** 2 - (c - 1) ** 2)).toBeCloseTo(DEEP_CIRCLE, 12);
    // and never reaches into the opposite face slab, so face turns are always free
    expect(DEEP_RADIUS).toBeLessThan(c + a);
  });
});

describe('cell arrangement', () => {
  it('has the real puzzle\'s pieces: 98 you can see, with 29 stickers on each face', () => {
    expect(VISIBLE_PIECE_COUNT).toBe(98);
    expect(STICKER_COUNT).toBe(174);
    const byStickers = (n: number) => PIECES.filter((p) => SHAPES[p.shape].faces.length === n).length;
    expect(byStickers(3)).toBe(8); // corners
    expect(byStickers(2)).toBe(60); // five pieces along every edge
    expect(byStickers(1)).toBe(30); // five in the middle of every face
    for (const face of ['U', 'D', 'F', 'B', 'R', 'L'] as const) {
      expect(PIECES.flatMap((p) => p.colors).filter((c) => c === face).length).toBe(29);
    }
    expect(PIECE_COUNT).toBeGreaterThan(VISIBLE_PIECE_COUNT); // the rest are inside
    expect(ARRANGEMENT.slivers).toBe(0);
  });

  it('has 24 proper rotations', () => {
    expect(ROTATIONS.length).toBe(24);
  });

  it('partitions the cube: the cells cover every grid point except the dropped slivers', () => {
    const covered = ARRANGEMENT.cells.reduce((n, c) => n + c.points.length, 0);
    expect(covered + ARRANGEMENT.slivers).toBe(GRID ** 3);
  });

  it('places every shape image on a cell with the same cut signature', () => {
    for (const orbit of ARRANGEMENT.orbits) {
      const rep = ARRANGEMENT.cells[orbit.rep];
      for (const { cell, rot } of orbit.images) {
        const target = ARRANGEMENT.cells[cell];
        const image = gridIndex(mat3Vec(rot, gridPoint(rep.rep)));
        expect(image).toBeGreaterThanOrEqual(0);
        expect(signature(gridPoint(image))).toBe(target.sig);
      }
    }
  });

  it('has every piece in exactly one place', () => {
    const cells = new Set<number>();
    for (const o of ARRANGEMENT.orbits) for (const i of o.images) cells.add(i.cell);
    expect(cells.size).toBe(ARRANGEMENT.cells.length);
  });

  it('gives each piece a solved sticker colour for every sticker', () => {
    for (const p of PIECES) expect(p.colors.length).toBe(SHAPES[p.shape].faces.length);
  });

  it('keeps every piece rotation a proper rotation', () => {
    for (const p of PIECES) {
      const m: Mat3 = p.rot;
      const det =
        m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
      expect(Math.round(det)).toBe(1);
    }
  });
});
