/**
 * Renders the app's model after each single turn near the F-L-D corner, from the camera of a real
 * one-turn photo, with a depth buffer. Writes one colour-class image per state.
 *
 *   python -I tools/andromeda/oneturn.py camera
 *   npx vitest run -c tools/andromeda/vitest.config.ts turned
 *   python -I tools/andromeda/oneturn.py
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { AXES, axisIndex } from '../../src/andromeda/geometry';
import { type Move, formatMove, resolveMove } from '../../src/andromeda/notation';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { buildShapeGeometry, defaultCsgOptions } from '../../src/andromeda/render/csg';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

/** Pinhole camera: image = f (R p + t) / z + centre. */
interface Camera {
  readonly r: readonly number[];
  readonly t: readonly number[];
  readonly f: number;
  readonly w: number;
  readonly h: number;
}

// Same numbering as oneturn.py.
const BLACK = 1;
const CLASS: Record<string, number> = { L: 2, D: 3, F: 4 };
const OTHER = 5;

/** puzzle frame -> view frame: F up (+y), L towards the left face (+z), D towards the right face (+x). */
const view = (p: Vec3): Vec3 => [-p[1], p[2], -p[0]];

function triangle(img: Uint8Array, depth: Float64Array, w: number, h: number, v: number[][], colour: number): void {
  const [a, b, c] = v;
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const wa = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
      const wb = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const wc = 1 - wa - wb;
      if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
      // 1/z is linear across the screen; larger is nearer.
      const near = wa * a[2] + wb * b[2] + wc * c[2];
      if (near > depth[y * w + x]) {
        depth[y * w + x] = near;
        img[y * w + x] = colour;
      }
    }
  }
}

it('renders the one-turn states', async () => {
  const cam = JSON.parse(readFileSync('fit-out/andromeda/oneturn_camera.json', 'utf-8')) as Camera;
  const wasm = await loadManifoldKernel();
  const geos = SHAPES.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
  const model = new AndromedaModel();

  const project = (p: Vec3): number[] => {
    const [x, y, z] = [0, 1, 2].map((i) => cam.r[3 * i] * p[0] + cam.r[3 * i + 1] * p[1] + cam.r[3 * i + 2] * p[2] + cam.t[i]);
    return [(cam.f * x) / z + cam.w / 2, (cam.f * y) / z + cam.h / 2, 1 / z];
  };

  /** The state's pieces, optionally with the cap of one axis rotated by any angle (radians). */
  const render = (state: AndromedaState, cap?: { axis: number; angle: number }): Uint8Array => {
    const members = new Set(cap ? state.members(cap.axis) : []);
    const spin = (p: Vec3): Vec3 => {
      // Rodrigues' rotation about the cap's axis.
      const k = AXES[cap!.axis];
      const [c, sn] = [Math.cos(cap!.angle), Math.sin(cap!.angle)];
      const along = (k[0] * p[0] + k[1] * p[1] + k[2] * p[2]) * (1 - c);
      return [
        p[0] * c + (k[1] * p[2] - k[2] * p[1]) * sn + k[0] * along,
        p[1] * c + (k[2] * p[0] - k[0] * p[2]) * sn + k[1] * along,
        p[2] * c + (k[0] * p[1] - k[1] * p[0]) * sn + k[2] * along,
      ];
    };
    const img = new Uint8Array(cam.w * cam.h);
    const depth = new Float64Array(cam.w * cam.h);
    PIECES.forEach((piece, i) => {
      const geo = geos[piece.shape];
      const matrix = state.matrix(i);
      const draw = (positions: Float32Array, indices: Uint32Array, colour: number, bias: number) => {
        const pts: number[][] = [];
        for (let v = 0; v < positions.length; v += 3) {
          let p = mat3Vec(matrix, [positions[v], positions[v + 1], positions[v + 2]]);
          if (members.has(i)) p = spin(p);
          const q = project(view(p));
          q[2] *= bias;
          pts.push(q);
        }
        for (let t = 0; t < indices.length; t += 3) triangle(img, depth, cam.w, cam.h, [pts[indices[t]], pts[indices[t + 1]], pts[indices[t + 2]]], colour);
      };
      draw(geo.body.positions, geo.body.indices, BLACK, 1);
      for (const s of geo.stickers) {
        const home = piece.stickers[SHAPES[piece.shape].faces.indexOf(s.face)].color;
        draw(s.positions, s.indices, CLASS[home] ?? OTHER, 1 + 1e-6);
      }
    });
    return img;
  };

  const states: Record<string, string> = {};
  const add = (name: string, state: AndromedaState) => {
    states[name] = Buffer.from(render(state)).toString('base64');
  };
  add('solved', AndromedaState.solved(model));
  for (const name of ['Dfl', 'Fdl', 'Ldf'] as const) {
    for (const dir of [1, -1] as const) {
      for (const choice of [{ stop: 1 }, { stop: 2 }, { stop: 3 }, { stop: 1, star: true }]) {
        const move: Move = { axis: axisIndex(name), dir, ...choice };
        const state = AndromedaState.solved(model);
        const turn = resolveMove(state, move);
        if (!turn) continue;
        state.apply(turn);
        add(formatMove(move), state);
      }
    }
  }
  // The photographed cap need not be resting on a stop: also try every angle.
  for (let deg = -180; deg < 180; deg += 3) {
    states[`Dfl@${deg}`] = Buffer.from(render(AndromedaState.solved(model), { axis: axisIndex('Dfl'), angle: (deg * Math.PI) / 180 })).toString('base64');
  }
  mkdirSync('fit-out/andromeda', { recursive: true });
  writeFileSync('fit-out/andromeda/oneturn_states.json', JSON.stringify(states));
}, 600_000);
