import * as THREE from 'three';
import type { Vec3 } from '../puzzle/vec';
import { type P2, type PlaneBasis, insetConvex, to3D } from './polygon2d';

/**
 * Thin vinyl sticker over a convex CCW outline: the same profile as the stickers of the Tangram,
 * CrazyBad and Maltese models, so every puzzle in the app has the same matte, flat-faced stickers.
 *
 *  - the cap is perfectly flat and every cap vertex carries the exact outward face normal, so it
 *    shades evenly instead of picking up a domed, gel-like highlight (what `computeVertexNormals()`
 *    produces when cap and skirt share vertices);
 *  - a very short skirt with its own tilted normals closes the edge down to the plastic, so there is
 *    never a gap at grazing angles.
 *
 * @param b       in-plane basis of the face the sticker lies on (`b.normal` is the outward normal)
 * @param outline convex CCW sticker outline in that basis, the footprint on the plastic
 * @param lift    height of the cap above the plastic, in model units
 */
export function buildVinylStickerGeometry(
  b: PlaneBasis,
  outline: readonly P2[],
  lift: number,
): THREE.BufferGeometry {
  const n: Vec3 = b.normal;
  const m = outline.length;

  // The cap is the outline pulled in a little, so the edge reads as a short slope rather than a wall.
  const capInset = lift * 0.35;
  const inset = insetConvex(outline, capInset);
  const cap: readonly P2[] = inset && inset.length === m ? inset : outline;

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // 1. Flat cap: exact face normal on every vertex.
  for (let i = 0; i < m; i++) {
    const p = to3D(b, cap[i], lift);
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
  }
  for (let k = 1; k + 1 < m; k++) indices.push(0, k, k + 1);

  // 2. Skirt: cap rim down to the footprint on the plastic. Each rim vertex gets the average of its
  //    two edge normals (outward in the face plane), tilted towards the face normal.
  const skirtTop = m;
  const skirtBase = 2 * m;
  for (let i = 0; i < m; i++) {
    const prev = outline[(i + m - 1) % m];
    const cur = outline[i];
    const next = outline[(i + 1) % m];
    // Outward edge normal of a CCW polygon edge a -> b is (dy, -dx).
    const e0x = cur[1] - prev[1];
    const e0y = -(cur[0] - prev[0]);
    const e1x = next[1] - cur[1];
    const e1y = -(next[0] - cur[0]);
    const l0 = Math.hypot(e0x, e0y) || 1;
    const l1 = Math.hypot(e1x, e1y) || 1;
    let ox = e0x / l0 + e1x / l1;
    let oy = e0y / l0 + e1y / l1;
    const ol = Math.hypot(ox, oy) || 1;
    ox /= ol;
    oy /= ol;

    const nx = ox * b.u[0] + oy * b.w[0] + 0.55 * n[0];
    const ny = ox * b.u[1] + oy * b.w[1] + 0.55 * n[1];
    const nz = ox * b.u[2] + oy * b.w[2] + 0.55 * n[2];
    const nl = 1 / Math.hypot(nx, ny, nz);

    const top = to3D(b, cap[i], lift);
    positions.push(top[0], top[1], top[2]);
    normals.push(nx * nl, ny * nl, nz * nl);
  }
  for (let i = 0; i < m; i++) {
    const base = to3D(b, outline[i], 0);
    positions.push(base[0], base[1], base[2]);
    // Same tilted normal as the matching top vertex.
    normals.push(normals[3 * (skirtTop + i)], normals[3 * (skirtTop + i) + 1], normals[3 * (skirtTop + i) + 2]);
  }
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    indices.push(skirtTop + i, skirtBase + i, skirtBase + j, skirtTop + i, skirtBase + j, skirtTop + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}
