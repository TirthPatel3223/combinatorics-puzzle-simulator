/**
 * Perspective renders of the app's own meshes for the photo layover (layover.py, which writes the
 * camera files and calls this).
 *
 *   CAMS=fit-out/clover/cams.json npx vitest run -c tools/cloveroctahedron/vitest.config.ts render
 *
 * CAMS lists {moves?: moves from solved, out, R: row-major 3x3, t: [3], f, cx, cy, W, H}: camera point = R p + t, pixel = f x/z + c.
 * Writes <out>.ppm (colour), <out>_mask.pgm (0 background, 128 plastic, 255 sticker) and <out>_id.pgm
 * (1 + piece kind on stickers).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { APEX, CONE_ANGLE, FACE_COLORS, LOOK } from '../../src/cloveroctahedron/config';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { buildShapeCsg } from '../../src/cloveroctahedron/render/csg';
import { formatMove, parseSequence, resolveMove } from '../../src/cloveroctahedron/notation';
import { CloverOctState } from '../../src/cloveroctahedron/state';
import { AXES, AXIS_NAMES } from '../../src/cloveroctahedron/geometry';
import { type Mat3, type Vec3, axisAngleMat3, mat3Mul, mat3Vec } from '../../src/puzzle/vec';

it('renders the solved puzzle through a camera', async () => {
  const cams = JSON.parse(readFileSync(process.env.CAMS!, 'utf8')) as Camera[];
  const wasm = await loadManifoldKernel();
  const shapes = SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  // Printed by fit.py, to show that a control really is another model.
  const sum = shapes.map((s) => s.body.positions.reduce((a, x) => a + x * x, 0).toFixed(3)).join(' ');
  console.log(`MODEL half angle ${CONE_ANGLE}, tip ${APEX}, border ${LOOK.stickerMarginMm} mm, meshes ${sum}`);
  for (const cam of cams) draw(cam, shapes);
}, 900000);

interface Camera { moves?: string; /** A last turn left part way: disc and degrees. */ part?: [string, number]; /** Leave out the picture if the moves are blocked. */ skip?: boolean; out: string; R: number[]; t: number[]; f: number; cx: number; cy: number; W: number; H: number }

function draw(cam: Camera, shapes: ReturnType<typeof buildShapeCsg>[]): void {
  const { W, H, out: OUT } = cam;
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const mask = new Uint8Array(W * H);
  const ids = new Uint8Array(W * H);
  const depth = new Float32Array(W * H).fill(Infinity);
  const light: Vec3 = [0.3, 0.5, 0.8];
  const toCam = (p: Vec3): Vec3 => [
    cam.R[0] * p[0] + cam.R[1] * p[1] + cam.R[2] * p[2] + cam.t[0],
    cam.R[3] * p[0] + cam.R[4] * p[1] + cam.R[5] * p[2] + cam.t[1],
    cam.R[6] * p[0] + cam.R[7] * p[1] + cam.R[8] * p[2] + cam.t[2],
  ];
  const camPos: Vec3 = [
    -(cam.R[0] * cam.t[0] + cam.R[3] * cam.t[1] + cam.R[6] * cam.t[2]),
    -(cam.R[1] * cam.t[0] + cam.R[4] * cam.t[1] + cam.R[7] * cam.t[2]),
    -(cam.R[2] * cam.t[0] + cam.R[5] * cam.t[1] + cam.R[8] * cam.t[2]),
  ];
  const tri = (world: Vec3[], color: number[], kind: number, id: number) => {
    const u = [world[1][0] - world[0][0], world[1][1] - world[0][1], world[1][2] - world[0][2]];
    const v = [world[2][0] - world[0][0], world[2][1] - world[0][1], world[2][2] - world[0][2]];
    let n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const toEye: Vec3 = [camPos[0] - world[0][0], camPos[1] - world[0][1], camPos[2] - world[0][2]];
    if (n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] <= 0) return; // back face
    const pc = world.map(toCam);
    if (pc.some((q) => q[2] <= 0.1)) return;
    const pts = pc.map((q) => [(cam.f * q[0]) / q[2] + cam.cx, (cam.f * q[1]) / q[2] + cam.cy, q[2]]);
    const area = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1]);
    if (Math.abs(area) < 1e-9) return;
    const shade = 0.5 + 0.8 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const x0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[0]))));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(...pts.map((q) => q[0]))));
    const y0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[1]))));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(...pts.map((q) => q[1]))));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w = [0, 1, 2].map((k) => {
          const a = pts[(k + 1) % 3];
          const b = pts[(k + 2) % 3];
          return ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        });
        if (w[0] < -1e-9 || w[1] < -1e-9 || w[2] < -1e-9) continue;
        const z = w[0] * pts[0][2] + w[1] * pts[1][2] + w[2] * pts[2][2] - (kind === 255 ? 0.003 : 0);
        const at = y * W + x;
        if (z >= depth[at]) continue;
        depth[at] = z;
        mask[at] = kind;
        ids[at] = kind === 255 ? id + 1 : 0;
        for (let c = 0; c < 3; c++) rgb[3 * at + c] = Math.min(255, color[c] * (kind === 255 ? 1 : shade));
      }
    }
  };
  const hex = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const drawMesh = (pos: Float32Array, idx: Uint32Array, m: Mat3 | null, color: number[], kind: number, id: number) => {
    for (let t = 0; t < idx.length; t += 3) {
      const world = [0, 1, 2].map((k) => {
        const p: Vec3 = [pos[3 * idx[t + k]], pos[3 * idx[t + k] + 1], pos[3 * idx[t + k] + 2]];
        return m ? mat3Vec(m, p) : p;
      });
      tri(world, color, kind, id);
    }
  };
  const state = CloverOctState.solved();
  for (const m of parseSequence(cam.moves ?? '')) {
    const t = resolveMove(state, m);
    if (!t && cam.skip) return;
    if (!t) throw new Error(`Blocked at ${formatMove(m)}`);
    state.apply(t);
  }
  const last = cam.part && AXIS_NAMES.indexOf(cam.part[0]);
  const moving = new Set(last === undefined ? [] : state.members(last));
  const by = cam.part && axisAngleMat3(AXES[last!], (cam.part[1] * Math.PI) / 180);
  PIECES.forEach((piece, i) => {
    const at = moving.has(i) ? mat3Mul(by!, state.matrix(i)) : state.matrix(i);
    const g = shapes[piece.shape];
    if (!cam.skip) drawMesh(g.body.positions, g.body.indices, at, [34, 34, 38], 128, piece.shape);
    for (const s of g.stickers) {
      const k = SHAPES[piece.shape].faces.indexOf(s.face);
      drawMesh(s.positions, s.indices, at, hex(FACE_COLORS[piece.colors[k]]), 255, piece.shape);
    }
  });
  const head = (magic: string) => Buffer.from(`${magic}\n${W} ${H}\n255\n`);
  writeFileSync(`${OUT}.ppm`, Buffer.concat([head('P6'), Buffer.from(rgb)]));
  writeFileSync(`${OUT}_mask.pgm`, Buffer.concat([head('P5'), Buffer.from(mask)]));
  writeFileSync(`${OUT}_id.pgm`, Buffer.concat([head('P5'), Buffer.from(ids)]));
}
