import { describe, expect, it } from 'vitest';
import { ARRANGEMENT, PIECE_COUNT, PIECES, SHAPES, STICKER_COUNT } from '../../src/grilles2/pieces';
import { ROTATIONS, GRID, gridPoint, signature, gridIndex } from '../../src/grilles2/cells';
import { type Mat3, mat3Vec } from '../../src/puzzle/vec';

describe('cell arrangement', () => {
  it('reports its size', () => {
    // Printed so a change in the cuts shows up in the test log.
    console.log(
      `grilles2: ${PIECE_COUNT} pieces, ${STICKER_COUNT} stickers, ${SHAPES.length} shapes, ` +
        `${ARRANGEMENT.cells.length} cells, ${ARRANGEMENT.slivers} sliver points dropped`,
    );
    expect(PIECE_COUNT).toBeGreaterThan(0);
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
