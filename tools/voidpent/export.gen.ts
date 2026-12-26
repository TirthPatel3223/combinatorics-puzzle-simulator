/**
 * Draws the app's final meshes (bodies, rings, corner triangles and wall dots) through the cameras fitted by
 * tools/voidpent/fit/camera.py, as one class per pixel, for tools/voidpent/fit/layover.py. `wrong` is the same
 * puzzle with the rings 10% larger, the triangles 10% smaller and the dots 25% larger, to show that the layover
 * tells a wrong model from the right one.
 *
 *   npx vitest run -c tools/voidpent/vitest.config.ts export
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACES } from '../../src/voidpent/geometry';
import { PIECES } from '../../src/voidpent/pieces';
import { buildBodies, buildVisuals, dotPlace } from '../../src/voidpent/render/meshes';

const SCALE = 3;
const CLASS = { body: 1, ring: 2, tip: 3, dot: 4 } as const;

interface Camera {
  readonly w: number;
  readonly h: number;
  /** Rotation vector, translation, focal length in pixels. */
  readonly cam: readonly number[];
}

interface Soup {
  readonly kind: keyof typeof CLASS;
  readonly tris: Float64Array;
}

function soups(wrong: boolean): Soup[] {
  return kernel.visuals.flatMap((v, piece) => {
    let dot = 0;
    return v.group.children.map((child): Soup => {
      const mesh = child as THREE.Mesh;
      const kind = (mesh.name.split('-')[0] || 'body') as keyof typeof CLASS;
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      const at = g.getAttribute('position');
      const tris = new Float64Array(at.count * 3);
      for (let i = 0; i < at.count; i++) tris.set([at.getX(i), at.getY(i), at.getZ(i)], 3 * i);
      // what the sticker is centred on, for the deliberately wrong copy
      let centre: THREE.Vector3 | null = null;
      if (wrong && kind === 'ring') centre = new THREE.Vector3(...FACES[PIECES[piece].faces[0]].n);
      if (wrong && kind === 'tip') {
        g.computeBoundingBox();
        centre = g.boundingBox!.getCenter(new THREE.Vector3());
      }
      if (wrong && kind === 'dot') {
        const s = PIECES[piece].stickers.filter((q) => q.kind === 'dot')[dot++];
        centre = new THREE.Vector3(...dotPlace(PIECES[piece].faces[0], s.home).at);
      }
      if (centre) {
        const k = kind === 'ring' ? 1.1 : kind === 'tip' ? 0.9 : 1.25;
        for (let i = 0; i < tris.length; i++) tris[i] = centre.getComponent(i % 3) + k * (tris[i] - centre.getComponent(i % 3));
      }
      return { kind, tris };
    });
  });
}

/**
 * From the app's frame to the one the cameras were fitted in, where a face looks along +z with a neighbour
 * straight up: the app's F goes to +z and U above it. The solid is the same, so this is only a rotation.
 */
const TO_CAMERA_FRAME = (() => {
  const front = new THREE.Vector3(...FACES[1].n);
  const up = new THREE.Vector3(...FACES[0].n);
  up.addScaledVector(front, -up.dot(front)).normalize();
  const side = new THREE.Vector3().crossVectors(up, front);
  return new THREE.Matrix4().makeBasis(side, up, front).transpose();
})();

/** One class per pixel, nearest surface first (1/z is linear over a triangle on the screen). */
function draw(c: Camera, meshes: readonly Soup[], dots: boolean): { w: number; h: number; pixels: Uint8Array } {
  const [rx, ry, rz, tx, ty, tz, f] = c.cam;
  const axis = new THREE.Vector3(rx, ry, rz);
  const turn = new THREE.Matrix4().makeRotationAxis(axis.clone().normalize(), axis.length()).multiply(TO_CAMERA_FRAME);
  const [w, h] = [c.w * SCALE, c.h * SCALE];
  const pixels = new Uint8Array(w * h);
  const depth = new Float64Array(w * h);
  const p = new THREE.Vector3();
  const corner = [0, 0, 0].map(() => [0, 0, 0]);
  for (const { kind, tris } of meshes) {
    if (kind === 'dot' && !dots) continue;
    for (let t = 0; t < tris.length; t += 9) {
      for (let k = 0; k < 3; k++) {
        p.fromArray(tris, t + 3 * k).applyMatrix4(turn);
        const z = p.z + tz;
        corner[k] = [(c.w / 2 + (f * (p.x + tx)) / z) * SCALE - 0.5, (c.h / 2 + (f * (p.y + ty)) / z) * SCALE - 0.5, 1 / z];
      }
      const [a, b, d] = corner;
      const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0])));
      const x1 = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], d[0])));
      const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1])));
      const y1 = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], d[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const l1 = ((x - a[0]) * (d[1] - a[1]) - (y - a[1]) * (d[0] - a[0])) / area;
          const l2 = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area;
          if (l1 < -1e-9 || l2 < -1e-9 || l1 + l2 > 1 + 1e-9) continue;
          const inv = a[2] + l1 * (b[2] - a[2]) + l2 * (d[2] - a[2]);
          if (inv <= depth[y * w + x]) continue;
          depth[y * w + x] = inv;
          pixels[y * w + x] = CLASS[kind];
        }
      }
    }
  }
  return { w, h, pixels };
}

let kernel: ReturnType<typeof buildVisuals>;

it('draws the model through every fitted camera', async () => {
  kernel = buildVisuals(buildBodies(await loadManifoldKernel()));
  const cameras = JSON.parse(readFileSync('fit-out/voidpent/cameras.json', 'utf8')) as Record<string, Camera>;
  mkdirSync('fit-out/voidpent/labels', { recursive: true });
  const right = soups(false);
  const wrong = soups(true);
  for (const [name, c] of Object.entries(cameras)) {
    for (const [variant, meshes] of [
      ['right', right],
      ['wrong', wrong],
    ] as const) {
      // the museum's copy and TheCubicle's plain one carry no dots
      const image = draw(c, meshes, name.startsWith('mf8'));
      writeFileSync(`fit-out/voidpent/labels/${name}-${variant}.bin`, image.pixels);
    }
  }
});
