/**
 * Pure-TypeScript vector SVG favicon generator for all 22 Tier 1 Gear Cubes!
 *
 * Renders each puzzle's real scrambled 3D Three.js meshes into a high-resolution orthographic
 * color-index buffer, extracts exact sub-pixel closed contours per color, simplifies them with
 * Ramer-Douglas-Peucker, and emits crisp 64×64 vector SVGs:
 *   - `public/favicons/gears/<id>.svg` (all 17 Unified 3×3 Gear Family puzzles)
 *   - `public/favicons/gear-3x3.svg` (top-level 3×3 Gear Cubes tab icon)
 *
 * `gears/gear-ball.svg` is the exception to the three-quarter view: it is a straight-on look at a scrambled ball (see `FACE_ON_IDS`).
 *
 * (`gear-5x5.svg`, `geared-mixup.svg`, `maltese-gear-cube.svg`, `davids-gear-cube.svg`,
 *  `gear-shift.svg`, `brams-gear-2x2.svg`, and `brams-gear-2x2-plus.svg` are rendered
 *  face-on by `render.gen.ts` + `vectorize.py`.)
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/gears.gen.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { GEAR3_CATALOG } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { Gear3Animator } from '../../src/gear3/render/animator';
import { buildGear3SceneAssets } from '../../src/gear3/render/meshes';
import { buildGear3Geometry } from '../../src/gear3/render/pieces';
import { generateGear3Scramble } from '../../src/gear3/scramble';
import { Gear3State } from '../../src/gear3/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { loadManifoldKernel } from '../../src/render/manifold';

const ROOT = join(__dirname, '../..');
const PUBLIC_FAV = join(ROOT, 'public/favicons');
const GEARS_FAV = join(PUBLIC_FAV, 'gears');
const RES = 160;
const VIEW = 64;
const MARGIN = 2.2;
const BODY_HEX = '#141416';

function hexOfColor(c: THREE.Color): string {
  const hex = c.getHex();
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  // Collapse near-black dark plastics / cores into canonical BODY_HEX so silhouettes stay crisp
  if (r < 72 && g < 72 && b < 88) return BODY_HEX;
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Orthographic Z-buffered color-index rasterizer of any Three.js puzzle root. */
function rasterizeIndex(
  root: THREE.Object3D,
  azDeg: number,
  elDeg: number,
): { grid: Uint16Array; palette: string[] } {
  root.updateMatrixWorld(true);
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  const camDir = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el),
  ).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, camDir).normalize();
  const up = new THREE.Vector3().crossVectors(camDir, right).normalize();

  const visibleLayer = new THREE.Layers();
  const p = new THREE.Vector3();

  // Pass 1: measure projected 2D bounding box so puzzle fills viewBox cleanly with MARGIN
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  const meshes: { mesh: THREE.Mesh; hex: string }[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.layers.test(visibleLayer)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat || mat.visible === false || !mat.color) return;
    const hex = hexOfColor(mat.color);
    meshes.push({ mesh, hex });
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const u = p.dot(right);
      const v = p.dot(up);
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  });

  const span = Math.max(maxU - minU, maxV - minV, 1e-4);
  const cx = (minU + maxU) / 2;
  const cy = (minV + maxV) / 2;
  const padPx = (MARGIN / VIEW) * RES;
  const scalePx = (RES - 2 * padPx) / span;

  // Palette: 0 = transparent bg, 1 = BODY_HEX, 2..N = sticker hexes
  const palette: string[] = ['', BODY_HEX];
  const colorMap = new Map<string, number>([[BODY_HEX, 1]]);
  const getIdx = (hex: string): number => {
    let idx = colorMap.get(hex);
    if (idx === undefined) {
      idx = palette.length;
      palette.push(hex);
      colorMap.set(hex, idx);
    }
    return idx;
  };

  const grid = new Uint16Array(RES * RES);
  const zbuf = new Float32Array(RES * RES).fill(-Infinity);

  // Rasterize bodies first, then stickers (small depth boost for stickers prevents z-tie noise)
  for (const { mesh, hex } of meshes) {
    const cIdx = getIdx(hex);
    const zBoost = cIdx === 1 ? 0 : 0.004;
    const pos = mesh.geometry.getAttribute('position');
    const idxAttr = mesh.geometry.getIndex();
    const nVert = pos.count;
    const sx = new Float32Array(nVert);
    const sy = new Float32Array(nVert);
    const sz = new Float32Array(nVert);
    for (let i = 0; i < nVert; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      sx[i] = RES / 2 + (p.dot(right) - cx) * scalePx;
      sy[i] = RES / 2 - (p.dot(up) - cy) * scalePx;
      sz[i] = p.dot(camDir) + zBoost;
    }

    const triCount = idxAttr ? idxAttr.count / 3 : nVert / 3;
    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(3 * t) : 3 * t;
      const i1 = idxAttr ? idxAttr.getX(3 * t + 1) : 3 * t + 1;
      const i2 = idxAttr ? idxAttr.getX(3 * t + 2) : 3 * t + 2;

      const x0 = sx[i0]!, y0 = sy[i0]!, z0 = sz[i0]!;
      const x1 = sx[i1]!, y1 = sy[i1]!, z1 = sz[i1]!;
      const x2 = sx[i2]!, y2 = sy[i2]!, z2 = sz[i2]!;
      const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
      if (Math.abs(area) < 1e-4) continue;
      // In screen coords (Y down), CCW in 3D maps to negative signed area -> backface cull positive area
      if (area > 0) continue;

      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(RES - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(RES - 1, Math.ceil(Math.max(y0, y1, y2)));
      const invArea = 1 / area;

      for (let py = minY; py <= maxY; py++) {
        const cyP = py + 0.5;
        for (let px = minX; px <= maxX; px++) {
          const cxP = px + 0.5;
          const w0 = ((x1 - cxP) * (y2 - cyP) - (y1 - cyP) * (x2 - cxP)) * invArea;
          if (w0 < -1e-4) continue;
          const w1 = ((x2 - cxP) * (y0 - cyP) - (y2 - cyP) * (x0 - cxP)) * invArea;
          if (w1 < -1e-4) continue;
          const w2 = 1 - w0 - w1;
          if (w2 < -1e-4) continue;
          const z = w0 * z0 + w1 * z1 + w2 * z2;
          const off = py * RES + px;
          if (z > zbuf[off]!) {
            zbuf[off] = z;
            grid[off] = cIdx;
          }
        }
      }
    }
  }

  return { grid, palette };
}

type Pt = readonly [number, number];

function rdp(pts: readonly Pt[], eps: number): Pt[] {
  if (pts.length <= 3) return [...pts];
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  let maxDist = -1;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const d =
      lenSq < 1e-12
        ? Math.hypot(p[0] - a[0], p[1] - a[1])
        : Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / Math.sqrt(lenSq);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = rdp(pts.slice(0, idx + 1), eps);
    const right = rdp(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [a, b];
}

function chaikinSmooth(loop: readonly Pt[]): Pt[] {
  const n = loop.length;
  if (n < 3) return [...loop];
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = loop[i]!;
    const p1 = loop[(i + 1) % n]!;
    out.push([0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]]);
    out.push([0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]]);
  }
  return out;
}

/** Trace exact closed boundary loops around a boolean mask on the RES×RES pixel grid. */
function traceLoops(mask: Uint8Array): Pt[][] {
  // Directed boundary edges on integer grid (0..RES): keep inside pixel on the right
  const nextMap = new Map<number, number[]>();
  const vKey = (x: number, y: number) => y * (RES + 1) + x;
  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const k0 = vKey(x0, y0);
    const k1 = vKey(x1, y1);
    let arr = nextMap.get(k0);
    if (!arr) {
      arr = [];
      nextMap.set(k0, arr);
    }
    arr.push(k1);
  };

  const at = (x: number, y: number) =>
    x >= 0 && x < RES && y >= 0 && y < RES ? mask[y * RES + x]! : 0;

  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!at(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Pt[][] = [];
  const scale = VIEW / RES;

  for (const [startKey, outs] of nextMap) {
    while (outs.length > 0) {
      const loop: Pt[] = [];
      let cur = startKey;
      let prevDir = -1;
      for (let guard = 0; guard < RES * RES * 4; guard++) {
        const list = nextMap.get(cur);
        if (!list || list.length === 0) break;
        const cx = cur % (RES + 1);
        const cy = (cur - cx) / (RES + 1);
        // Prefer turning right/continuing cleanly at pinch vertices
        let pickIdx = 0;
        if (list.length > 1 && prevDir >= 0) {
          let bestScore = -99;
          for (let i = 0; i < list.length; i++) {
            const nk = list[i]!;
            const nx = nk % (RES + 1);
            const ny = (nk - nx) / (RES + 1);
            const d = nx > cx ? 0 : ny > cy ? 1 : nx < cx ? 2 : 3;
            const turn = (d - prevDir + 4) % 4;
            const score = turn === 1 ? 3 : turn === 0 ? 2 : 1;
            if (score > bestScore) {
              bestScore = score;
              pickIdx = i;
            }
          }
        }
        const nxt = list.splice(pickIdx, 1)[0]!;
        const nx = nxt % (RES + 1);
        const ny = (nxt - nx) / (RES + 1);
        prevDir = nx > cx ? 0 : ny > cy ? 1 : nx < cx ? 2 : 3;
        loop.push([cx * scale, cy * scale]);
        cur = nxt;
        if (cur === startKey) break;
      }
      if (loop.length >= 4) {
        // Compute signed area to drop tiny 1-pixel speckles (< 0.12 sq viewBox units)
        let area2 = 0;
        for (let i = 0; i < loop.length; i++) {
          const p0 = loop[i]!;
          const p1 = loop[(i + 1) % loop.length]!;
          area2 += p0[0] * p1[1] - p1[0] * p0[1];
        }
        if (Math.abs(area2) * 0.5 >= 0.14) {
          const smoothed = chaikinSmooth(loop);
          const closed = [...smoothed, smoothed[0]!];
          const simplified = rdp(closed, 0.22);
          if (simplified.length >= 4) loops.push(simplified.slice(0, -1));
        }
      }
    }
  }
  return loops;
}

function loopsToPathD(loops: readonly Pt[][]): string {
  const parts: string[] = [];
  for (const loop of loops) {
    let s = `M${loop[0]![0].toFixed(2)} ${loop[0]![1].toFixed(2)}`;
    for (let i = 1; i < loop.length; i++) {
      s += `L${loop[i]![0].toFixed(2)} ${loop[i]![1].toFixed(2)}`;
    }
    parts.push(`${s}Z`);
  }
  return parts.join('');
}

function renderSvg(root: THREE.Object3D, title: string, azDeg: number, elDeg: number): string {
  const { grid, palette } = rasterizeIndex(root, azDeg, elDeg);
  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}">`,
    `  <title>${escXml(title)}</title>`,
  ];

  // 1. Dark plastic silhouette from all non-background pixels
  const bodyMask = new Uint8Array(RES * RES);
  for (let i = 0; i < grid.length; i++) if (grid[i]! > 0) bodyMask[i] = 1;
  const bodyD = loopsToPathD(traceLoops(bodyMask));
  if (bodyD) lines.push(`  <path fill="${BODY_HEX}" fill-rule="evenodd" d="${bodyD}"/>`);

  // 2. Each distinct sticker color on top
  for (let cIdx = 2; cIdx < palette.length; cIdx++) {
    const mask = new Uint8Array(RES * RES);
    let count = 0;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === cIdx) {
        mask[i] = 1;
        count++;
      }
    }
    if (count < 4) continue;
    const d = loopsToPathD(traceLoops(mask));
    if (d) lines.push(`  <path fill="${palette[cIdx]}" fill-rule="evenodd" d="${d}"/>`);
  }

  lines.push('</svg>\n');
  return lines.join('\n');
}

/** Puzzles whose favicon is a straight-on look at one face of a scrambled puzzle, not the three-quarter view. */
const FACE_ON_IDS = new Set(['gear-cube', 'gear-ball']);
const FACE_ON_SEEDS = 80;

/**
 * How good a straight-on scramble looks as a favicon: the sticker colours should be spread evenly (none hogging the
 * ball, all six present) and neighbouring stickers should mostly differ, so it reads as scrambled at 16 px.
 */
function faceOnScore(grid: Uint16Array, palette: readonly string[]): number {
  const area = new Map<number, number>();
  let total = 0;
  for (const c of grid) {
    if (c < 2) continue;
    area.set(c, (area.get(c) ?? 0) + 1);
    total++;
  }
  if (!total) return -Infinity;
  const byHex = new Map<string, number>();
  for (const [c, a] of area) byHex.set(palette[c]!, (byHex.get(palette[c]!) ?? 0) + a);
  let entropy = 0;
  let maxShare = 0;
  for (const a of byHex.values()) {
    const q = a / total;
    entropy -= q * Math.log(q);
    maxShare = Math.max(maxShare, q);
  }
  const step = 9; // a bit more than a plate gap at RES 160
  let pairs = 0;
  let same = 0;
  for (let y = 0; y + step < RES; y++) {
    for (let x = 0; x + step < RES; x++) {
      const k = y * RES + x;
      const c = grid[k]!;
      if (c < 2) continue;
      for (const n of [k + step, k + step * RES]) {
        const d = grid[n]!;
        if (d < 2) continue;
        pairs++;
        if (palette[d] === palette[c]) same++;
      }
    }
  }
  const sameShare = pairs ? same / pairs : 0;
  return entropy + Math.min(byHex.size, 6) * 0.05 - 3 * Math.max(0, maxShare - 0.26) - 1.5 * sameShare;
}

it('generates crisp vector SVG favicons for all 22 Tier 1 Gear Cubes', async () => {
  mkdirSync(GEARS_FAV, { recursive: true });
  const wasm = await loadManifoldKernel();

  // 1. All 17 Unified 3×3 Gear Family puzzles
  const only = process.env.FAV_ONLY;
  let seedBase = 101;
  for (const spec of GEAR3_CATALOG) {
    const curSeed = seedBase++;
    if (only && spec.id !== only) continue;
    const model = buildGear3Model(spec);
    const geo = buildGear3Geometry(wasm, model);
    const assets = buildGear3SceneAssets(model, geo);
    const root = new THREE.Group();
    for (const v of assets.visuals) {
      root.add(v.baseGroup);
      if (v.cogGroup) root.add(v.cogGroup);
    }
    root.add(assets.coreMesh);

    const anim = new Gear3Animator(assets.visuals, Gear3State.solved(model));
    const seq = generateGear3Scramble(model, mulberry32(curSeed));
    anim.reset(Gear3State.solved(model).applyAll(seq));

    let svg: string;
    if (FACE_ON_IDS.has(spec.id)) {
      // Straight at the F face (U on top, R to the right), in the best-looking of a seeded set of scrambles.
      let bestSeed = -1;
      let bestScore = -Infinity;
      for (let sd = 1; sd <= FACE_ON_SEEDS; sd++) {
        anim.reset(Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(sd))));
        const { grid, palette } = rasterizeIndex(root, 0, 0);
        const sc = faceOnScore(grid, palette);
        if (sc > bestScore) {
          bestScore = sc;
          bestSeed = sd;
        }
      }
      anim.reset(Gear3State.solved(model).applyAll(generateGear3Scramble(model, mulberry32(bestSeed))));
      svg = renderSvg(root, spec.name, 0, 0);
      mkdirSync(join(__dirname, 'out'), { recursive: true });
      writeFileSync(join(__dirname, 'out', `${spec.id}-faceon-seed.txt`), `seed ${bestSeed}, score ${bestScore.toFixed(3)}
`, 'utf8');
    } else {
      // Cubic face puzzles look crispest at slight isometric angle showing 3 faces + gear teeth;
      // curved & polyhedral mods shine at 34°/24° showing their unmistakable 3D silhouette!
      const az = spec.family === 'core-cubic' ? 28 : 34;
      const el = spec.family === 'core-cubic' ? 22 : 24;
      svg = renderSvg(root, spec.name, az, el);
    }

    writeFileSync(join(GEARS_FAV, `${spec.id}.svg`), svg, 'utf8');
    if (spec.id === 'gear-cube') {
      const tabSvg = svg.replace(`<title>${escXml(spec.name)}</title>`, '<title>Gear Cubes (3×3)</title>');
      writeFileSync(join(PUBLIC_FAV, 'gear-3x3.svg'), tabSvg, 'utf8');
    }
  }

  // 2–5. Gear 5×5×5, Gear Shift, and Bram & Oskar Gear 2×2 / Plus are rendered face-on via `render.gen.ts` + `vectorize.py`.
}, 600_000);
