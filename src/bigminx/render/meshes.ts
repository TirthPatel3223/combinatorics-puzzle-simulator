import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { FACES, FACE_COUNT, GROUP } from '../../petaminx/geometry';
import { SOLID_HALFSPACES } from '../../petaminx/geometry';
import { polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { type P2, insetConvexBy, planeBasis, roundConvex, to2D, to3D } from '../../render/polygon2d';
import { type BigminxModel, type Ring, type Tile, R0, domed, fromEdge, onFace, outline, sideDirection } from '../model';
import { LOOK } from '../specs';
import { SPOT } from '../state';

const geometry = (position: number[], normal: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
};

/** The coloured part of a tile on U: a domed top, a rounding all round, and its sides down to the dark inside. */
export function tileGeometry(cuts: readonly number[], bulge: number, tile: Tile): THREE.BufferGeometry {
  const high = domed(bulge);
  const top: Ring = { inset: LOOK.gap + LOOK.bevel, rim: LOOK.rim, z: high };
  // The seams are rounded; along the puzzle's edges two tiles meet on the line between their faces.
  const low = (p: P2) => LOOK.edge + (LOOK.bevel - LOOK.edge) * Math.min(1, Math.max(0, fromEdge(p) - LOOK.edge * R0) / LOOK.rim);
  const edge: Ring = { inset: LOOK.gap, rim: LOOK.edge * R0, z: (p) => high(p) - low(p) };
  const foot: Ring = { inset: LOOK.gap, rim: (1 - LOOK.skirt) * R0, z: () => LOOK.skirt };
  const steps = tile.sides.map((_, j) => {
    const [p, q] = [tile.flat[j], tile.flat[(j + 1) % tile.flat.length]];
    return Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (bulge > 0.02 ? 0.05 : 0.2)));
  });
  const position: number[] = [];
  const normal: number[] = [];
  const put = (p: Vec3, n: Vec3) => {
    position.push(...p);
    normal.push(...n);
  };
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, na: Vec3, nb: Vec3, nc: Vec3, nd: Vec3) => {
    put(a, na); put(b, nb); put(c, nc);
    put(a, na); put(c, nc); put(d, nd);
  };
  const upAt = (p: P2): Vec3 => {
    const e = 1e-4;
    const [dx, dy] = [high([p[0] + e, p[1]]) - high([p[0] - e, p[1]]), high([p[0], p[1] + e]) - high([p[0], p[1] - e])];
    return normalize(sub(onFace([0, 0], 2 * e), onFace([dx, dy], 0)));
  };
  const at = (r: Ring) => (p: P2) => onFace(p, r.z(p));
  const [t, m, f] = [top, edge, foot].map((r) => outline(cuts, tile, r, steps));
  // The top: rings drawn together towards the middle, enough of them to follow the dome.
  const rim = t.flat();
  const mid: P2 = [0, 1].map((a) => rim.reduce((s, p) => s + p[a], 0) / rim.length) as unknown as P2;
  const far = Math.max(...rim.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
  const rings = bulge > 0.02 ? Math.max(1, Math.ceil(far / 0.06)) : 1;
  const shrunk = (p: P2, k: number): P2 => [mid[0] + ((p[0] - mid[0]) * (rings - k)) / rings, mid[1] + ((p[1] - mid[1]) * (rings - k)) / rings];
  rim.forEach((p, j) => {
    const q = rim[(j + 1) % rim.length];
    for (let k = 0; k < rings; k++) {
      const [a, b, c, d] = [shrunk(p, k), shrunk(q, k), shrunk(q, k + 1), shrunk(p, k + 1)];
      const s = at(top);
      if (k === rings - 1) {
        put(s(a), upAt(a)); put(s(b), upAt(b)); put(s(c), upAt(c));
      } else quad(s(a), s(b), s(c), s(d), upAt(a), upAt(b), upAt(c), upAt(d));
    }
  });
  tile.sides.forEach((s, j) => {
    const ring = (r: P2[][]) => [...r[j], r[(j + 1) % r.length][0]];
    const [a, b, c] = [ring(t), ring(m), ring(f)];
    const out = sideDirection(s);
    for (let k = 0; k + 1 < a.length; k++) {
      const [ua, ub] = [upAt(a[k]), upAt(a[k + 1])];
      const [sa, sb] = [normalize(add(ua, scale(out, 1.3))), normalize(add(ub, scale(out, 1.3)))];
      quad(at(edge)(b[k]), at(edge)(b[k + 1]), at(top)(a[k + 1]), at(top)(a[k]), sa, sb, ub, ua);
      // Along the puzzle's own edge the next tile begins.
      if (s.cut >= 0) quad(at(foot)(c[k]), at(foot)(c[k + 1]), at(edge)(b[k + 1]), at(edge)(b[k]), out, out, sb, sa);
    }
  });
  return geometry(position, normal);
}

function flatShaded(p: { vertices: readonly Vec3[]; faces: readonly { verts: readonly number[]; plane: { n: Vec3 } }[] }): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  for (const f of p.faces) for (let i = 1; i + 1 < f.verts.length; i++) {
    const tri = [f.verts[0], f.verts[i], f.verts[i + 1]].map((v) => p.vertices[v]);
    if (dot(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), f.plane.n) < 0) tri.reverse();
    for (const v of tri) {
      position.push(...v);
      normal.push(...f.plane.n);
    }
  }
  return geometry(position, normal);
}

const plastic = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0, specularIntensity: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.7 });
const M4 = new THREE.Matrix4();
/** The 60 rotations as quaternions. */
export const TURNS: readonly THREE.Quaternion[] = GROUP.map((m) => new THREE.Quaternion().setFromRotationMatrix(M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1)));

const MOVING_BODY = new THREE.Color('#2f66ad');
const MOVING_TINT = new THREE.Color('#60a5fa');

/** One mesh for the insides of a kind of piece and one per tile of it, each drawn once per piece. */
export class BigminxVisuals {
  readonly root = new THREE.Group();
  private readonly kinds: { readonly body: THREE.InstancedMesh; readonly tiles: readonly THREE.InstancedMesh[] }[] = [];
  private lit = new Set<number>();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly colours: readonly THREE.Color[];

  constructor(private readonly model: BigminxModel) {
    const { spec } = model;
    this.root.name = 'bigminx';
    this.colours = spec.colours.map((c) => new THREE.Color(c));
    if (!spec.cuts.length) {
      this.root.add(...single(this.colours));
      return;
    }
    const material = plastic();
    model.kinds.forEach((kind, k) => {
      const make = (g: THREE.BufferGeometry, name: string) => {
        const mesh = new THREE.InstancedMesh(g, material, kind.home.length);
        mesh.name = name;
        mesh.userData.unit = k;
        mesh.frustumCulled = false;
        this.root.add(mesh);
        return mesh;
      };
      this.kinds.push({
        body: make(flatShaded(kind.body), `body-${k}`),
        tiles: kind.stickers.map((s, i) => {
          const g = tileGeometry(spec.cuts, spec.bulge, s.tile);
          g.applyQuaternion(TURNS[s.turn]);
          return make(g, `tile-${k}-${i}`);
        }),
      });
    });
    model.pieces.forEach((_, i) => {
      this.paint(i, false);
      this.setPose(i, TURNS[0]);
    });
    // The inside: a ball that every layer turns round without touching it.
    const core = new THREE.Mesh(new THREE.SphereGeometry(spec.cuts[0] - 0.01, 64, 48), new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.8 }));
    core.name = 'core';
    core.userData.core = true;
    this.root.add(core);
  }

  setPose(piece: number, pose: THREE.Quaternion): void {
    const p = this.model.pieces[piece];
    const k = this.kinds[p.kind];
    const i = piece - this.model.kinds[p.kind].first;
    this.m.makeRotationFromQuaternion(this.q.multiplyQuaternions(pose, TURNS[p.home]));
    for (const mesh of [k.body, ...k.tiles]) {
      mesh.setMatrixAt(i, this.m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private paint(piece: number, moving: boolean): void {
    const p = this.model.pieces[piece];
    const kind = this.model.kinds[p.kind];
    const k = this.kinds[p.kind];
    const i = piece - kind.first;
    const c = new THREE.Color();
    k.body.setColorAt(i, moving ? MOVING_BODY : c.set(LOOK.body));
    k.body.instanceColor!.needsUpdate = true;
    k.tiles.forEach((mesh, s) => {
      c.copy(this.colours[SPOT[p.home * FACE_COUNT + SPOT[kind.stickers[s].turn * FACE_COUNT]]]);
      if (moving) c.lerp(MOVING_TINT, 0.3);
      mesh.setColorAt(i, c);
      mesh.instanceColor!.needsUpdate = true;
    });
  }

  highlight(pieces: readonly number[]): void {
    const next = new Set(pieces);
    for (const p of this.lit) if (!next.has(p)) this.paint(p, false);
    for (const p of next) if (!this.lit.has(p)) this.paint(p, true);
    this.lit = next;
  }
}

/** The 1x1: a dodecahedron with well-rounded edges, and twelve stickers. */
function single(colours: readonly THREE.Color[]): THREE.Mesh[] {
  const { round, border, corner, lift } = LOOK.one;
  const small = polyhedronFromPlanes(SOLID_HALFSPACES.map((p) => ({ n: p.n, d: 1 - round })))!;
  const ball: Vec3[] = [];
  for (let i = 0; i < 420; i++) {
    const y = 1 - (2 * (i + 0.5)) / 420;
    const r = Math.sqrt(1 - y * y);
    ball.push([r * Math.cos(i * 2.399963) * round, y * round, r * Math.sin(i * 2.399963) * round]);
  }
  ball.push(...FACES.map((f) => scale(f.n, round)));
  const points = small.vertices.flatMap((v) => ball.filter((b) => dot(b, v) > 0).map((b) => new THREE.Vector3(...add(v, b))));
  const hull = new ConvexGeometry(points);
  // Smooth over the rounding, flat on the faces: the normal at a point leads away from the small dodecahedron inside.
  const at = hull.getAttribute('position');
  const ns = hull.getAttribute('normal');
  for (let i = 0; i < at.count; i++) {
    const p: Vec3 = [at.getX(i), at.getY(i), at.getZ(i)];
    const v = small.vertices.reduce((a, b) => (dot(b, p) > dot(a, p) ? b : a));
    const n = normalize(sub(p, v));
    ns.setXYZ(i, ...n);
  }
  const body = new THREE.Mesh(hull, new THREE.MeshPhysicalMaterial({ color: LOOK.body, roughness: 0.38, specularIntensity: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 0.8 }));
  body.name = 'body';
  const full = polyhedronFromPlanes(SOLID_HALFSPACES)!;
  return [body, ...FACES.map((f, i) => {
    const poly = full.faces.find((g) => dot(g.plane.n, f.n) > 0.999)!.verts.map((v) => full.vertices[v]);
    const basis = planeBasis(poly[0], f.n);
    const ring = roundConvex(insetConvexBy(poly.map((p) => to2D(basis, p)), () => border + corner)!, corner, 10).map((p) => to3D(basis, p, lift));
    const position = ring.flatMap((p, j) => [...scale(f.n, 1 + lift), ...p, ...ring[(j + 1) % ring.length]]);
    const mesh = new THREE.Mesh(geometry(position, Array.from({ length: position.length / 3 }, () => f.n).flat()), new THREE.MeshPhysicalMaterial({ color: colours[i], roughness: 0.45, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }));
    mesh.name = `sticker-${f.name}`;
    return mesh;
  })];
}
