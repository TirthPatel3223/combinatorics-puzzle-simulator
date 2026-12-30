import * as THREE from 'three';

/**
 * Finding the piece under the pointer. Three.js looks at every triangle of a mesh in a way that makes several objects for
 * each, at every movement of the mouse. Here the triangles that the ray misses, which is nearly all, are sorted out with plain
 * numbers first; three.js then works out the hits as before, so what it reports is the same.
 */
type Inner = { _computeIntersections(raycaster: THREE.Raycaster, hits: THREE.Intersection[], ray: THREE.Ray): void };

/** The numbers of the first corners of the triangles that a ray may hit, on a scale where rounding does not matter. */
export function trianglesOnRay(position: ArrayLike<number>, index: ArrayLike<number> | null, { origin: o, direction: d }: THREE.Ray): number[] {
  const near: number[] = [];
  const count = index ? index.length : position.length / 3;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = 3 * (index ? index[i] : i);
    const b = 3 * (index ? index[i + 1] : i + 1);
    const c = 3 * (index ? index[i + 2] : i + 2);
    const ax = position[a] - o.x;
    const ay = position[a + 1] - o.y;
    const az = position[a + 2] - o.z;
    const bx = position[b] - o.x;
    const by = position[b + 1] - o.y;
    const bz = position[b + 2] - o.z;
    const cx = position[c] - o.x;
    const cy = position[c + 1] - o.y;
    const cz = position[c + 2] - o.z;
    // The ray passes a triangle on the inside if it is on the same side of all three edges.
    const u = d.x * (cy * bz - cz * by) + d.y * (cz * bx - cx * bz) + d.z * (cx * by - cy * bx);
    const v = d.x * (ay * cz - az * cy) + d.y * (az * cx - ax * cz) + d.z * (ax * cy - ay * cx);
    const w = d.x * (by * az - bz * ay) + d.y * (bz * ax - bx * az) + d.z * (bx * ay - by * ax);
    const slack = 1e-6 * (Math.abs(u) + Math.abs(v) + Math.abs(w));
    if ((u >= -slack && v >= -slack && w >= -slack) || (u <= slack && v <= slack && w <= slack)) near.push(i);
  }
  return near;
}

let done = false;
export function quickRaycasts(): void {
  if (done) return;
  done = true;
  const proto = THREE.Mesh.prototype as unknown as Inner;
  const slow = proto._computeIntersections;
  proto._computeIntersections = function (this: THREE.Mesh, raycaster, hits, ray) {
    const g = this.geometry;
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const { start, count } = g.drawRange;
    if (!p.isBufferAttribute || p.normalized || p.itemSize !== 3 || start !== 0 || count !== Infinity || g.morphAttributes.position || (this as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
      return slow.call(this, raycaster, hits, ray);
    }
    for (const i of trianglesOnRay(p.array, g.index?.array ?? null, ray)) {
      g.drawRange.start = i;
      g.drawRange.count = 3;
      slow.call(this, raycaster, hits, ray);
    }
    g.drawRange.start = start;
    g.drawRange.count = count;
  };
}
