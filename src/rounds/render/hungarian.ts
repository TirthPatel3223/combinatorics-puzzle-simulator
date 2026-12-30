/**
 * The Hungarian Rings: 38 balls, and the plastic they run in. The plastic is a stadium round both rings with a groove cut along
 * each; what stays between the grooves falls apart by itself into the rim, the two wedges outside the crossings, the walls, and the
 * lens in the middle. Inside the left ring is a sunken dish, inside the right one a hole.
 */
import type { ManifoldToplevel } from 'manifold-3d';
import type { Vec3 } from '../../puzzle/vec';
import { BALLS, RINGS_APART, SHADE, SHAPE, middleX } from '../puzzles/hungarian';
import type { BuiltPart } from './mesh';

const R = SHAPE.ball;
const MID = SHAPE.centre;
/** Heights and widths of the plastic, read off the photos and fitted over them (tools/hungarian/sweep.py). */
export const PLASTIC = {
  /** Outside of the stadium from the middle of a ring. */
  outside: 1.215,
  /** Top of the rim and of the walls, above the middle of the balls. */
  lip: 0.03,
  /** The body from the top of the rim down, somewhat under the half inch Storer gives for the whole. */
  thick: 0.37,
  /** Half the width of a groove. */
  groove: R + 0.006,
  /** Width of a wall beside a groove, inside a ring. */
  wall: 0.095,
  /** Depth of the dish below the top. */
  dish: 0.15,
  /** Bevels. */
  edge: 0.014,
};

const TOP = MID + PLASTIC.lip;
const BOTTOM = TOP - PLASTIC.thick;
/** The balls rest on the floor of a groove. */
const FLOOR = MID - R - 0.001;

/** A ball as a finely divided icosahedron, with the normals of a true ball. */
function ball(at: Vec3, paint: number, levels = 3): BuiltPart {
  const t = (1 + Math.sqrt(5)) / 2;
  const unit = (v: number[]): Vec3 => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const verts: Vec3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let l = 0; l < levels; l++) {
    const halves = new Map<number, number>();
    const half = (a: number, b: number) => {
      const key = a < b ? a * 0x10000 + b : b * 0x10000 + a;
      let k = halves.get(key);
      if (k === undefined) halves.set(key, (k = verts.push(unit(verts[a].map((x, i) => x + verts[b][i]))) - 1));
      return k;
    };
    faces = faces.flatMap(([a, b, c]) => {
      const [x, y, z] = [half(a, b), half(b, c), half(c, a)];
      return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]];
    });
  }
  return {
    positions: Float32Array.from(verts.flatMap((v) => v.map((x, i) => at[i] + R * x))),
    normals: Float32Array.from(verts.flat()),
    indices: Uint32Array.from(faces.flat()),
    paint: new Int32Array(verts.length).fill(paint),
  };
}

function body(wasm: ManifoldToplevel): BuiltPart {
  const { Manifold, CrossSection } = wasm;
  type Solid = InstanceType<typeof Manifold>;
  const { outside, groove, wall, dish, edge } = PLASTIC;
  const half = RINGS_APART / 2;
  // Solids of manifold stand along z; turned here so that z is up (+y) and the second direction of a section points to the back.
  const upright = (m: Solid) => m.rotate([-90, 0, 0]);
  const slab = (section: InstanceType<typeof CrossSection>, from: number, to: number) => upright(Manifold.extrude(section, to - from)).translate([0, from, 0]);

  // The stadium, its sides leaning out towards the table and both edges rounded off.
  const sides: readonly (readonly [number, number])[] = [
    [BOTTOM, outside - 0.012], [BOTTOM + 0.035, outside + 0.022], [MID - 0.03, outside + 0.018], [TOP - 0.03, outside + 0.006], [TOP - 0.01, outside - 0.006], [TOP, outside - 0.022],
  ];
  const outline = sides.flatMap(([y, r]) => [-1, 1].flatMap((side) => Array.from({ length: 97 }, (_, i): [number, number, number] => {
    const a = -Math.PI / 2 + (Math.PI * i) / 96;
    return [side * (half + r * Math.cos(a)), y, r * Math.sin(a)];
  })));
  let solid: Solid = Manifold.hull(outline);

  // A groove is the same profile turned about the middle of its ring: rounded at the floor, bevelled at the top.
  const round = 0.035;
  const profile: [number, number][] = [
    [1 - groove - edge, TOP + 0.2], [1 - groove - edge, TOP], [1 - groove, TOP - edge], [1 - groove, FLOOR + round], [1 - groove + round, FLOOR],
    [1 + groove - round, FLOOR], [1 + groove, FLOOR + round], [1 + groove, TOP - edge], [1 + groove + edge, TOP], [1 + groove + edge, TOP + 0.2],
  ];
  for (const ring of ['L', 'R'] as const) {
    const turned = upright(Manifold.revolve(new CrossSection([profile]), 200));
    solid = solid.subtract(turned.translate([middleX(ring), 0, 0]));
  }

  // Inside each ring, a wall's width away from both grooves: the dish on the left, the hole on the right.
  const disc = (x: number, r: number) => CrossSection.circle(r, 200).translate([x, 0]);
  const inside = (x: number) => disc(x, 1 - groove - wall).subtract(disc(-x, 1 + groove + wall));
  const bowl = (x: number, from: number) => {
    const section = inside(x);
    const lip = section.offset(edge, 'Round', 2, 64);
    // Straight walls, then a small bevel in three steps up to the top.
    return slab(section, from, TOP - edge).add(slab(section.offset(edge / 3, 'Round', 2, 64), TOP - edge, TOP - (2 * edge) / 3)).add(slab(section.offset((2 * edge) / 3, 'Round', 2, 64), TOP - (2 * edge) / 3, TOP - edge / 3)).add(slab(lip, TOP - edge / 3, TOP + 0.2));
  };
  solid = solid.subtract(bowl(middleX('L'), TOP - dish)).subtract(bowl(middleX('R'), BOTTOM - 0.2));

  const mesh = solid.calculateNormals(0, 40).getMesh();
  const n = mesh.vertProperties.length / mesh.numProp;
  const [positions, normals] = [new Float32Array(3 * n), new Float32Array(3 * n)];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      positions[3 * i + j] = mesh.vertProperties[i * mesh.numProp + j];
      normals[3 * i + j] = mesh.vertProperties[i * mesh.numProp + 3 + j];
    }
  }
  // Below the bevel inside a groove the plastic is painted darker, which reads as the shadow it lies in.
  const paint = Int32Array.from({ length: n }, (_, i) => {
    const [x, y, z] = [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
    const down = y < TOP - edge - 0.004 && (['L', 'R'] as const).some((ring) => Math.abs(Math.hypot(x - middleX(ring), z) - 1) < groove + 0.002);
    return down ? SHADE : -1;
  });
  return { positions, normals, indices: Uint32Array.from(mesh.triVerts), paint };
}

/** The balls in the order of the parts, then the plastic. */
export const buildHungarian = (wasm: ManifoldToplevel): BuiltPart[] => [...BALLS.map((b) => ball(b.center, b.color)), body(wasm)];
