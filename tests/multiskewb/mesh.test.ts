import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';
import { type Mat3, type Vec3, cross, dot, length, mat3Mul, normalize, sub } from '../../src/puzzle/vec';
import { BALL_RADIUS, CUT, MM, SHELL_RADIUS, WINDOW_HALF, WINDOW_ROUND } from '../../src/multiskewb/config';
import { CORNERS, FACE_NORMAL, type Move, moveAngle } from '../../src/multiskewb/geometry';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, type PieceKind, SHAPES } from '../../src/multiskewb/pieces';
import {
  BALL_KINDS,
  INNER_ANGLE,
  SHELL_KINDS,
  type ShapeGeometry,
  ballSolid,
  buildAllShapes,
  defaultCsgOptions,
  shellSolid,
  windowHole,
} from '../../src/multiskewb/render/csg';
import { buildVisuals, groupPlacement } from '../../src/multiskewb/render/meshes';
import { scrambleMoves } from '../../src/multiskewb/scramble';
import { MultiSkewbState } from '../../src/multiskewb/state';
import { Overlaps, mat4Of } from '../../tools/test/overlap';

let wasm: ManifoldToplevel;
let geo: Record<PieceKind, ShapeGeometry>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  geo = buildAllShapes(wasm);
}, 300_000);

const opts = defaultCsgOptions();

/** The outline edges of a flat triangle mesh: those used by exactly one triangle. */
function outline(indices: Uint32Array): [number, number][] {
  const seen = new Map<string, [number, number]>();
  for (let k = 0; k < indices.length; k += 3) {
    for (const [a, b] of [[indices[k], indices[k + 1]], [indices[k + 1], indices[k + 2]], [indices[k + 2], indices[k]]]) {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (seen.has(key)) seen.delete(key);
      else seen.set(key, [a, b]);
    }
  }
  return [...seen.values()];
}

const vertex = (positions: Float32Array, i: number): Vec3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** Signed distance from the outline of the window on the front face of a centre (negative inside). */
function windowDistance(x: number, y: number): number {
  const du = Math.abs(x + y) / Math.SQRT2 - (WINDOW_HALF - WINDOW_ROUND);
  const dv = Math.abs(x - y) / Math.SQRT2 - (WINDOW_HALF - WINDOW_ROUND);
  return Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0) - WINDOW_ROUND;
}

/**
 * Draw the meshes as the app shows them (one-sided, nearest wins), looking along `dir`, and return the
 * rays of the picture where a sticker of the ball is on top, and those where nothing is drawn at all.
 */
function ballSeen(root: THREE.Group, dir: THREE.Vector3, size: number, half: number) {
  const u = new THREE.Vector3(0, 1, 0).cross(dir);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const v = dir.clone().cross(u);
  const depth = new Float64Array(size * size).fill(Infinity);
  const ball = new Uint8Array(size * size);
  const p = new THREE.Vector3();
  const scale = size / (2 * half);
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh.material as THREE.Material).side !== THREE.FrontSide) return;
    const isBall = mesh.name.startsWith('sticker-ball-') ? 1 : 0;
    const pos = mesh.geometry.getAttribute('position');
    const at = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      at.set([(p.dot(u) + half) * scale, (p.dot(v) + half) * scale, p.dot(dir)], 3 * i);
    }
    const index = mesh.geometry.index!.array;
    for (let k = 0; k < index.length; k += 3) {
      const a = 3 * index[k];
      const b = 3 * index[k + 1];
      const c = 3 * index[k + 2];
      const area = (at[b] - at[a]) * (at[c + 1] - at[a + 1]) - (at[b + 1] - at[a + 1]) * (at[c] - at[a]);
      // (u, v, dir) is right-handed, so a triangle facing the viewer runs clockwise here
      if (area >= -1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(at[a], at[b], at[c]) - 0.5));
      const x1 = Math.min(size - 1, Math.floor(Math.max(at[a], at[b], at[c]) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(at[a + 1], at[b + 1], at[c + 1]) - 0.5));
      const y1 = Math.min(size - 1, Math.floor(Math.max(at[a + 1], at[b + 1], at[c + 1]) - 0.5));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const wa = ((at[b] - px) * (at[c + 1] - py) - (at[b + 1] - py) * (at[c] - px)) / area;
          const wb = ((at[c] - px) * (at[a + 1] - py) - (at[c + 1] - py) * (at[a] - px)) / area;
          const wc = 1 - wa - wb;
          if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue;
          const z = wa * at[a + 2] + wb * at[b + 2] + wc * at[c + 2];
          if (z >= depth[y * size + x]) continue;
          depth[y * size + x] = z;
          ball[y * size + x] = isBall;
        }
      }
    }
  });
  const rays: THREE.Vector3[] = [];
  const empty: THREE.Vector3[] = [];
  for (let k = 0; k < ball.length; k++) {
    if (!ball[k] && depth[k] !== Infinity) continue;
    const x = ((k % size) + 0.5) / scale - half;
    const y = (Math.floor(k / size) + 0.5) / scale - half;
    (ball[k] ? rays : empty).push(u.clone().multiplyScalar(x).addScaledVector(v, y).addScaledVector(dir, -4));
  }
  return { rays, empty, pixel: 1 / scale };
}

describe('Multi-Skewb meshes', () => {
  it('gives every shape its stickers, each in one part', () => {
    for (const kind of PIECE_KINDS) {
      const { stickers } = geo[kind];
      expect(stickers.map((s) => `${s.layer} ${s.face}`)).toEqual(SHAPES[kind].stickers.map((s) => `${s.layer} ${s.face}`));
      for (const s of stickers) {
        expect(s.contours).toBe(1);
        expect(s.area).toBeGreaterThan(0.004);
      }
    }
  });

  it('winds every sticker to face outwards', () => {
    for (const kind of PIECE_KINDS) {
      for (const s of geo[kind].stickers) {
        for (let k = 0; k < s.indices.length; k += 3) {
          const [a, b, c] = [0, 1, 2].map((j) => vertex(s.positions, s.indices[k + j]));
          const n = cross(sub(b, a), sub(c, a));
          if (length(n) < 1e-7) continue; // slivers between collinear points
          const out = s.layer === 'shell' ? FACE_NORMAL[s.face] : normalize(a);
          expect(dot(n, out)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps shell stickers on the faces of their own cell, an even margin from every side', () => {
    const cut = opts.gap / 2 + opts.margin;
    for (const kind of SHELL_KINDS) {
      for (const s of geo[kind].stickers.filter((x) => x.layer === 'shell')) {
        const normal = FACE_NORMAL[s.face];
        const axis = normal.findIndex((v) => v !== 0);
        // How far a point of the face is inside each side of the piece there, less what it should keep.
        const slack = (p: Vec3): number[] => {
          const cuts = CORNERS.map((c, k) => {
            const inPlane = Math.hypot(...[0, 1, 2].filter((j) => j !== axis).map((j) => c.vertex[j]));
            const beyond = (dot(c.vertex, p) - CUT) / inPlane;
            return (SHAPES[kind].caps.includes(k) ? beyond : -beyond) - cut;
          });
          const rim = [0, 1, 2].filter((j) => j !== axis).flatMap((j) => [1 - p[j] - opts.margin, 1 + p[j] - opts.margin]);
          const window: number[] = [];
          if (kind === 'centre') {
            // distance to the rounded square turned 45°
            const u = Math.abs(p[0] + p[1]) / Math.SQRT2;
            const v = Math.abs(p[0] - p[1]) / Math.SQRT2;
            const du = u - (WINDOW_HALF - WINDOW_ROUND);
            const dv = v - (WINDOW_HALF - WINDOW_ROUND);
            const out = Math.hypot(Math.max(du, 0), Math.max(dv, 0)) + Math.min(Math.max(du, dv), 0) - WINDOW_ROUND;
            window.push(out - cut);
          }
          return [...cuts, ...rim, ...window];
        };
        let min = Infinity;
        let total = 0;
        let atMargin = 0;
        const point = (a: number): Vec3 =>
          [0, 1, 2].map((j) => (j === axis ? normal[axis] : s.positions[3 * a + j])) as unknown as Vec3;
        for (const [a, b] of outline(s.indices)) {
          const [p, q] = [point(a), point(b)];
          min = Math.min(min, ...slack(p));
          const len = length(sub(q, p));
          const mid = Math.min(...slack([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]));
          total += len;
          if (Math.abs(mid) < 0.05 * MM) atMargin += len;
        }
        // Never closer than the margin, and at exactly the margin but for the rounded corners.
        expect(min, kind).toBeGreaterThan(-0.05 * MM);
        expect(atMargin / total, kind).toBeGreaterThan(0.7);
      }
    }
  });

  it('keeps ball stickers on the ball, over their own cell', () => {
    for (const kind of BALL_KINDS) {
      for (const s of geo[kind].stickers.filter((x) => x.layer === 'ball')) {
        for (let i = 0; i < s.positions.length / 3; i++) {
          const p = vertex(s.positions, i);
          expect(length(p)).toBeCloseTo(BALL_RADIUS + opts.lift, 4);
          CORNERS.forEach((c, k) => {
            const from = Math.acos(dot(normalize(c.vertex), normalize(p)));
            if (SHAPES[kind].caps.includes(k)) expect(from).toBeLessThan(INNER_ANGLE);
            else expect(from).toBeGreaterThan(INNER_ANGLE);
          });
        }
      }
    }
  });

  it('fills the shell and the ball with its exact pieces', () => {
    const total = PIECE_KINDS.reduce((v, k) => v + COUNT[k] * geo[k].volume, 0);
    const expected = scoped((keep) => {
      let shell = keep(keep(wasm.Manifold.cube([2, 2, 2], true)).subtract(keep(wasm.Manifold.sphere(SHELL_RADIUS, 128))));
      const hole = windowHole(wasm, keep, 0);
      for (const turn of [[0, 0, 0], [180, 0, 0], [90, 0, 0], [-90, 0, 0], [0, 90, 0], [0, -90, 0]] as const) {
        shell = keep(shell.subtract(keep(hole.rotate([...turn]))));
      }
      return shell.volume() + keep(wasm.Manifold.sphere(BALL_RADIUS, opts.segments)).volume();
    });
    expect(Math.abs(total - expected) / expected).toBeLessThan(0.002);
    for (const k of PIECE_KINDS) expect(geo[k].volume).toBeGreaterThan(0.001);
  });

  it('shows the ball through the windows and nowhere else, from any side and during turns', () => {
    const { root, visuals } = buildVisuals(geo);
    const state = MultiSkewbState.solved();
    const q = new THREE.Quaternion();
    const place = (move: Move | null, t: number) => {
      const moving = new Set(move ? state.members(move.corner) : []);
      const spin = new THREE.Quaternion();
      if (move) spin.setFromAxisAngle(new THREE.Vector3(...CORNERS[move.corner].vertex).normalize(), moveAngle(move) * t);
      visuals.forEach((v, i) => {
        groupPlacement(i, state.pose(i), q);
        v.group.quaternion.copy(moving.has(i) ? spin.clone().multiply(q) : q);
      });
    };
    // face on, edge on, corner on, and in between
    const views = [
      [0, 0, 1], [1, 0, 1], [1, 1, 0], [1, 1, 1], [-1, 1, 1], [0.4, 0, 1], [1, 0, 0.8], [1, 0.12, 1],
      [0.59, 0.5, 0.81], [1, 0.3, 0.2], [-0.7, -0.45, 0.55], [0.2, -1, 0.9],
      // steeply into a window, where a line could slip between the ball and the wall
      [0.87, 0, 0.5], [0.61, 0.61, 0.5], [0.9, 0.1, 0.43],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize().negate());

    const check = (label: string) => {
      const centres = visuals.filter((v) => PIECES[v.piece].kind === 'centre');
      const toOwn = centres.map((v) => new THREE.Matrix4().makeRotationFromQuaternion(v.group.quaternion).invert());
      let leaks = 0;
      let through = 0;
      let background = 0;
      for (const dir of views) {
        const { rays, empty, pixel } = ballSeen(root, dir, 360, 1.8);
        // does this ray enter the cube by a window, `slack` outside its outline at most?
        const entersWindow = (start: THREE.Vector3, slack: number) =>
          toOwn.some((m) => {
            const o = start.clone().applyMatrix4(m);
            const d = dir.clone().applyMatrix4(m);
            if (d.z >= 0) return false;
            const hit = o.addScaledVector(d, (1 - o.z) / d.z);
            return windowDistance(hit.x, hit.y) < slack;
          });
        for (const start of rays) {
          if (entersWindow(start, opts.cutRound + pixel)) through++;
          else leaks++;
        }
        for (const start of empty) if (entersWindow(start, -pixel)) background++;
      }
      expect(through, `${label}: the ball shows through the windows`).toBeGreaterThan(2000);
      expect(leaks, `${label}: pixels of the ball seen past the shell`).toBe(0);
      expect(background, `${label}: pixels of the page seen through a window`).toBe(0);
    };

    place(null, 0);
    check('solved');
    for (const [n, move] of scrambleMoves(seeded(11), 6).entries()) {
      if (n % 2 === 0) {
        place(move, 0.37);
        check(`turn ${n} part way`);
      }
      state.apply(move);
    }
    place(null, 0);
    check('scrambled');
  }, 300_000);

  it('never overlaps two pieces, at rest or part way through a turn', () => {
    scoped((keep) => {
      const shapes = new Map(
        PIECE_KINDS.map((kind) => {
          const parts: Manifold[] = [];
          if (SHELL_KINDS.includes(kind)) parts.push(shellSolid(wasm, keep, SHAPES[kind], opts.gap, opts.boxRound, opts.cutRound));
          if (BALL_KINDS.includes(kind)) parts.push(ballSolid(wasm, keep, SHAPES[kind], opts.gap, 96));
          return [kind, keep(wasm.Manifold.compose(parts))] as const;
        }),
      );
      const place = (solid: Manifold, m: Mat3) =>
        keep(solid.transform([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1]));

      const overlaps = new Overlaps();
      const state = MultiSkewbState.solved();
      const check = (move: Move, t: number) => {
        const axis = normalize(CORNERS[move.corner].vertex);
        const a = moveAngle(move) * t;
        const [x, y, z] = axis;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const spin: Mat3 = [
          c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s,
          y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s,
          z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c),
        ];
        const moving = new Set(state.members(move.corner));
        const placed = PIECES.map((p, i) => {
          const pose = mat3Mul(state.pose(i), p.rot);
          return { shape: shapes.get(p.kind)!, at: mat4Of(moving.has(i) ? mat3Mul(spin, pose) : pose) };
        });
        let shared = 0;
        for (const i of moving) placed.forEach((other, j) => (shared += moving.has(j) ? 0 : overlaps.volume(placed[i], other)));
        expect(shared).toBeLessThan(1e-7);
      };
      // at rest: every pair
      const rest = PIECES.map((p) => place(shapes.get(p.kind)!, p.rot));
      let union = 0;
      for (const s of rest) union += s.volume();
      expect(union - keep(wasm.Manifold.union(rest)).volume()).toBeLessThan(1e-6);
      expect(rest).toHaveLength(PIECE_COUNT);

      const moves = scrambleMoves(seeded(7), 12);
      for (const move of moves) {
        for (const t of [0.13, 0.5, 0.87]) check(move, t);
        state.apply(move);
      }
    });
  }, 300_000);
});
