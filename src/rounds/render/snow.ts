/** The flakes and hubs of the Snow Mystery. Outline of a flake averaged over its twelve mirror images on the shop's photo from straight above. */
import type { Vec3 } from '../../puzzle/vec';
import type { P2 } from '../puzzles/flat';
import { FLAKES, HUBS, outwards } from '../puzzles/snow';
import * as THREE from 'three';
import { type BuiltPart, MeshBuilder, reach, softMax } from './mesh';

/** Right half of a flake that points up, from the hub outwards to the notch between its two lobes. */
const HALF: readonly P2[] = [[0.104, 0.428], [0.112, 0.465], [0.126, 0.504], [0.147, 0.54], [0.174, 0.573], [0.207, 0.603], [0.24, 0.631], [0.274, 0.657], [0.308, 0.684], [0.337, 0.712], [0.364, 0.746], [0.381, 0.781], [0.391, 0.819], [0.395, 0.857], [0.388, 0.896], [0.362, 0.927], [0.324, 0.943], [0.281, 0.942], [0.242, 0.931], [0.207, 0.909], [0.176, 0.883], [0.15, 0.854], [0.124, 0.822], [0.098, 0.788], [0.072, 0.757], [0.04, 0.727], [0, 0.715]];
/** Half the thickness of an arm, of the hub, and the gap between the layers. */
export const ARM = 0.122;
export const HUB = 0.155;
const GAP = 0.003;
const BORDER = 0.014;
const STICKER = 0.004;

const line: readonly P2[] = (() => {
  const right = HALF;
  const all = [...right, ...[...right].slice(0, -1).reverse().map(([x, y]): P2 => [-x, y])];
  // Rounded a little, evenly spaced, anticlockwise.
  const n = all.length;
  return all.flatMap((b, i) => {
    const q = all[(i + 1) % n];
    const mid: P2 = [(b[0] + q[0]) / 2, (b[1] + q[1]) / 2];
    const flat = Math.abs(b[1] - 0.428) < 1e-6 && Math.abs(q[1] - 0.428) < 1e-6;
    return flat ? [b] : [b, mid];
  });
})();
function inset(points: readonly P2[], by: number): P2[] {
  const n = points.length;
  return points.map((p, i): P2 => {
    const [a, b] = [points[(i + n - 1) % n], points[(i + 1) % n]];
    const unit = (u: P2, v: P2): P2 => {
      const l = Math.hypot(v[0] - u[0], v[1] - u[1]);
      return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l];
    };
    const [u, v] = [unit(a, p), unit(p, b)];
    const m: P2 = [u[0] + v[0], u[1] + v[1]];
    const k = by / Math.max(0.35, (m[0] * u[0] + m[1] * u[1]));
    return [p[0] - m[0] * k, p[1] - m[1] * k];
  });
}

function flake(arm: number, side: 1 | -1): BuiltPart {
  const out = new MeshBuilder();
  const [ox, , oz] = outwards(arm);
  const flip = side < 0;
  // Along the arm and across it.
  const put = ([x, y]: P2, h: number): Vec3 => [ox * y - oz * x, side * h, oz * y + ox * x];
  const ring = (at: readonly P2[], h: number) => at.map((p) => put(p, h));
  const cap = (at: readonly P2[], h: number, paint: number, down = false) => {
    const v = at.map((p) => new THREE.Vector2(p[0], p[1]));
    const faces = THREE.ShapeUtils.triangulateShape(v, []).flat();
    out.add(ring(at, h), faces, paint, flip !== down);
  };
  const bevel = ([[0, 0.022], [0.0025, 0.012], [0.008, 0.004], [0.014, 0]] as const).map(([d, h]) => ring(inset(line, d), ARM - h));
  out.skin([ring(inset(line, 0.01), GAP), ring(inset(line, 0.002), GAP + 0.008), bevel[0]], -1, { flip });
  out.skin(bevel, -1, { flip });
  const top = inset(line, 0.014);
  cap(top, ARM, -1);
  cap(inset(line, 0.01), GAP, -1, true);
  const edge = inset(line, 0.014 + BORDER * 0.6);
  out.skin([ring(edge, ARM - 0.001), ring(edge, ARM + STICKER)], arm, { flip });
  cap(edge, ARM + STICKER, arm);
  return out.done();
}

const S = Math.sin(Math.PI / 6);
const C = Math.cos(Math.PI / 6);
/** The windows and the star, as fields that are negative inside; for the window that points up. */
const windowAt = (x: number, y: number) => softMax([Math.abs(x) * C - y * S + 0.013, y - 0.383, 0.158 + 3.4 * x * x - y], 0.05);
const starAt = (x: number, y: number) => softMax(Array.from({ length: 6 }, (_, k) => {
  const [c, s] = [Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3)];
  const [u, v] = [c * x - s * y, s * x + c * y];
  return v - 0.124 - 3.4 * u * u;
}), 0.012);
/** The hub: flat towards the flakes, round between them. */
const hubAt = (x: number, y: number) => softMax([...Array.from({ length: 6 }, (_, k) => x * Math.sin((k * Math.PI) / 3) + y * Math.cos((k * Math.PI) / 3) - 0.416), Math.hypot(x, y) - 0.446], 0.03);

function hub(side: 1 | -1): BuiltPart {
  const out = new MeshBuilder();
  const flip = side < 0;
  const N = 144;
  const trace = (field: (x: number, y: number) => number, from: P2, off: number, n: number): P2[] => Array.from({ length: n }, (_, i): P2 => {
    const a = (2 * Math.PI * i) / n;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = reach((t) => field(from[0] + t * c, from[1] + t * s) + off, 0.6, 0.004);
    return [from[0] + r * c, from[1] + r * s];
  });
  const ring = (at: readonly P2[], h: number): Vec3[] => at.map(([x, y]) => [x, side * h, -y]);
  const outer = (d: number) => trace(hubAt, [0, 0], d, N);
  out.skin([ring(outer(0.008), GAP), ring(outer(0.002), GAP + 0.008), ring(outer(0), GAP + 0.02), ring(outer(0), HUB - 0.045)], -1, { flip });
  out.skin([[0, 0.045], [0.004, 0.026], [0.012, 0.012], [0.024, 0.003], [0.036, 0]].map(([d, h]) => ring(outer(d), HUB - h)), -1, { flip });
  out.skin([ring(outer(0.036), HUB), ring(outer(0.15), HUB), [[0, side * HUB, 0]]], -1, { flip });
  out.skin([ring(outer(0.008), GAP), [[0, side * GAP, 0]]], -1, { flip: !flip });
  const patch = (at: readonly P2[], m: P2, paint: number) => out.skin([ring(at, HUB - 0.001), ring(at, HUB + STICKER), ring(at.map(([x, y]): P2 => [(x + m[0]) / 2, (y + m[1]) / 2]), HUB + STICKER), ring([m], HUB + STICKER)], paint, { flip });
  patch(trace(starAt, [0, 0], 0.004, 72), [0, 0], side > 0 ? 6 : 7);
  const one = trace(windowAt, [0, 0.29], 0.004, 60);
  for (let arm = 0; arm < 6; arm++) {
    const [ox, , oz] = outwards(arm);
    const spin = ([x, y]: P2): P2 => [ox * y - oz * x, -(oz * y + ox * x)];
    patch(one.map(spin), spin([0, 0.29]), arm);
  }
  return out.done();
}

export const buildSnow = (): BuiltPart[] => [...FLAKES.map((f) => flake(f.arm, f.side)), ...HUBS.map((h) => hub(h.side))];
