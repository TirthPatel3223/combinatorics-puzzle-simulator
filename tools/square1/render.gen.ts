/**
 * Renders the app's own meshes through the cameras fitted by fit.py, for the layover check
 * (layover.py). Two photos leave something unknown, which is searched for by overlapping stickers:
 *
 *  - half-slice.jpg: how far the slice has gone, and the pieces in the moving half. The same search
 *    is repeated with the slice axis at other angles, which must all match worse than 15°.
 *  - scrambled.jpg: how the hidden bottom layer is made up, and how the middle sits under the top.
 *
 *   python -I tools/square1/fit.py && npx vitest run -c tools/square1/vitest.config.ts
 */

import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { MIDDLE_LEFT } from '../../src/square1/geometry';
import { type PieceVisual, buildCore, buildVisuals, placeAll } from '../../src/square1/render/meshes';
import { PIECES, Square1State } from '../../src/square1/state';

const OUT = 'fit-out/square1';
const DEG = Math.PI / 180;

interface Camera {
  readonly width: number;
  readonly height: number;
  readonly f: number;
  readonly R: number[];
  readonly t: number[];
  readonly c: number[];
}
const cameras = () => JSON.parse(readFileSync(`${OUT}/cameras.json`, 'utf8')) as Record<string, Camera>;

interface Soup {
  /** Triangle corners in the piece's own frame, nine numbers each. */
  readonly xyz: Float64Array;
  readonly sticker: boolean;
  /** The face the sticker belongs to, e.g. '+y'. */
  readonly face: string;
}

const built = buildVisuals();
const soup = (child: THREE.Object3D): Soup => {
  const mesh = child as THREE.Mesh;
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const sticker = mesh.name.startsWith('sticker-');
  return {
    xyz: Float64Array.from(g.getAttribute('position').array),
    sticker,
    face: sticker ? mesh.name.slice(8) : '',
  };
};
/** One list per piece, and the core last, which never moves. */
const SOUPS: Soup[][] = [...built.visuals.map((v) => v.group.children.map(soup)), [soup(buildCore())]];
const STILL = new THREE.Matrix4();

/** Maps a model point to [pixel x, pixel y, nearness]; bigger nearness hides smaller. */
type Project = (x: number, y: number, z: number) => [number, number, number];

const throughCamera = (cam: Camera, scale = 1): Project => {
  const { R, t, c, f } = cam;
  return (x, y, z) => {
    const X = R[0] * x + R[1] * y + R[2] * z + t[0];
    const Y = R[3] * x + R[4] * y + R[5] * z + t[1];
    const Z = R[6] * x + R[7] * y + R[8] * z + t[2];
    return [((f * X) / Z + c[0]) * scale, ((f * Y) / Z + c[1]) * scale, 1 / Z];
  };
};

/** Straight at a face of the cube, filling a square of `size` pixels. */
const faceOn = (face: 'front' | 'right' | 'top', size: number): Project => (x, y, z) => {
  const [u, v, near] = face === 'front' ? [x, -y, z] : face === 'right' ? [-z, -y, x] : [x, z, y];
  return [((u + 1) / 2) * size, ((v + 1) / 2) * size, near];
};

interface Image {
  readonly rgb: Uint8Array;
  /** 0 background, 128 plastic, 255 sticker. */
  readonly mask: Uint8Array;
}

const LIGHT = new THREE.Vector3(0.35, 0.8, 0.6).normalize();

/** `matrices[i]` takes piece i from its own frame to the frame `project` expects. */
function render(
  matrices: readonly THREE.Matrix4[],
  project: Project,
  W: number,
  H: number,
  colour: (face: string) => THREE.Color,
  shade = true,
): Image {
  const rgb = new Uint8Array(shade ? W * H * 3 : 0).fill(255);
  const mask = new Uint8Array(W * H);
  const depth = new Float64Array(W * H).fill(-Infinity);
  const body = new THREE.Color(0.09, 0.09, 0.1);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  SOUPS.forEach((meshes, piece) => {
    const m = matrices[piece] ?? STILL;
    for (const soup of meshes) {
      const p = soup.xyz;
      for (let i = 0; i < p.length; i += 9) {
        a.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m);
        b.set(p[i + 3], p[i + 4], p[i + 5]).applyMatrix4(m);
        c.set(p[i + 6], p[i + 7], p[i + 8]).applyMatrix4(m);
        const [x0, y0, d0] = project(a.x, a.y, a.z);
        const [x1, y1, d1] = project(b.x, b.y, b.z);
        const [x2, y2, d2] = project(c.x, c.y, c.z);
        const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(area) < 1e-9) continue;
        let r = 0;
        let g = 0;
        let bl = 0;
        if (shade) {
          n.subVectors(b, a).cross(e.subVectors(c, a)).normalize();
          const light = 0.62 + 0.45 * Math.max(0, n.dot(LIGHT));
          const base = soup.sticker ? colour(soup.face) : body;
          const srgb = base.clone().multiplyScalar(light).convertLinearToSRGB();
          [r, g, bl] = [srgb.r, srgb.g, srgb.b].map((v) => Math.round(255 * Math.min(1, v)));
        }
        const lowX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
        const highX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
        const lowY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
        const highY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
        for (let y = lowY; y <= highY; y++) {
          for (let x = lowX; x <= highX; x++) {
            const w1 = ((x + 0.5 - x0) * (y2 - y0) - (x2 - x0) * (y + 0.5 - y0)) / area;
            const w2 = ((x1 - x0) * (y + 0.5 - y0) - (x + 0.5 - x0) * (y1 - y0)) / area;
            if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
            const near = d0 + w1 * (d1 - d0) + w2 * (d2 - d0);
            const at = y * W + x;
            if (near <= depth[at]) continue;
            depth[at] = near;
            mask[at] = soup.sticker ? 255 : 128;
            if (shade) rgb.set([r, g, bl], at * 3);
          }
        }
      }
    }
  });
  return { rgb, mask };
}

function save(name: string, image: Image, W: number, H: number): void {
  writeFileSync(`${OUT}/${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), image.rgb]));
  writeFileSync(`${OUT}/${name}.pgm`, Buffer.concat([Buffer.from(`P5 ${W} ${H} 255\n`), image.mask]));
}

const paint = (colours: Record<string, string>) => {
  const made = Object.fromEntries(Object.entries(colours).map(([k, v]) => [k, new THREE.Color(v)]));
  return (face: string) => made[face];
};

/** Each piece's rigid motion in a position, as the app places it. */
function placements(state: Square1State): THREE.Matrix4[] {
  const visuals: PieceVisual[] = built.visuals;
  placeAll(visuals, state);
  return visuals.map((v) => new THREE.Matrix4().makeRotationFromQuaternion(v.group.quaternion));
}

/** Rings for pieces we cannot tell apart: each letter takes the next corner (C) or edge (E). */
function rings(top: string, bottom: string): [number[], number[]] {
  const corners = PIECES.flatMap((p, i) => (p.corner ? [i] : []));
  const edges = PIECES.flatMap((p, i) => (p.corner ? [] : [i]));
  const ring = (kinds: string) =>
    [...kinds].flatMap((k) => (k === 'C' ? Array<number>(2).fill(corners.shift()!) : [edges.shift()!]));
  return [ring(top), ring(bottom)];
}

/** Intersection over union of the rendered stickers with the photo's. */
function stickerScore(photo: Uint8Array, mask: Uint8Array, W: number, scale: number): number {
  const H = mask.length / W;
  let both = 0;
  let either = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = photo[Math.floor((y + 0.5) / scale) * Math.round(W / scale) + Math.floor((x + 0.5) / scale)] > 0;
      const m = mask[y * W + x] === 255;
      if (p && m) both++;
      if (p || m) either++;
    }
  }
  return both / either;
}

it('renders the solved cube face-on and through the fitted camera', () => {
  const cam = cameras().solved;
  // This cube was photographed the other way up from ours: half a turn about the front-back axis.
  const flip = new THREE.Matrix4().makeRotationZ(Math.PI);
  const matrices = placements(Square1State.solved()).map((m) => flip.clone().multiply(m));
  const colour = paint({ '-y': '#4a9a1c', '+z': '#f4404c', '-x': '#2b3d68', '+y': '#ffd21f', '-z': '#ff7417', '+x': '#10a64e' });
  save('solved', render(matrices, throughCamera(cam), cam.width, cam.height, colour), cam.width, cam.height);
  for (const face of ['front', 'right', 'top'] as const) {
    save(`solved-${face}`, render(matrices, faceOn(face, 600), 600, 600, colour), 600, 600);
  }
});

it('finds the half-made slice, and tries wrong slice axes against it', () => {
  const cam = cameras()['half-slice'];
  const photo = new Uint8Array(readFileSync(`${OUT}/half-slice.stickers`));
  const flip = new THREE.Matrix4().makeRotationZ(Math.PI);
  const scale = 0.5;
  const [W, H] = [cam.width * scale, cam.height * scale];
  const colour = paint({ '-y': '#6ab52a', '+z': '#e0521c', '-x': '#2f6fd0', '+y': '#f4f4f1', '-z': '#a8141c', '+x': '#d51c2f' });

  // The still half (our right half): its top layer on show is E E E E C, the one beneath C C C.
  // The moving half has the rest: a layer of one corner and four edges, and a layer of three corners.
  const halves: [string, string][] = [];
  for (let at = 0; at < 5; at++) {
    const four = `${'E'.repeat(at)}C${'E'.repeat(4 - at)}`;
    halves.push([four, 'CCC'], ['CCC', four]);
  }
  const axes = [15, -15, 0, 30, 45];
  const results: Record<number, { score: number; angle: number; moving: [string, string] }> = {};
  for (const axis of axes) results[axis] = { score: 0, angle: 0, moving: halves[0] };
  const pose = (moving: [string, string], axis: number, angle: number) => {
    const [top, bottom] = rings(`CCC${moving[0]}`, `EEEEC${moving[1]}`);
    const state = new Square1State(top, bottom, false);
    const turn = new THREE.Matrix4().makeRotationAxis(
      new THREE.Vector3(Math.cos(axis * DEG), 0, Math.sin(axis * DEG)),
      angle * DEG,
    );
    const goes = new Set([...top.slice(6), ...bottom.slice(6), MIDDLE_LEFT]);
    return placements(state).map((m, id) => flip.clone().multiply(goes.has(id) ? turn.clone().multiply(m) : m));
  };
  for (const moving of halves) {
    for (const axis of axes) {
      for (let angle = 0; angle < 360; angle += 3) {
        const { mask } = render(pose(moving, axis, angle), throughCamera(cam, scale), W, H, colour, false);
        const score = stickerScore(photo, mask, W, scale);
        if (score > results[axis].score) results[axis] = { score, angle, moving };
      }
    }
  }
  // then the angle to a degree
  for (const axis of axes) {
    const { moving, angle } = results[axis];
    for (let a = angle - 2; a <= angle + 2; a++) {
      const { mask } = render(pose(moving, axis, a), throughCamera(cam, scale), W, H, colour, false);
      const score = stickerScore(photo, mask, W, scale);
      if (score > results[axis].score) results[axis] = { score, angle: a, moving };
    }
  }
  writeFileSync(`${OUT}/half-slice.search.json`, JSON.stringify(results));
  const best = results[15];
  save('half-slice', render(pose(best.moving, 15, best.angle), throughCamera(cam), cam.width, cam.height, colour), cam.width, cam.height);
});

it('finds the position in the scrambled photo', () => {
  const cam = cameras().scrambled;
  const photo = new Uint8Array(readFileSync(`${OUT}/scrambled.stickers`));
  const scale = 0.5;
  const [W, H] = [cam.width * scale, cam.height * scale];
  const colour = paint({ '+y': '#e8ece8', '+z': '#e8c810', '-x': '#f06a14', '+x': '#a01820', '-z': '#2a4070', '-y': '#4a9a1c' });
  // The top layer as photographed, 15° round from our slots; the bottom is five corners and two edges.
  const top = 'CEECEECEE';
  const bottoms = new Set<string>();
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 7; j++) {
    bottoms.add(Array.from({ length: 7 }, (_, k) => (k === i || k === j ? 'E' : 'C')).join(''));
  }
  const frame = new THREE.Matrix4().makeRotationY(15 * DEG);
  const pose = (bottom: string, shift: number, under: number, flipped: boolean) => {
    const [t, b] = rings(top, bottom);
    const state = new Square1State(t, b.map((_, i) => b[(i + shift) % 12]), flipped);
    const upper = new Set(t);
    const below = new THREE.Matrix4().makeRotationY(under * 30 * DEG);
    return placements(state).map((m, id) => frame.clone().multiply(upper.has(id) ? m : below.clone().multiply(m)));
  };
  let best = { score: 0, bottom: '', shift: 0, under: 0, flipped: false };
  for (const bottom of bottoms) {
    // a ring may start part-way through a corner, so try each way of shifting it
    for (const shift of [0, 1]) {
      for (let under = 0; under < 12; under++) {
        for (const flipped of [false, true]) {
          const { mask } = render(pose(bottom, shift, under, flipped), throughCamera(cam, scale), W, H, colour, false);
          const score = stickerScore(photo, mask, W, scale);
          if (score > best.score) best = { score, bottom, shift, under, flipped };
        }
      }
    }
  }
  writeFileSync(`${OUT}/scrambled.search.json`, JSON.stringify(best));
  save('scrambled', render(pose(best.bottom, best.shift, best.under, best.flipped), throughCamera(cam), cam.width, cam.height, colour), cam.width, cam.height);
});
