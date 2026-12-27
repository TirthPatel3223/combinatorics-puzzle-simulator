/** The eighths of the seven balls, and the two shells with their windows. */
import type { ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, normalize, scale } from '../../puzzle/vec';
import { BALL, BALLS, EIGHTHS, type Eighth, SKEW, azimuth, ballAt, colorOf, frameOf } from '../puzzles/ufo';
import { type BuiltPart, MeshBuilder, reach, softMax } from './mesh';

const GAP = 0.003;
/** The coloured ball lies a little under the ridges along its seams. */
const SKIN = BALL - 0.004;
const RIDGE = BALL + 0.006;
const RIDGE_WIDTH = 0.027;

function eighth({ ball, signs }: Eighth): BuiltPart {
  const out = new MeshBuilder();
  const axes = frameOf(ball).map((a, i) => scale(a, signs[i]));
  const at = ballAt(ball);
  // Built with all three directions positive; mirrored where an odd number is not.
  const flip = signs[0] * signs[1] * signs[2] < 0;
  const put = (v: Vec3): Vec3 => axes.reduce((s, a, i) => add(s, scale(a, Math.max(v[i], GAP))), at);
  const skin = (rings: readonly (readonly Vec3[])[], paint: number, open: boolean) => out.skin(rings.map((r) => r.map(put)), paint, { open, flip });

  // The ball itself, from one pole down to the seam across.
  const N = 14;
  skin(Array.from({ length: N + 1 }, (_, i): Vec3[] => {
    const t = (Math.PI / 2) * (1 - i / N);
    return Array.from({ length: N + 1 }, (_, j): Vec3 => {
      const f = (Math.PI / 2) * (j / N);
      return scale([Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)], SKIN);
    });
  }), -1, true);
  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const point = (off: number, r: number, f: number): Vec3 => {
      const v = [0, 0, 0];
      v[a] = off;
      v[b] = r * Math.cos(f);
      v[c] = r * Math.sin(f);
      return [v[0], v[1], v[2]];
    };
    const arc = (off: number, r: number): Vec3[] => Array.from({ length: N + 1 }, (_, i) => point(off, r, (Math.PI / 2) * (i / N)));
    // Where it meets its neighbour.
    skin([arc(GAP, RIDGE - 0.004).reverse(), [point(GAP, 0, 0)]], -1, true);
    // The ridge beside the seam.
    skin(([[GAP, RIDGE - 0.004], [GAP + 0.005, RIDGE], [RIDGE_WIDTH - 0.006, RIDGE], [RIDGE_WIDTH, RIDGE - 0.004], [RIDGE_WIDTH + 0.001, SKIN - 0.004]] as const).map(([off, r]) => arc(off, r)), -1, true);
    // The coloured part round this pole.
    const pole = normalize(point(1, 0.6, Math.PI / 4));
    const e1 = normalize(cross(point(0, 1, 0), pole));
    const e2 = cross(pole, e1);
    const M = 72;
    const way = (i: number): Vec3 => add(scale(e1, Math.cos((2 * Math.PI * i) / M)), scale(e2, Math.sin((2 * Math.PI * i) / M)));
    const on = (i: number, t: number): Vec3 => normalize(add(pole, scale(way(i), t)));
    const seam = (RIDGE_WIDTH + 0.009) / BALL;
    const inside = (q: Vec3) => softMax([seam - q[b], seam - q[c], 0.24 + (q[b] - q[a]) * 0.7, 0.24 + (q[c] - q[a]) * 0.7], 0.12);
    const rim = Array.from({ length: M }, (_, i) => reach((t) => inside(on(i, t)), 1.2));
    out.skin([...[1, 0.75, 0.5, 0.25].map((s) => rim.map((t, i) => put(scale(on(i, s * t), SKIN + 0.0015)))), [put(scale(pole, SKIN + 0.0015))]], colorOf(a, signs[a]), { flip });
  }
  return out.done();
}

/** Half the outline of the disc: distance from the axis and height, from the dome in the middle to the rim. Round the windows it is just high enough to cover the balls. */
const PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.355], [0.06, 0.352], [0.12, 0.343], [0.18, 0.327], [0.23, 0.305], [0.27, 0.28], [0.3, 0.254], [0.318, 0.232], [0.327, 0.218], [0.336, 0.214], [0.36, 0.215], [0.45, 0.215], [0.565, 0.209], [0.68, 0.195], [0.75, 0.179], [0.8, 0.162], [0.86, 0.135], [0.91, 0.105], [0.96, 0.066], [0.985, 0.042], [0.997, 0.024], [1, 0.008],
];
const heightAt = (r: number): number => {
  const i = PROFILE.findIndex(([x]) => x >= r);
  const [[a, h], [b, k]] = [PROFILE[i - 1], PROFILE[i]];
  return h + ((r - a) / (b - a)) * (k - h);
};
const DIMPLE = { ring: 0.81, r: 0.126, deep: 0.056 };
/** Every window stands in a level collar this high. */
const COLLAR = 0.215;

function shells(wasm: ManifoldToplevel): BuiltPart[] {
  const { Manifold, CrossSection } = wasm;
  // Turned solids and prisms come with their axis along z; their second direction points to the back.
  const upright = (m: InstanceType<typeof Manifold>) => m.rotate([-90, 0, 0]);
  const turned = () => upright(Manifold.revolve(new CrossSection([[[0, 0.003], ...[...PROFILE].reverse().map(([r, h]): [number, number] => [r, h])]]), 160));
  const window = CrossSection.union([CrossSection.circle(0.122, 64), ...[0, 90].map((a) => CrossSection.square([0.33, 0.066], true).rotate(a))]).offset(-0.012, 'Round', 2, 24).offset(0.012, 'Round', 2, 24);
  const prism = (section: typeof window, ball: number, high = 0.5) => upright(Manifold.extrude(section.rotate(azimuth(ball) + SKEW), high)).translate([...ballAt(ball)]);
  const balls = [...Array(BALLS).keys()];
  let shell = turned();
  shell = shell.add(Manifold.union(balls.map((k) => prism(window.offset(0.036, 'Round', 2, 24), k, COLLAR))).subtract(upright(Manifold.cube([4, 4, 0.006], true))));
  shell = shell.subtract(Manifold.union(balls.flatMap((k) => {
    const a = ((azimuth(k) - 180 / BALLS) * Math.PI) / 180;
    const [r, d] = [(DIMPLE.r ** 2 + DIMPLE.deep ** 2) / (2 * DIMPLE.deep), DIMPLE.deep];
    const slope = (heightAt(DIMPLE.ring + 0.02) - heightAt(DIMPLE.ring - 0.02)) / 0.04;
    const n = normalize([-slope, 1, 0]);
    const [out, up] = [DIMPLE.ring + n[0] * (r - d), heightAt(DIMPLE.ring) + n[1] * (r - d)];
    return [prism(window, k), Manifold.sphere(BALL + 0.0095, 96).translate([...ballAt(k)]), Manifold.sphere(r, 96).translate([Math.sin(a) * out, up, Math.cos(a) * out])];
  })));
  const mesh = shell.calculateNormals(0, 38).getMesh();
  const n = mesh.vertProperties.length / mesh.numProp;
  const half = (side: 1 | -1): BuiltPart => {
    const [positions, normals] = [new Float32Array(3 * n), new Float32Array(3 * n)];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) {
        const s = j === 1 ? side : 1;
        positions[3 * i + j] = s * mesh.vertProperties[i * mesh.numProp + j];
        normals[3 * i + j] = s * mesh.vertProperties[i * mesh.numProp + 3 + j];
      }
    }
    const indices = Uint32Array.from(mesh.triVerts);
    if (side < 0) for (let t = 0; t < indices.length; t += 3) [indices[t + 1], indices[t + 2]] = [indices[t + 2], indices[t + 1]];
    return { positions, normals, indices, paint: new Int32Array(n).fill(-1) };
  };
  return [half(1), half(-1)];
}

export const buildUfo = (wasm: ManifoldToplevel): BuiltPart[] => [...EIGHTHS.map(eighth), ...shells(wasm)];
