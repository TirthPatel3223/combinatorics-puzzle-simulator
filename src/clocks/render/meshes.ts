/** The 3D model of a clock. Everything that repeats is instanced, so the largest clock is still about twenty draw calls. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Profile, RAYS, gearPoints, outlineOf, toPoints, wallOf, windowsOf } from '../outline';
import type { ClockSpec, SideColours, Vec2 } from '../spec';
import type { Train } from '../state';

/** How far from the middle a clock reaches on the stage. */
export const STAGE_RADIUS = 1.95;
const PLATE = 0.09;
const HOUR = Math.PI / 6;

/** What is drawn: like the state of a clock, but anywhere between two states. Hours are clockwise seen from the front. */
export interface Pose {
  readonly front: ArrayLike<number>;
  readonly back: ArrayLike<number>;
  readonly pinTurn: ArrayLike<number>;
  /** 1 out at the front, 0 out at the back. */
  readonly up: ArrayLike<number>;
}

/** What a click or the pointer has hit; `side` is 1 on the front and -1 on the back. */
export type Hit = { readonly pin: number; readonly side: number } | { readonly wheel: number; readonly side: number } | { readonly dial: number; readonly side: number };

const shapeOf = (points: readonly Vec2[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const holeOf = ([x, y]: Vec2, r: number) => new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true) as THREE.Path;
const flat = (shape: THREE.Shape, z = 0) => new THREE.ShapeGeometry(shape, 24).translate(0, 0, z);
const circle = ([x, y]: Vec2, r: number, z: number, segments = 40) => new THREE.CircleGeometry(r, segments).translate(x, y, z);
const plastic = (color: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, envMapIntensity: 0.8, ...more });

/** A slab with a small bevel, from z0 to z1. */
function slab(shape: THREE.Shape, z0: number, z1: number, bevel = 0): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 24 });
  return g.translate(0, 0, z0 + bevel);
}

/** Cylinder along z. */
const rod = (r: number, z0: number, z1: number, segments = 28) => new THREE.CylinderGeometry(r, r, z1 - z0, segments).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);

/** Rounded pieces of a pin: r, and the height at which its end is chamfered. */
function pinEnd(r: number, from: number, to: number): THREE.BufferGeometry {
  const c = 0.018;
  const profile = [[r, from], [r, to - c], [r - c * 0.35, to - c * 0.3], [r - c, to], [0, to]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 28).rotateX(Math.PI / 2);
}

/** The pointer of a Cube4You clock: a drop, measured on the photos in shares of the dial. */
function drop(dialR: number): THREE.Shape {
  const k = dialR / 0.387;
  const [tip, r] = [0.285 * k, 0.083 * k];
  const a = Math.asin(r / tip);
  const s = new THREE.Shape();
  s.moveTo(0, tip);
  s.lineTo(-r * Math.cos(a), r * Math.sin(a));
  s.absarc(0, 0, r, Math.PI - a, a, false);
  s.lineTo(0, tip);
  return s;
}

/** The hand of a QiYi clock: a long diamond on a ring. */
function diamond(): THREE.BufferGeometry {
  const s = shapeOf([[0, 0.33], [0.05, 0.145], [0.021, 0.07], [0.021, 0.03], [-0.021, 0.03], [-0.021, 0.07], [-0.05, 0.145]]);
  return mergeGeometries([flat(s), new THREE.CircleGeometry(0.056, 28)]);
}

interface Hands {
  readonly mesh: THREE.InstancedMesh;
  readonly of: readonly { readonly dial: number; readonly turn: number }[];
}

export class ClockModel {
  /** In stage units; its frame is the clock's: x right, y to twelve o'clock, z out of the front. */
  readonly root = new THREE.Group();
  /** Stage units per dial pitch. */
  readonly scale: number;

  private readonly dials: [front: THREE.InstancedMesh, back: THREE.InstancedMesh];
  private readonly hands: [front: Hands, back: Hands];
  private readonly wheels: THREE.InstancedMesh;
  private readonly pins: THREE.InstancedMesh[] = [];
  private readonly pinEnds: [front: THREE.InstancedMesh, back: THREE.InstancedMesh];
  private readonly solid: THREE.Object3D[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly z = new THREE.Vector3(0, 0, 1);

  constructor(readonly spec: ClockSpec) {
    const { half, front, back } = spec;
    const body = outlineOf(spec);
    this.scale = STAGE_RADIUS / (Math.max(...body) + (spec.clear ?? 0));
    this.root.scale.setScalar(this.scale);

    this.buildBody(body);
    this.dials = [this.buildDials(front, 1), this.buildDials(back, -1)];
    this.hands = [this.buildHands(front), this.buildHands(back)];

    const gear = slab(shapeOf(gearPoints(spec.gearR, spec.wheelTeeth)), -(half - PLATE) + 0.012, half - PLATE - 0.012, 0.01);
    this.wheels = this.instanced(gear, plastic(spec.maker === 'QiYi' ? 0x0d56dc : 0x1a1a1d, { roughness: 0.45 }), spec.wheels.length);
    this.solid.push(this.wheels);

    // A pin reaches from one side, flush, to `reach` beyond the other.
    const long = half + spec.reach / 2;
    const end = spec.maker === 'QiYi' ? spec.reach + 0.03 : 0.1;
    this.pins.push(this.instanced(rod(spec.pinR * 0.94, -long + 0.02, long - 0.02), plastic(0x17171a, { roughness: 0.4 }), spec.pins.length));
    const ends = (['front', 'back'] as const).map((side) => {
      const g = pinEnd(spec.pinR, long - end, long);
      if (side === 'back') g.rotateY(Math.PI);
      return this.instanced(g, plastic(spec[side].pin, { roughness: 0.45 }), spec.pins.length);
    });
    this.pinEnds = [ends[0], ends[1]];
    this.pins.push(...ends);
    if (spec.maker === 'Cube4You') {
      // The red line from the middle of a pin to its rim, on both ends.
      const line = (z: number) => new THREE.BoxGeometry(0.028, spec.pinR * 0.92, 0.006).translate(0, spec.pinR * 0.46, z);
      this.pins.push(this.instanced(mergeGeometries([line(long), line(-long)]), plastic(0xd9232f), spec.pins.length));
    }
    this.solid.push(...this.pins);
    this.light(null, null);
  }

  private instanced(g: THREE.BufferGeometry, material: THREE.Material, count: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(g, material, count);
    // The bounds of an instanced mesh would have to follow every turn.
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }

  private add(g: THREE.BufferGeometry, material: THREE.Material, solid = false): THREE.Mesh {
    const mesh = new THREE.Mesh(g, material);
    this.root.add(mesh);
    if (solid) this.solid.push(mesh);
    return mesh;
  }

  private buildBody(body: Profile): void {
    const { spec } = this;
    const { half, dials, pins, dialR, pinR, ringR, maze } = spec;
    const wall = toPoints(wallOf(spec));
    for (const [side, s] of [[spec.front, 1], [spec.back, -1]] as const) {
      // Built as a front; the back is turned about the upright axis, which mirrors the layout as seen from behind.
      const place = (g: THREE.BufferGeometry) => (s > 0 ? g : g.rotateY(Math.PI));
      const own = ([x, y]: Vec2): Vec2 => [s * x, y];
      const outline = (p: readonly Vec2[]) => (s > 0 ? [...p] : p.map(own).reverse());

      const plate = shapeOf(outline(toPoints(body)));
      dials.forEach((d) => plate.holes.push(holeOf(own(d), dialR + 0.015)));
      pins.forEach((p) => plate.holes.push(holeOf(own(p), pinR + 0.024)));
      const skin = plastic(side.plate, spec.maker === 'QiYi' ? { roughness: 0.28 } : {});
      this.add(place(slab(plate, half - PLATE, half, 0.014)), skin, true);
      this.add(place(slab(shapeOf(outline(wall)), 0, half - PLATE)), skin, true);

      // The dark gaps round dials and pins.
      const wells = [...dials.map((d) => circle(own(d), dialR + 0.03, half - PLATE + 0.004)), ...pins.map((p) => circle(own(p), pinR + 0.03, half - PLATE + 0.004, 24))];
      this.add(place(mergeGeometries(wells)), new THREE.MeshBasicMaterial({ color: 0x101018 }));

      const top = half + 0.0025;
      if (side.ring !== undefined) {
        const rings = dials.map((d) => new THREE.RingGeometry(dialR + 0.012, 0.485, 56).translate(...own(d), top - 0.001));
        this.add(place(mergeGeometries(rings)), plastic(side.ring, { roughness: 0.28 }));
      }
      if (maze) {
        // The line on the plate between two dials.
        const joints = maze.slice(1).flatMap((d, i) => {
          const [a, b] = [own(dials[maze[i]]), own(dials[d])];
          const across = Math.abs(a[0] - b[0]) > 0.5;
          const long = 1 - 2 * dialR + 0.012;
          return [new THREE.PlaneGeometry(across ? long : MAZE_WIDTH, across ? MAZE_WIDTH : long).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top)];
        });
        this.add(place(mergeGeometries(joints)), plastic(side.hand)).userData.line = true;
      } else {
        const hours: THREE.BufferGeometry[] = [];
        const twelve: THREE.BufferGeometry[] = [];
        for (const d of dials) {
          const [x, y] = own(d);
          for (let h = 0; h < 12; h++) {
            const a = h * HOUR;
            const spot = (w: number, l: number, r: number, off = 0) => new THREE.PlaneGeometry(w, l).translate(off, r, 0).rotateZ(-a).translate(x, y, top);
            if (spec.maker === 'QiYi') {
              if (h === 0) twelve.push(spot(0.026, 0.085, ringR, -0.022), spot(0.026, 0.085, ringR, 0.022));
              else if (h % 3 === 0) hours.push(spot(0.026, 0.075, ringR));
              else hours.push(circle([x + 0.407 * Math.sin(a), y + 0.407 * Math.cos(a)], 0.018, top, 14));
            } else (h ? hours : twelve).push(circle([x + ringR * Math.sin(a), y + ringR * Math.cos(a)], 0.021, top, 14));
          }
        }
        this.add(place(mergeGeometries(hours)), plastic(side.hour));
        this.add(place(mergeGeometries(twelve)), plastic(side.twelve));
      }

      if (spec.screws.length) {
        const heads = spec.screws.map((p) => rod(spec.screwR, half - 0.02, half + 0.03, 20).translate(...own(p), 0));
        const holes = spec.screws.map((p) => circle(own(p), spec.screwR * 0.55, half + 0.0315, 6));
        this.add(place(mergeGeometries(heads)), new THREE.MeshStandardMaterial({ color: 0xd5d8dd, metalness: 0.85, roughness: 0.3 }));
        this.add(place(mergeGeometries(holes)), plastic(0x2a2b30));
      }
    }
    if (spec.clear) this.buildCase(body, spec.clear);
  }

  /** The clear case of the QiYi clocks: a rim outside the plates, open in front of the wheels. */
  private buildCase(body: Profile, width: number): void {
    const { half } = this.spec;
    const disc = this.spec.outline.kind === 'disc' ? this.spec.outline.r + width : 0;
    // Outside the lobes it keeps close to them.
    const outer = body.map((r) => Math.max(disc, r + (disc ? 0.012 : width)));
    const inner = body.map((r) => r + 0.004);
    const open = windowsOf(this.spec);
    const material = new THREE.MeshPhysicalMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
    const parts: THREE.BufferGeometry[] = [];
    const rim = shapeOf(toPoints(outer));
    rim.holes.push(new THREE.Path(toPoints(inner).reverse().map(([x, y]) => new THREE.Vector2(x, y))));
    for (const z of [half - PLATE, -half]) parts.push(slab(rim, z, z + PLATE));
    const [out, ins] = [toPoints(outer), toPoints(inner)];
    const start = open.findIndex((o, k) => o && !open[(k + 1) % RAYS]);
    for (let k = 1; k <= RAYS; ) {
      const run: number[] = [];
      while (k <= RAYS && !open[(start + k) % RAYS]) run.push((start + k++) % RAYS);
      if (run.length > 1) parts.push(slab(shapeOf([...run.map((i) => out[i]), ...run.reverse().map((i) => ins[i])]), -(half - PLATE), half - PLATE));
      k++;
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.renderOrder = 1;
    this.root.add(mesh);
  }

  private buildDials(side: SideColours, s: 1 | -1): THREE.InstancedMesh {
    const { spec } = this;
    const g = rod(spec.dialR, spec.half - PLATE + 0.006, spec.half - 0.008, 48);
    if (s < 0) g.rotateY(Math.PI);
    const mesh = this.instanced(g, plastic(0xffffff, { roughness: spec.maker === 'QiYi' ? 0.35 : 0.6 }), spec.dials.length);
    spec.dials.forEach(([x, y], i) => {
      mesh.setMatrixAt(i, this.m.makeTranslation(x, y, 0));
      mesh.setColorAt(i, new THREE.Color(side.dial));
    });
    this.solid.push(mesh);
    return mesh;
  }

  private buildHands(side: SideColours): Hands {
    const { spec } = this;
    const { maze, dials, dialR } = spec;
    const z = spec.half - 0.0045;
    let of: { dial: number; turn: number }[];
    let g: THREE.BufferGeometry;
    const material = plastic(side.hand);
    if (maze) {
      // An arm from the middle of a dial to the edge, one towards each neighbour on the line.
      of = maze.flatMap((d, i) => [maze[i - 1], maze[i + 1]].flatMap((e) => (e === undefined ? [] : [{ dial: d, turn: Math.atan2(dials[e][0] - dials[d][0], dials[e][1] - dials[d][1]) }])));
      const w = MAZE_WIDTH;
      const reach = Math.sqrt(dialR ** 2 - (w / 2) ** 2);
      g = new THREE.PlaneGeometry(w, reach + w / 2).translate(0, (reach - w / 2) / 2, z);
    } else {
      of = dials.map((_, dial) => ({ dial, turn: 0 }));
      g = spec.maker === 'QiYi' ? diamond().translate(0, 0, z) : flat(drop(dialR), z);
      if (spec.maker === 'QiYi') this.pinsOfHands();
    }
    if (side === spec.back) g.rotateY(Math.PI);
    return { mesh: this.instanced(g, material, of.length), of };
  }

  /** The metal screw in the middle of a QiYi dial. */
  private pinsOfHands(): void {
    const { dials, half } = this.spec;
    const z = half - 0.003;
    this.add(mergeGeometries(dials.flatMap((d) => [circle(d, 0.032, z, 20), circle([-d[0], d[1]], 0.032, z, 20).rotateY(Math.PI)])), new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.8, roughness: 0.35 }));
  }

  update({ front, back, pinTurn, up }: Pose): void {
    const { spec, m, q, v, one, z } = this;
    const put = (mesh: THREE.InstancedMesh, i: number, [x, y]: Vec2, height: number, angle: number) => {
      mesh.setMatrixAt(i, m.compose(v.set(x, y, height), q.setFromAxisAngle(z, -angle), one));
      mesh.instanceMatrix.needsUpdate = true;
    };
    this.hands.forEach(({ mesh, of }, side) => {
      const hours = side ? back : front;
      // The arms of the maze point at real neighbours, whichever side they are on; on the back the geometry was turned with it.
      of.forEach(({ dial, turn }, i) => put(mesh, i, spec.dials[dial], 0, hours[dial] * HOUR + turn));
    });
    spec.wheels.forEach((d, i) => put(this.wheels, i, spec.dials[d], 0, front[d] * HOUR));
    const ratio = spec.wheelTeeth / spec.pinTeeth;
    spec.pins.forEach((p, i) => {
      for (const mesh of this.pins) put(mesh, i, p, (up[i] - 0.5) * spec.reach, pinTurn[i] * HOUR * ratio);
    });
  }

  /** Lights up the faces and pins of a train, or none. */
  light(train: Train | null, pin: number | null): void {
    const c = new THREE.Color();
    const white = new THREE.Color(0xffffff);
    this.dials.forEach((mesh, side) => {
      const own = side ? train?.back : train?.front;
      const { dial } = side ? this.spec.back : this.spec.front;
      this.spec.dials.forEach((_, d) => mesh.setColorAt(d, own?.has(d) ? c.set(dial).lerp(white, this.spec.maker === 'QiYi' && !side ? 0 : 0.3).multiply(this.tint(side)) : c.set(dial)));
      mesh.instanceColor!.needsUpdate = true;
    });
    this.pinEnds.forEach((mesh) => {
      this.spec.pins.forEach((_, p) => mesh.setColorAt(p, p === pin ? c.setRGB(1.5, 1.5, 1.5) : train?.pins.has(p) ? c.setRGB(1.3, 1.3, 1.3) : c.set(0xffffff)));
      mesh.instanceColor!.needsUpdate = true;
    });
  }

  /** White dials cannot get lighter, so they turn yellow. */
  private tint(side: number): THREE.Color {
    return new THREE.Color(this.spec.maker === 'QiYi' && !side ? 0xffe08a : 0xffffff);
  }

  /** What the ray of `pointer` (normalised device coordinates) meets first. */
  pick(pointer: THREE.Vector2, camera: THREE.Camera): Hit | null {
    this.ray.setFromCamera(pointer, camera);
    // The bounds are of the last pose otherwise.
    for (const o of this.solid) if (o instanceof THREE.InstancedMesh) o.boundingSphere = null;
    const hit = this.ray.intersectObjects(this.solid, false)[0];
    if (!hit) return null;
    const i = hit.instanceId ?? -1;
    const eye = this.root.worldToLocal(camera.position.clone());
    const side = eye.z < 0 ? -1 : 1;
    if (this.pins.includes(hit.object as THREE.InstancedMesh)) return { pin: i, side };
    if (hit.object === this.wheels) return { wheel: i, side };
    if (!this.dials.includes(hit.object as THREE.InstancedMesh)) return null;
    const wheel = this.spec.wheels.indexOf(i);
    return wheel < 0 ? { dial: i, side } : { wheel, side };
  }
}

const MAZE_WIDTH = 0.15;
