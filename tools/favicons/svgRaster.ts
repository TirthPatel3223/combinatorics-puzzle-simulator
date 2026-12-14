/**
 * Shared pure-TypeScript 3D orthographic Z-buffer rasterizer & contour vectorizer for 64×64
 * solved-corner SVG favicons. Uses each puzzle's real Three.js meshes and its own `ViewPreset`
 * (`rows`, `azimuth`, `elevation`) so every icon matches the app's default 3D corner view.
 */

import * as THREE from 'three';
import { type ViewPreset } from '../../src/render/scene';

export const FAVICON_RES = 256;
export const FAVICON_VIEW = 64;
export const FAVICON_MARGIN = 2.0;
export const FAVICON_BODY_HEX = '#141416';

export function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function hexOfColor(c: THREE.Color): string {
  const hex = c.getHex();
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  if (r < 72 && g < 72 && b < 88) return FAVICON_BODY_HEX;
  return `#${hex.toString(16).padStart(6, '0')}`;
}

/** Exact replica of `presetQuaternion` from `src/render/scene.ts`. */
export function viewPresetQuaternion(p: ViewPreset): THREE.Quaternion {
  const m = new THREE.Matrix4().set(
    p.rows[0][0], p.rows[0][1], p.rows[0][2], 0,
    p.rows[1][0], p.rows[1][1], p.rows[1][2], 0,
    p.rows[2][0], p.rows[2][1], p.rows[2][2], 0,
    0, 0, 0, 1,
  );
  const model = new THREE.Quaternion().setFromRotationMatrix(m);
  const az = THREE.MathUtils.degToRad(p.azimuth);
  const el = THREE.MathUtils.degToRad(p.elevation);
  const eye = new THREE.PerspectiveCamera();
  eye.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  eye.lookAt(0, 0, 0);
  return eye.quaternion.clone().invert().multiply(model);
}

/** Orthographic Z-buffered color-index rasterizer looking from +Z after applying `preset`. */
export function rasterizePreset(
  root: THREE.Object3D,
  preset: ViewPreset,
): { grid: Uint16Array; palette: string[] } {
  const prevQuat = root.quaternion.clone();
  root.quaternion.copy(viewPresetQuaternion(preset));
  root.updateMatrixWorld(true);

  const camDir = new THREE.Vector3(0, 0, 1);
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);

  const visibleLayer = new THREE.Layers();
  const p = new THREE.Vector3();

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  const meshes: { mesh: THREE.Mesh; hex: string; cullBack: boolean; vertexColors: boolean }[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.layers.test(visibleLayer)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat || mat.visible === false || !mat.color) return;
    const hex = hexOfColor(mat.color);
    const cullBack = mat.side !== THREE.DoubleSide && mat.side !== THREE.BackSide;
    const vertexColors = mat.vertexColors === true && !!mesh.geometry.getAttribute('color');
    meshes.push({ mesh, hex, cullBack, vertexColors });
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
  const padPx = (FAVICON_MARGIN / FAVICON_VIEW) * FAVICON_RES;
  const scalePx = (FAVICON_RES - 2 * padPx) / span;

  const palette: string[] = ['', FAVICON_BODY_HEX];
  const colorMap = new Map<string, number>([[FAVICON_BODY_HEX, 1]]);
  const getIdx = (hex: string): number => {
    let idx = colorMap.get(hex);
    if (idx === undefined) {
      idx = palette.length;
      palette.push(hex);
      colorMap.set(hex, idx);
    }
    return idx;
  };

  const grid = new Uint16Array(FAVICON_RES * FAVICON_RES);
  const zbuf = new Float32Array(FAVICON_RES * FAVICON_RES).fill(-Infinity);

  const tmpColor = new THREE.Color();
  /** Flat colour of one triangle of a vertex-coloured mesh: the mean of its corners, snapped to 4 bits a channel. */
  const triHex = (col: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, a: number, b: number, c: number) => {
    const q = (v: number) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * 15) / 15;
    tmpColor.setRGB(
      q((col.getX(a) + col.getX(b) + col.getX(c)) / 3),
      q((col.getY(a) + col.getY(b) + col.getY(c)) / 3),
      q((col.getZ(a) + col.getZ(b) + col.getZ(c)) / 3),
    );
    return hexOfColor(tmpColor);
  };

  for (const { mesh, hex, cullBack, vertexColors } of meshes) {
    const baseIdx = getIdx(hex);
    const colorAttr = vertexColors ? mesh.geometry.getAttribute('color') : null;
    const pos = mesh.geometry.getAttribute('position');
    const idxAttr = mesh.geometry.getIndex();
    const nVert = pos.count;
    const sx = new Float32Array(nVert);
    const sy = new Float32Array(nVert);
    const sz = new Float32Array(nVert);
    for (let i = 0; i < nVert; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      sx[i] = FAVICON_RES / 2 + (p.dot(right) - cx) * scalePx;
      sy[i] = FAVICON_RES / 2 - (p.dot(up) - cy) * scalePx;
      sz[i] = p.dot(camDir);
    }

    const triCount = idxAttr ? idxAttr.count / 3 : nVert / 3;
    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(3 * t) : 3 * t;
      const i1 = idxAttr ? idxAttr.getX(3 * t + 1) : 3 * t + 1;
      const i2 = idxAttr ? idxAttr.getX(3 * t + 2) : 3 * t + 2;
      const cIdx = colorAttr ? getIdx(triHex(colorAttr, i0, i1, i2)) : baseIdx;
      const zBoost = cIdx === 1 ? 0 : 0.0008;

      const x0 = sx[i0]!, y0 = sy[i0]!, z0 = sz[i0]!;
      const x1 = sx[i1]!, y1 = sy[i1]!, z1 = sz[i1]!;
      const x2 = sx[i2]!, y2 = sy[i2]!, z2 = sz[i2]!;
      const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
      if (Math.abs(area) < 1e-4) continue;
      if (cullBack && area > 0) continue;

      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(FAVICON_RES - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(FAVICON_RES - 1, Math.ceil(Math.max(y0, y1, y2)));
      const invArea = 1 / area;

      for (let py = minY; py <= maxY; py++) {
        const cyP = py + 0.5;
        for (let px = minX; px <= maxX; px++) {
          const cxP = px + 0.5;
          const w0 = ((x1 - cxP) * (y2 - cyP) - (y1 - cyP) * (x2 - cxP)) * invArea;
          const w1 = ((x2 - cxP) * (y0 - cyP) - (y2 - cyP) * (x0 - cxP)) * invArea;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
          const z = w0 * z0 + w1 * z1 + w2 * z2 + zBoost;
          const off = py * FAVICON_RES + px;
          if (z > zbuf[off]!) {
            zbuf[off] = z;
            grid[off] = cIdx;
          }
        }
      }
    }
  }

  root.quaternion.copy(prevQuat);
  root.updateMatrixWorld(true);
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

function traceLoops(mask: Uint8Array): Pt[][] {
  const nextMap = new Map<number, number[]>();
  const vKey = (x: number, y: number) => y * (FAVICON_RES + 1) + x;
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
    x >= 0 && x < FAVICON_RES && y >= 0 && y < FAVICON_RES ? mask[y * FAVICON_RES + x]! : 0;

  for (let y = 0; y < FAVICON_RES; y++) {
    for (let x = 0; x < FAVICON_RES; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!at(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Pt[][] = [];
  const scale = FAVICON_VIEW / FAVICON_RES;

  for (const [startKey, outs] of nextMap) {
    while (outs.length > 0) {
      const loop: Pt[] = [];
      let cur = startKey;
      let prevDir = -1;
      for (let guard = 0; guard < FAVICON_RES * FAVICON_RES * 4; guard++) {
        const list = nextMap.get(cur);
        if (!list || list.length === 0) break;
        const cx = cur % (FAVICON_RES + 1);
        const cy = (cur - cx) / (FAVICON_RES + 1);
        let pickIdx = 0;
        if (list.length > 1 && prevDir >= 0) {
          let bestScore = -99;
          for (let i = 0; i < list.length; i++) {
            const nk = list[i]!;
            const nx = nk % (FAVICON_RES + 1);
            const ny = (nk - nx) / (FAVICON_RES + 1);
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
        const nx = nxt % (FAVICON_RES + 1);
        const ny = (nxt - nx) / (FAVICON_RES + 1);
        prevDir = nx > cx ? 0 : ny > cy ? 1 : nx < cx ? 2 : 3;
        loop.push([cx * scale, cy * scale]);
        cur = nxt;
        if (cur === startKey) break;
      }
      if (loop.length >= 4) {
        let area2 = 0;
        for (let i = 0; i < loop.length; i++) {
          const p0 = loop[i]!;
          const p1 = loop[(i + 1) % loop.length]!;
          area2 += p0[0] * p1[1] - p1[0] * p0[1];
        }
        if (Math.abs(area2) * 0.5 >= 0.06) {
          const smoothed = chaikinSmooth(loop);
          const closed = [...smoothed, smoothed[0]!];
          const simplified = rdp(closed, 0.14);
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

export function renderCornerFaviconSvg(
  root: THREE.Object3D,
  title: string,
  preset: ViewPreset,
  note = 'solved corner view',
): string {
  const { grid, palette } = rasterizePreset(root, preset);
  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FAVICON_VIEW} ${FAVICON_VIEW}">`,
    `  <title>${escXml(title)}</title>`,
    `  <!-- Generated by tools/favicons/svgRaster.ts (${note}) -->`,
  ];

  const bodyMask = new Uint8Array(FAVICON_RES * FAVICON_RES);
  for (let i = 0; i < grid.length; i++) if (grid[i]! > 0) bodyMask[i] = 1;
  const bodyD = loopsToPathD(traceLoops(bodyMask));
  if (bodyD) lines.push(`  <path fill="${FAVICON_BODY_HEX}" fill-rule="evenodd" d="${bodyD}"/>`);

  for (let cIdx = 2; cIdx < palette.length; cIdx++) {
    const mask = new Uint8Array(FAVICON_RES * FAVICON_RES);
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
