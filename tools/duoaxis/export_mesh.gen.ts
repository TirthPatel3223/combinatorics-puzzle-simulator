/**
 * Exports the app's own meshes (the ones the browser draws) for the photo layovers:
 * fit-out/duoaxis/mesh.json holds each piece's body and sticker triangles in home position, its
 * sticker outlines, the 24 orientations, and the piece orientations of every state up to two turns.
 *
 *   npx vitest run -c tools/duoaxis/vitest.config.ts export_mesh
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { FACE_COLORS } from '../../src/duoaxis/config';
import { MECH_FACE_ORDER, MECH_AXES, WORLD_ROTATIONS } from '../../src/duoaxis/geometry';
import { formatMove } from '../../src/duoaxis/notation';
import { DUO_PIECES } from '../../src/duoaxis/pieces';
import { buildPieceMeshSpecs, shrunkPiece, stickerWorldPolygons } from '../../src/duoaxis/render/pieces';
import { type Depth, type DuoMove, DuoState } from '../../src/duoaxis/state';

const triangles = (geo: THREE.BufferGeometry): number[][][] => {
  const pos = geo.getAttribute('position');
  const index = geo.getIndex();
  const count = index ? index.count : pos.count;
  const out: number[][][] = [];
  for (let i = 0; i < count; i += 3) {
    out.push(
      [0, 1, 2].map((k) => {
        const v = index ? index.getX(i + k) : i + k;
        return [pos.getX(v), pos.getY(v), pos.getZ(v)].map((c) => Math.round(c * 1e5) / 1e5);
      }),
    );
  }
  return out;
};

it('exports meshes and states', () => {
  const specs = buildPieceMeshSpecs(DUO_PIECES);
  const pieces = DUO_PIECES.map((p, i) => {
    const shrunk = shrunkPiece(p.poly);
    const outlines = stickerWorldPolygons(p);
    return {
      cell: p.cell,
      splitAxis: p.splitAxis,
      half: p.half,
      body: triangles(specs[i].bodyGeo),
      faces: shrunk.faces.map((f) => ({ n: f.plane.n, verts: f.verts.map((v) => shrunk.vertices[v]) })),
      stickers: p.stickers.flatMap((s, si) => {
        const geo = specs[i].stickerGeos[si];
        if (!geo) return [];
        return [{ face: s.face, color: FACE_COLORS[s.face], normal: s.normal, outline: outlines[si], tris: triangles(geo) }];
      }),
    };
  });

  const moves: DuoMove[] = [];
  for (const face of MECH_FACE_ORDER) {
    for (const depth of [0, 1, 2] as Depth[]) {
      if (depth !== 0 && face !== 'U' && face !== 'D') continue;
      for (const turns of [1, -1, 2] as const) moves.push({ face, depth, turns });
    }
  }

  const states: { name: string; orient: number[] }[] = [];
  const seen = new Set<string>();
  const push = (name: string, s: DuoState) => {
    const orient = DUO_PIECES.map((p) => s.orientationIndex(p.id));
    const key = orient.join();
    if (seen.has(key)) return;
    seen.add(key);
    states.push({ name, orient });
  };
  push('solved', DuoState.solved());
  for (const a of moves) {
    const s = DuoState.solved();
    if (s.apply(a)) push(formatMove(a), s);
  }
  for (const a of moves) {
    for (const b of moves) {
      const s = DuoState.solved();
      if (s.apply(a) && s.apply(b)) push(`${formatMove(a)} ${formatMove(b)}`, s);
    }
  }

  mkdirSync('fit-out/duoaxis', { recursive: true });
  writeFileSync(
    'fit-out/duoaxis/mesh.json',
    JSON.stringify({ mech: MECH_AXES, rotations: WORLD_ROTATIONS, pieces, states }),
  );
  console.log(`${pieces.length} pieces, ${states.length} states`);
});
