import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CUBOID_CATALOG, getCuboidSpec } from '../../src/cuboids/catalog';
import { type Box6, CUBE_GROUP, boxCenter, boxSize, rotateBox } from '../../src/cuboids/geometry';
import { buildCuboidModel, drawnBox } from '../../src/cuboids/model';
import { outerLayer } from '../../src/cuboids/proportions';
import { buildCuboidSceneAssets } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { type Ladder, asDrawn } from '../../src/rungs/data';
import { matchPieces } from '../../src/rungs/match';

const FILES = import.meta.glob<string>('../../public/rungs/cuboid-?x?x?.json', { query: '?raw', import: 'default', eager: true });
const BIG = [5, 6, 7, 8, 9];
const cube = (n: number) => buildCuboidModel(getCuboidSpec(`${n}x${n}x${n}`));

describe('the thicker outer layers of the big cubes', () => {
  it('grow with the cube from the 5×5×5 on, and no other puzzle has them', () => {
    expect([2, 3, 4].map(outerLayer)).toEqual([1, 1, 1]);
    for (const n of BIG) expect(outerLayer(n)).toBeGreaterThan(outerLayer(n - 1));
    for (const spec of CUBOID_CATALOG) if (spec.family !== 'cubes') expect(spec.outerLayer).toBeUndefined();
  });

  it('keep the corner on the cube when a face is turned 45°', () => {
    for (const n of BIG) {
      const cut = n / 2 - 1;
      expect(Math.SQRT2 * cut).toBeLessThan(cut + outerLayer(n));
    }
  });

  it.each(BIG)('%i×%i×%i: corners are the largest pieces, edges are oblong and centres square', (n) => {
    const model = cube(n);
    const outer = 2 * outerLayer(n);
    for (const p of model.pieces) {
      const size = boxSize(drawnBox(model, p.homeBox));
      size.forEach((d, a) => expect(d).toBeCloseTo(p.gridIdx[a] === 0 || p.gridIdx[a] === n - 1 ? outer : 2, 9));
    }
  });

  it('go with every turn: a turned box is drawn where the drawn box turns to', () => {
    const model = cube(8);
    for (const p of model.pieces.filter((_, i) => i % 7 === 0)) {
      for (let g = 0; g < CUBE_GROUP.mats.length; g++) {
        const a: Box6 = drawnBox(model, rotateBox(g, p.homeBox));
        rotateBox(g, drawnBox(model, p.homeBox)).forEach((x, i) => expect(a[i]).toBeCloseTo(x, 9));
      }
    }
  });

  it.each([4, ...BIG])('%i×%i×%i: the solver rungs find every piece on the model', (n) => {
    const model = cube(n);
    const { visuals, coreMesh } = buildCuboidSceneAssets(model, buildCuboidGeometry(model, true));
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);
    if (coreMesh) root.add(coreMesh);
    const ladder = asDrawn(JSON.parse(FILES[`../../public/rungs/cuboid-${n}x${n}x${n}.json`]) as Ladder);
    const { parts, report } = matchPieces(ladder, root, new THREE.PerspectiveCamera());
    expect(report).toMatchObject({ lost: [], wrongColour: 0, missing: [], torn: [] });

    // And it is the right piece: the one whose place the solver's stickers are at.
    const pieceAt = new Map(visuals.map((v) => [v.group, v.pieceId]));
    for (const part of parts.filter((p) => p.piece >= 0)) {
      const spots = ladder.stickers[part.piece];
      const half = boxSize(drawnBox(model, model.bounds))[0] / 2;
      const [x0, x1, y0, y1, z0, z1] = drawnBox(model, model.pieces[pieceAt.get(part.mesh.parent as THREE.Group)!].homeBox);
      const middle = boxCenter([x0, x1, y0, y1, z0, z1]);
      for (const s of spots) {
        [x1 - x0, y1 - y0, z1 - z0].forEach((d, a) => expect(Math.abs(s[a] * half - middle[a])).toBeLessThan(d / 2 + 1e-2));
      }
    }
  }, 60_000);
});
