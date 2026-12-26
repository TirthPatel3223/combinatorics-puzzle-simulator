/**
 * Browsers do not agree on the last digits of sines and cosines. The files are made in one of them, and what they hold must fit
 * the puzzle in all: the same pieces in the same order. `npm run bake -- --check` cuts every puzzle again with such digits
 * changed and compares.
 */

/** Script that makes Math's functions a little wrong, always in the same way for the same numbers. */
export const NOISE = `(() => {
  const bits = new DataView(new ArrayBuffer(8));
  const noisy = (f, salt) => (...a) => {
    const y = f(...a);
    if (!Number.isFinite(y) || y === 0 || Number.isInteger(y)) return y;
    bits.setFloat64(0, y + salt);
    const h = Math.imul(bits.getUint32(4) ^ Math.imul(bits.getUint32(0), 0x9e3779b1), 0x85ebca6b) >>> 28;
    return y * (1 + (h - 7.5) * 1.2e-16);
  };
  ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'hypot', 'exp', 'log', 'pow', 'cbrt'].forEach((n, i) => { Math[n] = noisy(Math[n], i); });
})()`;

/** Box and area of triangles, given by the numbers of their corners. Sharp ends of a soup without area count for nothing. */
function sizeOf(p, at) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  let area = 0;
  for (let i = 0; i + 2 < at.length; i += 3) {
    const c = [0, 1, 2].map((k) => [0, 1, 2].map((x) => p[3 * at[i + k] + x]));
    const [u, w] = [1, 2].map((k) => c[k].map((x, j) => x - c[0][j]));
    const own = Math.sqrt((u[1] * w[2] - u[2] * w[1]) ** 2 + (u[2] * w[0] - u[0] * w[2]) ** 2 + (u[0] * w[1] - u[1] * w[0]) ** 2) / 2;
    area += own;
    if (own < 1e-7) continue;
    for (const v of c) v.forEach((x, k) => ((lo[k] = Math.min(lo[k], x)), (hi[k] = Math.max(hi[k], x))));
  }
  return { box: area ? [...lo, ...hi] : [], area };
}

/**
 * What must be the same of an object that holds a mesh: its size, that of every colour, and that of every sticker. The triangles
 * themselves may differ. null: no mesh.
 */
function looks(o) {
  const p = o.isBufferGeometry ? o.attributes.position?.array : o.positions;
  if (!ArrayBuffer.isView(p)) return null;
  const at = (o.isBufferGeometry ? o.index?.array : o.indices) ?? Array.from({ length: p.length / 3 }, (_, i) => i);
  const out = { all: sizeOf(p, at) };
  const paint = o.paint ?? o.attributes?.color?.array;
  if (paint) {
    const wide = paint.length / (p.length / 3);
    const by = new Map();
    for (let i = 0; i < at.length; i++) {
      const c = Array.from(paint.subarray(at[i - (i % 3)] * wide, (at[i - (i % 3)] + 1) * wide), (x) => x.toFixed(2)).join();
      by.set(c, [...(by.get(c) ?? []), at[i]]);
      if (by.size > 60) return out;
    }
    for (const [c, own] of by) out[`colour ${c}`] = sizeOf(p, own);
  }
  if (Array.isArray(o.stickers) && Array.isArray(o.stickers[0])) {
    // From and to are vertices.
    o.stickers.forEach(([from, to], i) => (out[`sticker ${i}`] = sizeOf(p, at.filter((_, k) => at[k - (k % 3)] >= from && at[k - (k % 3)] < to))));
  }
  if (typeof o.stickersFrom === 'number') out.stickers = sizeOf(p, at.slice(o.stickersFrom));
  return out;
}
const OF_MESH = ['positions', 'normals', 'indices', 'paint', 'stickers', 'stickersFrom', 'parts', 'attributes', 'index', 'uuid', 'id', 'groups', 'bodyVerts', 'outside', 'boundingBox', 'boundingSphere', 'drawRange', 'faults', 'volume', 'area'];

/** The first place where two trees differ by more than `near`, or null. */
export function difference(a, b, near, path = '', seen = new Map()) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= near * Math.max(1, Math.abs(a)) || (Number.isNaN(a) && Number.isNaN(b)) || a === b ? null : `${path}: ${a} / ${b}`;
  if (typeof a === 'function' && typeof b === 'function') return null;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? null : `${path}: ${String(a).slice(0, 60)} / ${String(b).slice(0, 60)}`;
  if (seen.has(a)) return null;
  seen.set(a, b);
  const [x, y] = [looks(a), looks(b)];
  if (x && y) {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (!x[k] || !y[k]) {
        if ((x[k] ?? y[k]).area > 0.001) return `${path}: ${k} is only in one`;
        continue;
      }
      if (Math.max(x[k].area, y[k].area) < 0.001) continue;
      const box = x[k].box.findIndex((v, i) => !(Math.abs(v - y[k].box[i]) <= 0.01));
      if (box >= 0) return `${path}: ${k}, box ${x[k].box[box]} / ${y[k].box[box]}`;
      if (Math.abs(x[k].area - y[k].area) > 0.02 * Math.max(x[k].area, 0.05)) return `${path}: ${k}, area ${x[k].area} / ${y[k].area}`;
    }
  }
  if (a instanceof Map) return difference([...a], [...b], near, `${path}<map>`, seen);
  // The order of a set of piece numbers does not matter.
  if (a instanceof Set) return difference([...a].sort(), [...b].sort(), near, `${path}<set>`, seen);
  if (Array.isArray(a) || ArrayBuffer.isView(a)) {
    if (a.length !== b.length) return `${path}: ${a.length} / ${b.length} entries`;
    for (let i = 0; i < a.length; i++) {
      const d = difference(a[i], b[i], near, `${path}[${i}]`, seen);
      if (d) return d;
    }
    return null;
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    // What a model remembers of its own work, and whose turns it has met so far.
    if (x && y && OF_MESH.includes(k) && !(k === 'stickers' && !Array.isArray(a[k]?.[0]))) continue;
    if (k === 'pick' && ArrayBuffer.isView(a[k])) {
      const d = difference({ positions: a[k] }, { positions: b[k] }, near, `${path}.${k}`, seen);
      if (d) return d;
      continue;
    }
    if (['table', 'cache', 'grids', 'solvedIds'].includes(k)) continue;
    // Where the round of a polygon starts does not matter.
    if (k === 'verts' && Array.isArray(a[k]) && typeof a[k][0] === 'number') {
      const d = difference(new Set(a[k]), new Set(b[k]), near, `${path}.${k}`, seen);
      if (d) return d;
      continue;
    }
    const d = difference(a[k], b[k], near, `${path}.${k}`, seen);
    if (d) return d;
  }
  return null;
}
