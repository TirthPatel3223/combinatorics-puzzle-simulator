/**
 * npx vite-node tools/dodeca/favicon.gen.ts <id,id,...>
 * Draws public/favicons/<id>.svg from the solved meshes of the app, for src/dodeca and src/bigminx, in the corner view.
 */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { BIGMINX_IDS, type BigminxId } from '../../src/bigminx/ids';
import { bigminxModel } from '../../src/bigminx/model';
import { BigminxVisuals } from '../../src/bigminx/render/meshes';
import { DODECA_FACES } from '../../src/dodeca/frames';
import { dodecaModel, zoneAt } from '../../src/dodeca/model';
import { knobOf, solidsOf } from '../../src/dodeca/render/meshes';
import { viewsOf } from '../../src/dodeca/views';
import { type Mat3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import type { ViewPreset } from '../../src/render/scene';
import { PUZZLE_TABS } from '../../src/ui/puzzleTabs';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

const wasm = await loadManifoldKernel();
const CORNER: ViewPreset = { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 36, elevation: 52.6 };

/**
 * Stickerless tiles meet in seams far thinner than a pixel of an icon, so there every coloured area is drawn a little
 * smaller, by the same width on all sides, with something dark behind it.
 */
const SEAM = 0.013;
/** Thinner on the minxes with many layers. */
const FINE = 0.008;
const DARK = 0x141416;
function drawnIn(p: readonly number[], seam = SEAM): number[] {
  const n = p.length / 3;
  const mid = [0, 1, 2].map((a) => p.reduce((s, x, i) => (i % 3 === a ? s + x / n : s), 0));
  const w = new THREE.Vector3(...mid).normalize();
  const u = new THREE.Vector3(Math.abs(w.y) < 0.9 ? 0 : 1, Math.abs(w.y) < 0.9 ? 1 : 0, 0).cross(w).normalize();
  const v = w.clone().cross(u);
  const flat: [number, number][] = Array.from({ length: n }, (_, i) => {
    const d = new THREE.Vector3(p[3 * i] - mid[0], p[3 * i + 1] - mid[1], p[3 * i + 2] - mid[2]);
    return [d.dot(u), d.dot(v)];
  });
  // Along the longest direction and across it.
  const [xx, xy, yy] = flat.reduce((s, [x, y]) => [s[0] + x * x, s[1] + x * y, s[2] + y * y], [0, 0, 0]);
  const a = 0.5 * Math.atan2(2 * xy, xx - yy);
  const dirs = [u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), v.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, -Math.sin(a))];
  const half = dirs.map((_, k) => Math.max(...flat.map(([x, y]) => Math.abs(k ? y * Math.cos(a) - x * Math.sin(a) : x * Math.cos(a) + y * Math.sin(a)))));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
    const d = q.clone().sub(new THREE.Vector3(...mid));
    dirs.forEach((dir, k) => q.addScaledVector(dir, -d.dot(dir) * Math.min(0.4, seam / half[k])));
    out.push(q.x, q.y, q.z);
  }
  return out;
}

/** One mesh per colour. */
function dodeca(id: string): { root: THREE.Group; view: ViewPreset } {
  const model = dodecaModel(id as never);
  const { spec } = model;
  const solids = solidsOf(wasm, model);
  const at = new Map<number, number[]>();
  const add = (p: ArrayLike<number>, home: Mat3, colour: (t: number, mid: [number, number, number]) => number) => {
    for (let t = 0; t < p.length / 9; t++) {
      const q = [0, 1, 2].map((j) => mat3Vec(home, [p[9 * t + 3 * j], p[9 * t + 3 * j + 1], p[9 * t + 3 * j + 2]]));
      const c = colour(t, [0, 1, 2].map((a) => (q[0][a] + q[1][a] + q[2][a]) / 3) as [number, number, number]);
      (at.get(c) ?? at.set(c, []).get(c)!).push(...q.flat());
    }
  };
  const plastic = spec.look.bare ? DARK : spec.look.body;
  for (const piece of model.pieces.slice(0, model.surface)) {
    const s = solids[piece.kind];
    if (spec.look.bare) {
      const areas = new Map<number, number[]>();
      for (let t = 0; t < s.positions.length / 9; t++) if (s.outside[t]) {
        const q = [0, 1, 2].map((j) => mat3Vec(piece.home, [s.positions[9 * t + 3 * j], s.positions[9 * t + 3 * j + 1], s.positions[9 * t + 3 * j + 2]]));
        const zone = zoneAt(spec, [0, 1, 2].map((a) => (q[0][a] + q[1][a] + q[2][a]) / 3) as [number, number, number]);
        (areas.get(zone) ?? areas.set(zone, []).get(zone)!).push(...q.flat());
      }
      for (const [zone, p] of areas) add(drawnIn(p), [1, 0, 0, 0, 1, 0, 0, 0, 1], () => spec.colours[zone]);
      add(Array.from(s.positions, (x) => x * 0.985), piece.home, () => DARK);
    } else add(s.positions, piece.home, () => plastic);
    const knob = knobOf(model, piece.kind);
    if (knob) add(Float32Array.from(new THREE.SphereGeometry(knob.r, 24, 16).toNonIndexed().getAttribute('position').array, (x, i) => x + knob.at[i % 3]), piece.home, () => plastic);
    for (const k of s.stickers) add(k.positions, piece.home, (_, mid) => spec.colours[zoneAt(spec, mid)]);
  }
  const root = new THREE.Group();
  for (const [colour, p] of at) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour })));
  }
  return { root, view: viewsOf(spec).corner };
}

/** Only the top of a tile, without its coloured sides. */
function topOf(g: THREE.BufferGeometry): number[] {
  const p = Array.from(g.getAttribute('position').array);
  const v = (i: number) => new THREE.Vector3(p[i], p[i + 1], p[i + 2]);
  const mid = [0, 1, 2].map((a) => (3 * p.reduce((s, x, i) => (i % 3 === a ? s + x : s), 0)) / p.length);
  const up = DODECA_FACES.map((f) => new THREE.Vector3(...f.n)).sort((a, b) => b.dot(new THREE.Vector3(...mid)) - a.dot(new THREE.Vector3(...mid)))[0];
  const out: number[] = [];
  for (let t = 0; t < p.length; t += 9) if (v(t + 3).sub(v(t)).cross(v(t + 6).sub(v(t))).normalize().dot(up) > 0.8) out.push(...p.slice(t, t + 9));
  return out;
}

/** Copies every instance out as a mesh of its own colour. */
function big(id: BigminxId): { root: THREE.Group; view: ViewPreset } {
  const model = bigminxModel(id);
  const root = new THREE.Group();
  const colour = new THREE.Color();
  const materials = new Map<number, THREE.Material>();
  const drawn = new Map<THREE.InstancedMesh, THREE.BufferGeometry>();
  const dark = new THREE.MeshStandardMaterial({ color: DARK });
  new BigminxVisuals(model).root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!(o instanceof THREE.InstancedMesh)) {
      root.add(new THREE.Mesh(o.geometry, o.material));
      return;
    }
    for (let i = 0; i < o.count; i++) {
      o.getColorAt(i, colour);
      const material = materials.get(colour.getHex()) ?? materials.set(colour.getHex(), new THREE.MeshStandardMaterial({ color: colour.clone() })).get(colour.getHex())!;
      const tile = o.name.startsWith('tile');
      if (tile && !drawn.has(o)) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(drawnIn(topOf(o.geometry), FINE), 3));
        drawn.set(o, g);
      }
      for (const [g, m, size] of tile ? ([[drawn.get(o)!, material, 1], [o.geometry, dark, 0.985]] as const) : ([[o.geometry, dark, 0.985]] as const)) {
        const copy = new THREE.Mesh(g, m);
        o.getMatrixAt(i, copy.matrix);
        copy.matrix.decompose(copy.position, copy.quaternion, copy.scale);
        copy.scale.multiplyScalar(size);
        root.add(copy);
      }
    }
  });
  return { root, view: CORNER };
}

for (const id of process.argv[2].split(',')) {
  const { root, view } = (BIGMINX_IDS as readonly string[]).includes(id) ? big(id as BigminxId) : dodeca(id);
  const svg = renderCornerFaviconSvg(root, PUZZLE_TABS.find((t) => t.id === id)!.label, view, `${id} solved corner`);
  writeFileSync(`public/favicons/${id}.svg`, svg, 'utf-8');
  console.log(id, svg.length);
}
