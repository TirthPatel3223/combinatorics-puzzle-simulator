import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { test } from 'vitest';
import { type CubeFaceId, FACE_COLORS } from '../../src/insanity/config';
import { INSANITY_PIECES } from '../../src/insanity/pieces';
import { buildAllPieceMeshSpecs, buildStickerWorldPolygons } from '../../src/insanity/render/pieces';
import { generateScramble, LINERPZ_CORNER_TWIST, QUUADOR_EDGE_SWAP, runAlgorithm } from '../../src/insanity/scramble';
import { InsanityState } from '../../src/insanity/state';

function serializeState(
  outDir: string,
  name: string,
  state: InsanityState,
  specs: ReturnType<typeof buildAllPieceMeshSpecs>,
) {
  const bodies: Array<{ kind: string; verts: number[][]; tris: number[][] }> = [];
  const stickers: Array<{
    face: CubeFaceId;
    color: number;
    kind: string;
    poly3d: number[][];
    tris3d: number[][][];
  }> = [];

  const vTmp = new THREE.Vector3();
  for (let i = 0; i < INSANITY_PIECES.length; i++) {
    const piece = INSANITY_PIECES[i];
    const spec = specs[i];
    const m = state.matrix(piece.id);
    const mat4 = new THREE.Matrix4().set(
      m[0], m[1], m[2], 0,
      m[3], m[4], m[5], 0,
      m[6], m[7], m[8], 0,
      0, 0, 0, 1,
    );

    const bPos = spec.bodyGeo.getAttribute('position');
    const bIdx = spec.bodyGeo.getIndex();
    const bVerts: number[][] = [];
    for (let k = 0; k < bPos.count; k++) {
      vTmp.fromBufferAttribute(bPos, k).applyMatrix4(mat4);
      bVerts.push([vTmp.x, vTmp.y, vTmp.z]);
    }
    const bTris: number[][] = [];
    if (bIdx) {
      for (let k = 0; k < bIdx.count; k += 3) {
        bTris.push([bIdx.getX(k), bIdx.getX(k + 1), bIdx.getX(k + 2)]);
      }
    } else {
      for (let k = 0; k < bPos.count; k += 3) {
        bTris.push([k, k + 1, k + 2]);
      }
    }
    bodies.push({ kind: piece.kind, verts: bVerts, tris: bTris });

    const worldPolys = buildStickerWorldPolygons(piece);
    for (let si = 0; si < piece.stickers.length; si++) {
      const st = piece.stickers[si];
      const sg = spec.stickerGeos[si];
      const sPos = sg.getAttribute('position');
      const sIdx = sg.getIndex()!;
      const tris3d: number[][][] = [];
      for (let k = 0; k < sIdx.count; k += 3) {
        const tri: number[][] = [];
        for (let c = 0; c < 3; c++) {
          vTmp.fromBufferAttribute(sPos, sIdx.getX(k + c)).applyMatrix4(mat4);
          tri.push([vTmp.x, vTmp.y, vTmp.z]);
        }
        tris3d.push(tri);
      }
      const poly3d = worldPolys[si].map((pt) => {
        vTmp.set(pt[0], pt[1], pt[2]).applyMatrix4(mat4);
        return [vTmp.x, vTmp.y, vTmp.z];
      });
      stickers.push({
        face: st.face,
        color: FACE_COLORS[st.face],
        kind: piece.kind,
        poly3d,
        tris3d,
      });
    }
  }

  writeFileSync(
    resolve(outDir, `${name}.json`),
    JSON.stringify({ name, pieceCount: bodies.length, stickerCount: stickers.length, bodies, stickers }),
  );
}

/** Build a crisp 64x64 SVG favicon directly from our 3D model's cubic faces & asymmetrical cut polygons. */
function buildFaviconSvg(specs: ReturnType<typeof buildAllPieceMeshSpecs>): string {
  // Show the F (+Z) face sticker polygons paired with canonical Calvin's multi-color scheme across the 7 regions
  const palette = ['#f5f5f2', '#ff6a13', '#11a94f', '#1557d6', '#ffd21f', '#d0142c', '#f5f5f2'];
  const paths: string[] = [];
  let idx = 0;
  for (let i = 0; i < INSANITY_PIECES.length; i++) {
    const piece = INSANITY_PIECES[i];
    const polys = buildStickerWorldPolygons(piece);
    for (let si = 0; si < piece.stickers.length; si++) {
      if (piece.stickers[si].face !== 'F') continue;
      const pts = polys[si].map((p) => {
        const sx = 2 + ((p[0] + 1) * 0.5) * 60;
        const sy = 2 + ((1 - p[1]) * 0.5) * 60;
        return `${sx.toFixed(2)},${sy.toFixed(2)}`;
      });
      const col = palette[idx % palette.length];
      idx++;
      paths.push(`  <polygon points="${pts.join(' ')}" fill="${col}"/>`);
    }
  }
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    '  <title>Pitcher Insanity Cube</title>',
    '  <rect x="1" y="1" width="62" height="62" rx="3" fill="#16181d"/>',
    ...paths,
    '</svg>',
    '',
  ].join('\n');
}

test('export Pitcher Insanity Cube 3D meshes for photo layover & favicon', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(here, '../../dev-assets/insanity-cube/mesh_export');
  mkdirSync(outDir, { recursive: true });

  const specs = buildAllPieceMeshSpecs(INSANITY_PIECES);
  serializeState(outDir, 'insanity_solved', InsanityState.solved(), specs);
  serializeState(outDir, 'insanity_u1', runAlgorithm('U').state, specs);
  serializeState(outDir, 'insanity_quuador', runAlgorithm(QUUADOR_EDGE_SWAP).state, specs);
  serializeState(outDir, 'insanity_linerpz', runAlgorithm(LINERPZ_CORNER_TWIST).state, specs);
  serializeState(outDir, 'insanity_scrambled', generateScramble(18, 42).state, specs);

  const favPath = resolve(here, '../../public/favicons/pitcher-insanity-cube.svg');
  writeFileSync(favPath, buildFaviconSvg(specs), 'utf-8');
});
