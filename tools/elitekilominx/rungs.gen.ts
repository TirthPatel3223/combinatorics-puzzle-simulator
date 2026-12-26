/**
 * The app's Elite Kilominx as the solving pipeline reads a puzzle: where every sticker is, and which sticker
 * every turn brings to each place. Writes fit-out/elite-kilominx/puzzle.json for rungs.py.
 *
 *   npx vitest run -c tools/elitekilominx/vitest.config.ts rungs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { FACES, FACE_NAMES, GROUP } from '../../src/elitekilominx/geometry';
import { formatMove } from '../../src/elitekilominx/notation';
import { PIECES } from '../../src/elitekilominx/pieces';
import { PROTOTYPES, buildShapes } from '../../src/elitekilominx/render/csg';
import { placement } from '../../src/elitekilominx/render/meshes';
import { LAYERS } from '../../src/elitekilominx/scramble';
import { EliteKilominxState } from '../../src/elitekilominx/state';
import { type Vec3, add, mat3Vec, scale, sub, dot } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

it('writes the sticker frames and the turns', async () => {
  const shapes = buildShapes(await loadManifoldKernel());
  const stickers: { piece: number; centre: Vec3; normal: Vec3; face: number }[] = [];
  PIECES.forEach((p, piece) => {
    const m = GROUP[placement(p)];
    PROTOTYPES[p.kind].stickers.forEach((home, i) => {
      const { basis, outline } = shapes[p.kind].stickers[i];
      let area = 0;
      let c = [0, 0];
      outline.forEach((a, k) => {
        const b = outline[(k + 1) % outline.length];
        const w = a[0] * b[1] - b[0] * a[1];
        area += w * 3;
        c = [c[0] + (a[0] + b[0]) * w, c[1] + (a[1] + b[1]) * w];
      });
      const at = add(basis.origin, add(scale(basis.u, c[0] / area), scale(basis.w, c[1] / area)));
      const normal = mat3Vec(m, FACES[home].n);
      stickers.push({ piece, centre: mat3Vec(m, at), normal, face: FACES.findIndex((f) => dot(f.n, normal) > 0.99) });
    });
  });
  const place = (centre: Vec3): number => {
    const near = stickers.findIndex((s) => sub(s.centre, centre).every((x) => Math.abs(x) < 0.01));
    if (near < 0) throw new Error('a sticker landed where none was');
    return near;
  };
  const moves = FACE_NAMES.flatMap((_, face) =>
    Array.from({ length: LAYERS }, (_, layer) => [1, -1].map((k) => ({ face, k, layer }))).flat(),
  );
  const turns = moves.map((move) => {
    const s = EliteKilominxState.solved();
    s.apply(move);
    const from = new Array<number>(stickers.length).fill(-1);
    stickers.forEach((t, i) => (from[place(mat3Vec(s.pose(t.piece), t.centre))] = i));
    if (from.includes(-1)) throw new Error('two stickers landed on one place');
    return from;
  });
  mkdirSync('fit-out/elite-kilominx', { recursive: true });
  writeFileSync(
    'fit-out/elite-kilominx/puzzle.json',
    JSON.stringify({ moves: moves.map(formatMove), frames: stickers.map((s) => [...s.centre, ...s.normal]), faces: stickers.map((s) => s.face), turns }),
  );
});
