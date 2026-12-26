import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { buildCuboidModel } from '../../src/cuboids/model';
import { buildBigCubeAssets, pieceKinds } from '../../src/cuboids/render/bigCube';
import { type Ladder, asDrawn } from '../../src/rungs/data';
import { matchPieces } from '../../src/rungs/match';

const FILES = import.meta.glob<string>('../../public/rungs/cuboid-*x*x*.json', { query: '?raw', import: 'default' });
const cube = (n: number) => buildCuboidModel(getCuboidSpec(`${n}x${n}x${n}`));

describe('the solver rungs on the big cubes', () => {
  it.each([10, 11, 14, 15, 17, 18, 21])('%i: the solver rungs find every piece on the model', async (n) => {
    const model = cube(n);
    const { root, coreMesh } = buildBigCubeAssets(model);
    const stage = new THREE.Group().add(root!, coreMesh!);
    const raw = JSON.parse(await FILES[`../../public/rungs/cuboid-${n}x${n}x${n}.json`]()) as Ladder;
    const ladder = asDrawn(raw);
    const { report, parts } = matchPieces(ladder, stage, new THREE.PerspectiveCamera());
    expect(report).toMatchObject({ lost: [], wrongColour: 0, missing: [], torn: [] });
    // The right piece, not a neighbour of the same colour: every copy is of the piece whose place the solver's stickers are at.
    const kinds = pieceKinds(model);
    for (const part of parts) {
      if (part.piece < 0) continue;
      const { gridIdx } = model.pieces[kinds[part.mesh.userData.unit].pieces[part.instance]];
      for (const s of raw.stickers[part.piece]) {
        expect([0, 1, 2].map((i) => Math.min(n - 1, Math.floor(((s[i] + 1) / 2) * n)))).toEqual([...gridIdx]);
      }
    }
    expect(new Set(parts.map((p) => p.piece).filter((p) => p >= 0)).size).toBe(ladder.stickers.length);
  }, 60_000);
});
