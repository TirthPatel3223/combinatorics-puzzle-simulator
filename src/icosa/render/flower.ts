/**
 * The Wandering Tuttminx's extras: a flower-shaped gear with a knob on every face, and on every corner piece a
 * mushroom to push by with three small pins round it, which are the teeth that drive the flowers.
 * Sizes read off museum photo 7315-02 with a fitted camera (tools/icosa/wandering_pose.py).
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import type { Model, Shape } from '../model';
import type { FlowerSize } from '../spec';

interface Part {
  readonly geometry: THREE.BufferGeometry;
  /** A colour of the puzzle, or null for plastic. */
  readonly color: number | null;
}

/** A mesh as plain arrays, three numbers a vertex, three vertices a triangle. */
export interface Soup {
  readonly positions: ArrayLike<number>;
  readonly normals: ArrayLike<number>;
}

const RING = 48;
const lathe = (profile: ReadonlyArray<readonly [r: number, z: number]>, segments = RING): THREE.BufferGeometry => {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments);
  // Lathes turn round y; everything here stands on z.
  return g.rotateX(Math.PI / 2);
};
/** A straight pillar with a rounded rim. */
const pillar = (r: number, low: number, high: number, round = 0.008): THREE.BufferGeometry =>
  lathe([[r, low], ...Array.from({ length: 6 }, (_, i): [number, number] => {
    const t = (i / 5) * (Math.PI / 2);
    return [r - round + round * Math.cos(t), high - round + round * Math.sin(t)];
  }), [0, high]]);
const disc = (r: number, z: number): THREE.BufferGeometry => lathe([[r, z - 0.006], [r, z], [0, z]]);

/** A leaf lying along x from the hub, between two heights. */
function leaf(outline: ReadonlyArray<readonly [x: number, y: number]>, low: number, high: number, bevel = 0.004): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const up = outline.map(([x, y]) => new THREE.Vector2(x, y));
  const down = outline.map(([x, y]) => new THREE.Vector2(x, -y)).reverse();
  const curve = [...new THREE.SplineCurve(down).getPoints(28), ...new THREE.SplineCurve(up).getPoints(28)];
  s.setFromPoints(curve.filter((p, i) => i === 0 || p.distanceTo(curve[i - 1]) > 1e-5));
  const g = new THREE.ExtrudeGeometry(s, { depth: high - low - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1 });
  return g.translate(0, 0, low + bevel);
}

/** A frame with z along `a` and x towards `to`, standing at p. */
function frame(a: Vec3, to: Vec3, p: Vec3): THREE.Matrix4 {
  const x = normalize(sub(to, scale(a, dot(a, to))));
  const y = cross(a, x);
  return new THREE.Matrix4().set(x[0], y[0], a[0], p[0], x[1], y[1], a[1], p[1], x[2], y[2], a[2], p[2], 0, 0, 0, 1);
}

function flowerParts(model: Model, axis: number, size: FlowerSize): Part[] {
  const { a } = model.axes[axis];
  const { faces } = model.spec.solid;
  const own = faces.findIndex((f) => dot(f.n, a) > 1 - 1e-6);
  const { sides, near } = model.flowers!;
  const n = sides[axis];
  const parts: Part[] = [
    { geometry: lathe([[size.hub + 0.02, 0.01], [size.hub + 0.02, 0.038], [size.hub, 0.046], [0, 0.046]]), color: null },
    { geometry: pillar(size.knob, 0.02, size.height), color: null },
    { geometry: disc(size.knob - 0.012, size.height + 0.003), color: own },
  ];
  near[axis].forEach((other) => {
    const to = model.axes[other].a;
    const dir = normalize(sub(to, scale(a, dot(a, to))));
    const w = size.petal;
    const colour = faces.findIndex((f) => dot(f.n, to) > 1 - 1e-6);
    const turnTo = (t: number) => new THREE.Matrix4().makeRotationZ(t);
    const base = frame(a, dir, [0, 0, 0]);
    const { tip } = size;
    const petal = leaf([[size.hub, w * 0.55], [size.hub + 0.4 * (tip - size.hub), w], [tip - 0.6 * w, w * 0.95], [tip - 0.12 * w, w * 0.5], [tip, 0]], 0.026, 0.046);
    const inside = size.label;
    const sticker = leaf([[tip - inside, 0.0], [tip - inside + 0.004, w * 0.5], [tip - inside * 0.75, w * 0.72], [tip - 0.7 * w, w * 0.72], [tip - 0.32 * w, w * 0.4], [tip - 0.26 * w, 0]], 0.044, 0.05, 0);
    const black = leaf(size.pointed
      ? [[size.hub, w * 0.45], [size.hub + 0.35 * (size.black - size.hub), w * 0.5], [size.hub + 0.65 * (size.black - size.hub), w * 0.85], [size.black - 0.02, w * 0.45], [size.black, 0]]
      : [[size.hub, w * 0.7], [size.hub + 0.5 * (size.black - size.hub), w * 0.85], [size.black - 0.7 * w, w * 0.85], [size.black - 0.1 * w, w * 0.45], [size.black, 0]], 0.034, 0.054);
    parts.push({ geometry: petal.applyMatrix4(base), color: null }, { geometry: sticker.applyMatrix4(base), color: colour }, { geometry: black.applyMatrix4(turnTo(Math.PI / n)).applyMatrix4(base), color: null });
  });
  // The petals already lie along the axis; stand everything on the face.
  const up = scale(a, faces[own].d);
  const stand = frame(a, model.axes[near[axis][0]].a, up);
  return parts.map((p, i) => ({ ...p, geometry: i < 3 ? p.geometry.applyMatrix4(stand) : p.geometry.translate(...up) }));
}

const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  return flat;
};

/** One flower in its solved place, coloured. */
export function flowerGeometry(model: Model, axis: number): THREE.BufferGeometry {
  const plastic = new THREE.Color(model.spec.look.plastic);
  const f = model.spec.flowers!;
  const parts = flowerParts(model, axis, f.sizes[model.axes[axis].family]).map(({ geometry, color }) => {
    const g = plain(geometry);
    const c = color === null ? plastic : new THREE.Color(model.spec.colors[color]);
    const data = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
    return g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  });
  return mergeGeometries(parts);
}

/** The mushroom and pins of a corner piece, and the sticker on its cap, which has the colour of `capFace`. */
export function pegOf(model: Model, shape: Shape): { readonly body: Soup; readonly sticker: Soup; readonly capFace: number } | null {
  const { faces } = model.spec.solid;
  if (!model.spec.flowers || shape.faces.length !== 3) return null;
  const { cap } = model.spec.flowers;
  const corner = faces[shape.faces[0]].corners.find((p) => shape.faces.every((f) => Math.abs(dot(faces[f].n, p) - faces[f].d) < 1e-6))!;
  const a = normalize(corner);
  const base = scale(a, length(corner));
  const place = frame(a, faces[shape.faces[0]].n, base);
  const mushroom = lathe([
    [cap.stem * 1.25, -0.03], [cap.stem * 1.1, 0.02], [cap.stem, cap.height - 0.055], [cap.r * 0.75, cap.height - 0.045], [cap.r, cap.height - 0.036],
    [cap.r + 0.004, cap.height - 0.018], [cap.r, cap.height - 0.004], [cap.r - 0.006, cap.height], [0, cap.height],
  ]).applyMatrix4(place);
  // One on each of the three edges that meet here.
  const next = shape.faces.map((f) => {
    const { corners } = faces[f];
    return corners[(corners.findIndex((p) => length(sub(p, corner)) < 1e-6) + 1) % corners.length];
  });
  const pins = next.map((q) => pillar(0.011, -0.01, 0.055, 0.005).applyMatrix4(frame(a, sub(q, corner), add(corner, scale(normalize(sub(q, corner)), cap.pins)))));
  const soup = (g: THREE.BufferGeometry): Soup => ({ positions: g.getAttribute('position').array, normals: g.getAttribute('normal').array });
  return {
    body: soup(mergeGeometries([mushroom, ...pins].map(plain))),
    sticker: soup(plain(disc(cap.r - 0.018, cap.height + 0.003).applyMatrix4(place))),
    capFace: shape.faces.find((f) => faces[f].corners.length === 5)!,
  };
}
