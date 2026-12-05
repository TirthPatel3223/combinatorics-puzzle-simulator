/**
 * Favicon renderer, step 1 of 2: draws one face of every puzzle, scrambled, from its real 3D meshes.
 *
 * Each puzzle's pieces are built exactly as the app builds them (bodies, stickers, rounded edges),
 * put into a seeded scrambled state, and rasterised straight on (orthographic, z-buffered) in the
 * app's own "face" view. The result is a colour-index image per puzzle, which
 * `vectorize.py` traces into the SVG favicons in `public/favicons/`.
 *
 * Run: npx vitest run --config tools/favicons/vitest.config.ts   (writes to tools/favicons/out/)
 * Then: python -I tools/favicons/vectorize.py tools/favicons/out public/favicons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { it } from 'vitest';
import { CUT_S } from '../../src/config';
import { type PuzzleModel, createModel } from '../../src/puzzle/model';
import { type Axis, type Move, inRegion, mulberry32 } from '../../src/puzzle/moves';
import { type FaceId } from '../../src/puzzle/pieces';
import { PuzzleState } from '../../src/puzzle/state';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { buildPieceVisuals } from '../../src/render/meshes';
import { buildModel } from '../../src/curvy/pieces';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/curvy/render/csg';
import { buildCore, buildCurvyVisuals, setPieceTransform as setCurvyTransform } from '../../src/curvy/render/meshes';
import { type ScrambleOptions, generateCurvyScramble } from '../../src/curvy/scramble';
import { buildCoreMesh, buildMalteseVisuals, setPieceTransform as setMalteseTransform } from '../../src/maltese/render/meshes';
import { buildMalteseGeometry, defaultFillet } from '../../src/maltese/render/pieces';
import { CENTRE_SLOT_COUNT, RADIAL_SLOTS } from '../../src/maltese/geometry';
import { PIECES as MALTESE_PIECES } from '../../src/maltese/model';
import { generateScramble as generateMalteseScramble } from '../../src/maltese/scramble';
import { MalteseState } from '../../src/maltese/state';
import { buildCoreMesh as buildDavidCoreMesh, buildDavidVisuals, setPieceTransform as setDavidTransform } from '../../src/david/render/meshes';
import { buildDavidGeometry, defaultFillet as defaultDavidFillet } from '../../src/david/render/pieces';
import { generateScramble as generateDavidScramble } from '../../src/david/scramble';
import { DavidState } from '../../src/david/state';
import { CENTRE_SLOT_COUNT as MIXUP_CENTRE_SLOT_COUNT, RADIAL_SLOTS as MIXUP_RADIAL_SLOTS } from '../../src/geared-mixup/geometry';
import { PIECES as MIXUP_PIECES } from '../../src/geared-mixup/model';
import { buildCoreMesh as buildMixupCoreMesh, buildMixupVisuals, setPieceTransform as setMixupTransform } from '../../src/geared-mixup/render/meshes';
import { buildGearedMixupGeometry, defaultFillet as defaultMixupFillet } from '../../src/geared-mixup/render/pieces';
import { generateScramble as generateMixupScramble } from '../../src/geared-mixup/scramble';
import { GearedMixupState } from '../../src/geared-mixup/state';
import { buildCoreMesh as buildCrazyBadCoreMesh, buildCrazyBadVisuals, setPieceTransform as setCrazyBadTransform } from '../../src/crazybad/render/meshes';
import { buildCrazyBadGeometry } from '../../src/crazybad/render/pieces';
import { generateScramble as generateCrazyBadScramble } from '../../src/crazybad/scramble';
import { CrazyBadState } from '../../src/crazybad/state';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { buildCuboidModel } from '../../src/cuboids/model';
import { buildCuboidSceneAssets, setPieceTransform as setCuboidTransform } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { generateScramble as generateCuboidScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { GearShiftAnimator } from '../../src/gear-shift/render/animator';
import { buildCoreGroup as buildGearShiftCoreGroup, buildCornerVisuals as buildGearShiftVisuals } from '../../src/gear-shift/render/meshes';
import { buildGearShiftGeometry, defaultFillet as defaultGearShiftFillet } from '../../src/gear-shift/render/pieces';
import { generateScramble as generateGearShiftScramble } from '../../src/gear-shift/scramble';
import { GearShiftState } from '../../src/gear-shift/state';
import { BramGear2Animator } from '../../src/bram-gear2/render/animator';
import { buildBramGear2Visuals } from '../../src/bram-gear2/render/meshes';
import { buildBramGear2Geometry } from '../../src/bram-gear2/render/pieces';
import { generateScramble as generateBramScramble } from '../../src/bram-gear2/scramble';
import { BramGear2State } from '../../src/bram-gear2/state';
import { Gear5Animator } from '../../src/gear5/render/animator';
import { buildGear5Visuals } from '../../src/gear5/render/meshes';
import { buildGear5Geometry } from '../../src/gear5/render/pieces';
import { generateScramble as generateGear5Scramble } from '../../src/gear5/scramble';
import { Gear5State } from '../../src/gear5/state';

const OUT = join(__dirname, 'out');
/** Half-width of the rendered square, in model units (the cube face is [-1, 1]). */
const EXTENT = 1.03;
const SIZE = 1024;
const PREVIEW = 160;

type Rows = [number[], number[], number[]];
/** The apps' face views: Tangram shows orange (+x) with green on top, the others green (+z) with white on top. */
const TANGRAM_FACE: Rows = [
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 0],
];
const IDENTITY: Rows = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

interface Raster {
  readonly size: number;
  readonly index: Uint8Array;
  readonly palette: string[];
  /** Height of the visible surface above the face plane (model units), per pixel. */
  readonly depth: Float64Array;
  /** Which mesh is visible, per pixel (0 = none), to tell neighbouring stickers apart. */
  readonly mesh: Uint16Array;
}

const BODY = '#141416';
const CORE = '#0b0b0d';
const BODY_COLORS = new Set([BODY, '#15161a', '#1a1c22']);
const CORE_COLORS = new Set([CORE, '#0b0c0f', '#0e0f12', '#17191f']);
/**
 * Every cube edge is bare plastic (bevel, sticker margin), so nothing coloured shows this close to
 * the face's edge; what the render finds there is a neighbouring face's sticker seen edge-on.
 */
const STICKER_LIMIT = 0.985;

/** Orthographic z-buffer render of every visible (layer 0) mesh under `root`, one colour per material. */
function rasterise(root: THREE.Object3D, rows: Rows, size: number, stickerLimit = STICKER_LIMIT): Raster {
  root.updateMatrixWorld(true);
  const depth = new Float64Array(size * size).fill(-Infinity);
  const index = new Uint8Array(size * size); // 0 = background
  const meshId = new Uint16Array(size * size);
  const palette: string[] = ['none', BODY];
  let meshCount = 0;
  const camLayers = new THREE.Layers();
  const v = new THREE.Vector3();
  const px = (p: THREE.Vector3): [number, number, number] => {
    const x = rows[0][0] * p.x + rows[0][1] * p.y + rows[0][2] * p.z;
    const y = rows[1][0] * p.x + rows[1][1] * p.y + rows[1][2] * p.z;
    const z = rows[2][0] * p.x + rows[2][1] * p.y + rows[2][2] * p.z;
    return [((x + EXTENT) / (2 * EXTENT)) * size, ((EXTENT - y) / (2 * EXTENT)) * size, z];
  };
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.layers.test(camLayers) || !mesh.visible) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    let hex = '#' + mat.color.getHexString();
    if (BODY_COLORS.has(hex)) hex = BODY;
    else if (CORE_COLORS.has(hex)) hex = CORE;
    const mi = ++meshCount;
    let ci = palette.indexOf(hex);
    if (ci < 0) ci = palette.push(hex) - 1;
    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex();
    const nTri = (idx ? idx.count : pos.count) / 3;
    const pts: [number, number, number][] = [];
    for (let i = 0; i < pos.count; i++) pts.push(px(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)));
    for (let t = 0; t < nTri; t++) {
      const a = pts[idx ? idx.getX(3 * t) : 3 * t];
      const b = pts[idx ? idx.getX(3 * t + 1) : 3 * t + 1];
      const c = pts[idx ? idx.getX(3 * t + 2) : 3 * t + 2];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-12) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y++) {
        const sy = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const sx = x + 0.5;
          const w0 = ((b[0] - sx) * (c[1] - sy) - (b[1] - sy) * (c[0] - sx)) / area;
          const w1 = ((c[0] - sx) * (a[1] - sy) - (c[1] - sy) * (a[0] - sx)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
          const k = y * size + x;
          if (z > depth[k]) {
            depth[k] = z;
            index[k] = ci;
            meshId[k] = mi;
          }
        }
      }
    }
  });
  // Only the face itself: anything poking out sideways from the neighbouring faces is cut off.
  // Inside it, gaps you can see straight through (cuts along the line of sight) and the core read as
  // black plastic, as they do on the real puzzle.
  const body = palette.indexOf(BODY);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const u = Math.abs(((x + 0.5) / size) * 2 * EXTENT - EXTENT);
      const w = Math.abs(EXTENT - ((y + 0.5) / size) * 2 * EXTENT);
      if (u > 1 || w > 1) {
        index[k] = 0;
        meshId[k] = 0;
      } else if (index[k] === 0 || palette[index[k]] === CORE || u > stickerLimit || w > stickerLimit) {
        index[k] = body;
        meshId[k] = 0;
      }
    }
  }
  for (let k = 0; k < depth.length; k++) depth[k] -= 1;
  return { size, index, palette, depth, mesh: meshId };
}

const BLACKS = new Set([BODY, CORE]);

/**
 * How good a scrambled face looks: sticker colours spread evenly (no colour hogging the face),
 * neighbouring stickers mostly in different colours (same-coloured neighbours merge into blocks that
 * look half solved), and, when `flatWeight` is set, stickers flush with the face (proud or sunk
 * pieces read badly at 16 px). Higher is better.
 */
function scrambleScore(r: Raster, flatWeight: number): number {
  const area = new Map<number, number>();
  let total = 0;
  let offPlane = 0;
  r.index.forEach((c, k) => {
    if (c === 0 || BLACKS.has(r.palette[c])) return;
    area.set(c, (area.get(c) ?? 0) + 1);
    total++;
    if (Math.abs(r.depth[k]) > 0.02) offPlane++;
  });
  if (!total) return -Infinity;
  let entropy = 0;
  let maxShare = 0;
  for (const a of area.values()) {
    const p = a / total;
    entropy -= p * Math.log(p);
    maxShare = Math.max(maxShare, p);
  }
  // Neighbouring stickers: pixel pairs a bit more than the widest sticker gap apart, on different stickers.
  const step = Math.max(2, Math.round(r.size * 0.09));
  let pairs = 0;
  let same = 0;
  const isSticker = (k: number) => r.index[k] !== 0 && !BLACKS.has(r.palette[r.index[k]]);
  for (let y = 0; y + step < r.size; y++) {
    for (let x = 0; x + step < r.size; x++) {
      const k = y * r.size + x;
      if (!isSticker(k)) continue;
      for (const n of [k + step, k + step * r.size]) {
        if (!isSticker(n) || r.mesh[n] === r.mesh[k]) continue;
        pairs++;
        if (r.index[n] === r.index[k]) same++;
      }
    }
  }
  const sameShare = pairs ? same / pairs : 0;
  return entropy - 3 * Math.max(0, maxShare - 0.25) - 1.5 * sameShare - flatWeight * (offPlane / total);
}

function save(name: string, r: Raster, note: string): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${name}.idx`), r.index);
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify({ size: r.size, extent: EXTENT, palette: r.palette, note }, null, 2));
}

/**
 * Try `seeds` scrambles, keep the best looking one that passes `ok`, and render it at full size.
 * `render(seed, size)` returns null when the seed is rejected.
 */
function best(
  name: string,
  seeds: number,
  render: (seed: number, size: number) => Raster | null,
  flatWeight = 0,
): void {
  let pick = -1;
  let score = -Infinity;
  for (let seed = 1; seed <= seeds; seed++) {
    const r = render(seed, PREVIEW);
    if (!r) continue;
    const s = scrambleScore(r, flatWeight);
    if (s > score) {
      score = s;
      pick = seed;
    }
  }
  if (pick < 0) throw new Error(`${name}: no acceptable scramble`);
  save(name, render(pick, SIZE)!, `seed ${pick}, score ${score.toFixed(3)}`);
  console.log(`${name}: seed ${pick} (score ${score.toFixed(3)})`);
}

/**
 * A scrambled Tangram Cube that is a cube again, for a square face.
 *
 * A random walk of 60° turns practically never comes back to the cube shape, and 120° turns alone
 * never use the Extreme's extra cuts (pieces split by them would always move together and show as
 * one-coloured blocks). So the scramble is made of blocks, each one a random corner turn (any
 * multiple of 60°) and a flip, closed by whichever U^a D^b brings the cube shape back, which works for
 * about half of all blocks (e.g. U' D' F U D). Blocks that can't be closed are dropped.
 * Lookup tables (piece x orientation) keep the search fast; the result is replayed on a real
 * PuzzleState, which checks every move.
 */
function cubeScramble(model: PuzzleModel, rng: () => number, blocks: number): { state: PuzzleState; moves: Move[] } {
  const G = model.group;
  const n = model.pieces.length;
  const order = model.variant.cornerOrder;
  const axes: Axis[] = ['U', 'D', 'F', 'R', 'L'];
  const protrudes = model.pieces.map((p) =>
    G.elements.map((m) => p.poly.vertices.some((v) => mat3Vec(m, v).some((c) => Math.abs(c) > 1 + 1e-6))),
  );
  const inside = Object.fromEntries(
    axes.map((a) => [a, model.pieces.map((p) => G.elements.map((m) => inRegion(model.axes[a].region, mat3Vec(m, p.poly.centroid))))]),
  ) as Record<Axis, boolean[][]>;
  const turn = (o: Int32Array, m: Move) => {
    const g = model.moveElement(m);
    for (let i = 0; i < n; i++) if (inside[m.axis][i][o[i]]) o[i] = G.mul(g, o[i]);
  };
  const isCube = (o: Int32Array) => o.every((g, i) => !protrudes[i][g]);
  // Turn amounts normalised to (-order/2, order/2], as the app writes them.
  const norm = (a: number) => (((a % order) + order + Math.floor((order - 1) / 2)) % order) - Math.floor((order - 1) / 2);
  const corner = (a: number, b: number): Move[] => [
    ...(norm(a) ? [{ axis: 'U' as Axis, amount: norm(a) }] : []),
    ...(norm(b) ? [{ axis: 'D' as Axis, amount: norm(b) }] : []),
  ];

  const o = new Int32Array(n).fill(G.identity);
  const moves: Move[] = [];
  let prevFlip: Axis | null = null;
  for (let done = 0, tries = 0; done < blocks && tries < blocks * 20; tries++) {
    const flips = (['F', 'R', 'L'] as Axis[]).filter((f) => f !== prevFlip);
    const flip = flips[Math.floor(rng() * flips.length)];
    const block = [...corner(Math.floor(rng() * order), Math.floor(rng() * order)), { axis: flip, amount: 1 }];
    const t = o.slice();
    for (const m of block) turn(t, m);
    const closers: Move[][] = [];
    for (let a = 0; a < order; a++) {
      for (let b = 0; b < order; b++) {
        const c = corner(a, b);
        const q = t.slice();
        for (const m of c) turn(q, m);
        if (isCube(q)) closers.push(c);
      }
    }
    if (!closers.length) continue;
    const close = closers[Math.floor(rng() * closers.length)];
    for (const m of close) turn(t, m);
    o.set(t);
    moves.push(...block, ...close);
    prevFlip = flip;
    done++;
  }
  const state = PuzzleState.solved(model);
  state.applyAll(moves);
  if (state.protrudingPieces().length || !state.orient.every((g, i) => g === o[i])) throw new Error('cubeScramble out of step');
  return { state, moves };
}

function stickerAreaYZ(pts: readonly Vec3[]): number {
  let area = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const ux = pts[i][1] - pts[0][1];
    const uy = pts[i][2] - pts[0][2];
    const vx = pts[i + 1][1] - pts[0][1];
    const vy = pts[i + 1][2] - pts[0][2];
    area += ux * vy - uy * vx;
  }
  return Math.abs(area) / 2;
}

function pointSegDist2D(p: readonly [number, number], u: readonly [number, number], v: readonly [number, number]): number {
  const dx = v[0] - u[0];
  const dy = v[1] - u[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (u[0] + t * dx), p[1] - (u[1] + t * dy));
}

function minPolygonDist2D(a: readonly [number, number][], b: readonly [number, number][]): number {
  let d = Infinity;
  for (const p of a) for (let i = 0; i < b.length; i++) d = Math.min(d, pointSegDist2D(p, b[i], b[(i + 1) % b.length]));
  for (const p of b) for (let i = 0; i < a.length; i++) d = Math.min(d, pointSegDist2D(p, a[i], a[(i + 1) % a.length]));
  return d;
}

/**
 * Whether a cube-shaped Tangram +x face has balanced, high-contrast colours: all 6 colours
 * present, at most 2 stickers of any colour, no two same-colour stickers touching (even at a
 * corner), and on the original variant a non-white, unique colour on the large pentagon.
 */
function cleanTangramFace(model: PuzzleModel, st: PuzzleState, isOriginal: boolean): boolean {
  const stickers: { color: FaceId; area: number; pts: [number, number][] }[] = [];
  const counts = new Map<FaceId, number>();
  let totalArea = 0;
  for (const p of model.pieces) {
    const m = model.group.elements[st.orient[p.id]];
    for (const s of p.stickers) {
      const worldPts = s.polygon.map((v) => mat3Vec(m, v));
      if (!worldPts.every((v) => Math.abs(v[0] - 1) < 1e-4)) continue;
      const area = stickerAreaYZ(worldPts);
      totalArea += area;
      counts.set(s.face, (counts.get(s.face) ?? 0) + 1);
      stickers.push({ color: s.face, area, pts: worldPts.map((v) => [v[1], v[2]]) });
    }
  }
  if (counts.size !== 6) return false;
  for (const c of counts.values()) if (c > 2) return false;

  const largest = stickers.reduce((a, b) => (b.area > a.area ? b : a));
  if (isOriginal && (largest.color === '-y' || (counts.get(largest.color) ?? 0) > 1)) return false;

  const areaByColor = new Map<FaceId, number>();
  for (const s of stickers) areaByColor.set(s.color, (areaByColor.get(s.color) ?? 0) + s.area);
  if (!isOriginal) {
    for (const a of areaByColor.values()) if (a / totalArea > 0.255) return false;
  }

  for (let i = 0; i < stickers.length; i++) {
    for (let j = i + 1; j < stickers.length; j++) {
      if (stickers[i].color === stickers[j].color && minPolygonDist2D(stickers[i].pts, stickers[j].pts) < 0.05) {
        return false;
      }
    }
  }
  return true;
}

it('tangram faces', () => {
  for (const [name, variant, seeds] of [
    ['tangram-cube-extreme', 'extreme', 20000],
    ['tangram-cube', 'original', 2000],
  ] as const) {
    const model = createModel(variant, CUT_S);
    const visuals = buildPieceVisuals(model);
    const root = new THREE.Group();
    for (const vis of visuals) root.add(vis.group);
    best(name, seeds, (seed, size) => {
      const st = cubeScramble(model, mulberry32(seed), 14).state;
      if (!cleanTangramFace(model, st, variant === 'original')) return null;
      for (const vis of visuals) {
        const [x, y, z, w] = model.group.quats[st.orient[vis.pieceId]];
        vis.group.quaternion.set(x, y, z, w);
      }
      return rasterise(root, TANGRAM_FACE, size);
    });
  }
});

it('curvy copter faces', async () => {
  const wasm = await loadManifold();
  for (const [name, variant] of [
    ['curvy-copter', 'cc'],
    ['curvy-copter-plus', 'plus'],
  ] as const) {
    const model = buildModel(variant);
    const geos = model.shapes.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
    const visuals = buildCurvyVisuals(model, geos);
    const root = new THREE.Group();
    for (const vis of visuals) root.add(vis.group);
    root.add(buildCore());
    // The app's scramble without its final jumbling phase: pieces still swap between orbits (the
    // corner-swapping combo and, on the Plus, the triangle split), but the cube stays flush.
    const opts: ScrambleOptions =
      variant === 'plus'
        ? { halfTurns: 20, comboRounds: 6, splitRounds: 6, jumbles: 0, shapeShifts: 0 }
        : { halfTurns: 20, comboRounds: 6, splitRounds: 0, jumbles: 0, shapeShifts: 0 };
    const states = new Map<number, ReturnType<typeof generateCurvyScramble>['state']>();
    best(name, 40, (seed, size) => {
      let st = states.get(seed);
      if (!st) {
        st = generateCurvyScramble(model, mulberry32(seed), opts).state;
        states.set(seed, st);
      }
      if (!st.isCubeShape()) return null;
      for (const vis of visuals) setCurvyTransform(vis, st.matrix(vis.pieceId));
      return rasterise(root, IDENTITY, size);
    });
  }
}, 600_000);

/**
 * Whether a scrambled Maltese front face (F) reads cleanly at favicon size. A real scramble
 * shape-shifts, and has to: a flush Maltese can only have its corners in whole-cube-rotation
 * positions (all four stars one colour). Tilted gears read fine, but an edge piece standing in the
 * centre slot, a centre sunk into an edge slot, or an edge turned across the face's border, shows up
 * as stray slivers. So the F face's centre slot must hold a centre, and its four edge slots edges
 * lying along their ridge.
 */
function cleanMalteseFace(st: MalteseState): boolean {
  for (const p of MALTESE_PIECES) {
    if (p.kind !== 'centre' && p.kind !== 'edge') continue;
    const slot = st.slot[p.id];
    if (RADIAL_SLOTS[slot].dir[2] < 0.2) continue; // not on the F face
    if (slot < CENTRE_SLOT_COUNT ? p.kind !== 'centre' : p.kind !== 'edge' || st.ori[p.id] % 2 !== 0) return false;
  }
  return true;
}

it('maltese gear cube face', async () => {
  const wasm = await loadManifold();
  const geo = buildMalteseGeometry(wasm, defaultFillet());
  const visuals = buildMalteseVisuals(geo);
  const root = new THREE.Group();
  for (const vis of visuals) root.add(vis.group);
  root.add(buildCoreMesh(geo));
  // The app's own scramble (25 random face turns).
  best('maltese-gear-cube', 2000, (seed, size) => {
    const st = MalteseState.solved();
    st.applyAll(generateMalteseScramble(mulberry32(seed)));
    if (!cleanMalteseFace(st)) return null;
    for (const vis of visuals) setMalteseTransform(vis, st.matrix(vis.pieceId));
    return rasterise(root, IDENTITY, size);
  }, 1);
}, 900_000);

it("david's gear cube face", async () => {
  const wasm = await loadManifold();
  const geo = buildDavidGeometry(wasm, defaultDavidFillet());
  const visuals = buildDavidVisuals(geo);
  const root = new THREE.Group();
  for (const vis of visuals) root.add(vis.group);
  root.add(buildDavidCoreMesh(geo));
  best('davids-gear-cube', 500, (seed, size) => {
    const st = DavidState.solved();
    st.applyAll(generateDavidScramble(mulberry32(seed)));
    for (const vis of visuals) setDavidTransform(vis, st.matrix(vis.pieceId));
    return rasterise(root, IDENTITY, size);
  });
}, 900_000);

/**
 * Whether a scrambled Geared Mixup front face (F) reads cleanly at favicon size: the F centre
 * slot holds a '+' centre and the four F edge slots hold 'T' edges lying flat along their ridge.
 */
function cleanMixupFace(st: GearedMixupState): boolean {
  for (const p of MIXUP_PIECES) {
    if (p.kind !== 'centre' && p.kind !== 'edge') continue;
    const slot = st.slot[p.id];
    if (MIXUP_RADIAL_SLOTS[slot].dir[2] < 0.2) continue; // not on the F face
    if (slot < MIXUP_CENTRE_SLOT_COUNT ? p.kind !== 'centre' : p.kind !== 'edge' || st.ori[p.id] % 2 !== 0) return false;
  }
  return true;
}

it('geared mixup face', async () => {
  const wasm = await loadManifold();
  const geo = buildGearedMixupGeometry(wasm, defaultMixupFillet());
  const visuals = buildMixupVisuals(geo);
  const root = new THREE.Group();
  for (const vis of visuals) root.add(vis.group);
  root.add(buildMixupCoreMesh(geo));
  best('geared-mixup', 2000, (seed, size) => {
    const st = GearedMixupState.solved();
    st.applyAll(generateMixupScramble(mulberry32(seed)));
    if (!cleanMixupFace(st)) return null;
    for (const vis of visuals) setMixupTransform(vis, st.matrix(vis.pieceId));
    return rasterise(root, IDENTITY, size);
  }, 1);
}, 900_000);

it('crazybad 4x4x5 face', () => {
  const geo = buildCrazyBadGeometry(true);
  const visuals = buildCrazyBadVisuals(geo);
  const root = new THREE.Group();
  for (const vis of visuals) root.add(vis.group);
  root.add(buildCrazyBadCoreMesh(geo));
  best('crazybad-4x4x5', 200, (seed, size) => {
    const st = CrazyBadState.solved();
    st.applyAll(generateCrazyBadScramble(mulberry32(seed), { capMixRounds: 2, shapeShiftTurns: 0 }));
    st.apply({ token: 'R', amount: 2 });
    for (const vis of visuals) setCrazyBadTransform(vis, st.pos[vis.pieceId], st.ori[vis.pieceId]);
    return rasterise(root, IDENTITY, size);
  });
});

it('cuboids (extended 3x5x7) face', () => {
  const model = buildCuboidModel(getCuboidSpec('3x5x7-extended'));
  const geo = buildCuboidGeometry(model, true);
  const assets = buildCuboidSceneAssets(model, geo);
  const root = new THREE.Group();
  for (const vis of assets.visuals) root.add(vis.group);
  if (assets.coreMesh) root.add(assets.coreMesh);
  best('cuboids', 120, (seed, size) => {
    const st = CuboidState.solved(model);
    st.applyAll(generateCuboidScramble(model, mulberry32(seed)));
    for (const vis of assets.visuals) setCuboidTransform(vis, model, st.boxes[vis.pieceId], st.ori[vis.pieceId]);
    return rasterise(root, IDENTITY, size);
  });
  assets.dispose();
});

const U_FACE: Rows = [
  [1, 0, 0],
  [0, 0, -1],
  [0, 1, 0],
];

it('gear shift face', async () => {
  const wasm = await loadManifold();
  const geo = buildGearShiftGeometry(wasm, defaultGearShiftFillet());
  const visuals = buildGearShiftVisuals(geo);
  const root = new THREE.Group();
  for (const vis of visuals) root.add(vis.group);
  root.add(buildGearShiftCoreGroup(geo));
  const anim = new GearShiftAnimator(visuals, GearShiftState.solved());
  // Render the iconic 3-tooth-large / 2-tooth-small U face straight-on in a vibrant scrambled state.
  // Prefer states where every corner is turned away from solved so 4+ distinct fluorescent colours
  // read crisply while still keeping teeth prominent inside the square face.
  best('gear-shift', 600, (seed, size) => {
    const st = GearShiftState.solved().applySequence(generateGearShiftScramble(10, mulberry32(seed)));
    // Require all 4 U-face corners (0, 1, 4, 5) to be twisted away from solved (0) so it looks unmistakably scrambled
    if (st.ori[0] === 0 || st.ori[1] === 0 || st.ori[4] === 0 || st.ori[5] === 0) return null;
    anim.jumpTo(st, null);
    return rasterise(root, U_FACE, size);
  }, 0.25);
}, 300_000);

it('bram & oskar gear 2x2 faces', async () => {
  const wasm = await loadManifold();
  for (const [name, variant] of [
    ['brams-gear-2x2', 'original'],
    ['brams-gear-2x2-plus', 'plus'],
  ] as const) {
    const geo = buildBramGear2Geometry(wasm, variant);
    const visuals = buildBramGear2Visuals(geo);
    const root = new THREE.Group();
    for (const c of visuals.corners) root.add(c.group);
    for (const g of visuals.gears) root.add(g.carrierGroup);
    root.add(visuals.core);
    const anim = new BramGear2Animator(visuals, BramGear2State.solved(variant));
    // Render the geared front face (F) straight-on in a vibrant scrambled state with beltPhase === 0
    // so both front 7-tooth/6-tooth gears (+ both curved sliders on Plus) read crisply at favicon size.
    best(name, 2000, (seed, size) => {
      const st = BramGear2State.solved(variant).applySequence(generateBramScramble(18, mulberry32(seed)));
      if (st.beltPhase !== 0) return null;
      // Require the front gears (FL, FR) and adjacent front-side gears (RF, LF) to sit flush so the
      // face-on favicon shows crisp full 7-tooth/6-tooth cogs with zero tilted-tooth slivers at edges.
      for (const sId of [0, 1, 2, 7]) {
        const g = st.gears.find((x) => x.slot === sId)!;
        const expected = sId % 2 === 1 ? st.spec.spinFlipHalfTurn : 0;
        if (g.spin !== expected) return null;
      }
      anim.jumpTo(st);
      return rasterise(root, IDENTITY, size);
    }, 0.8);
  }
}, 300_000);

it('gear 5x5x5 face', async () => {
  const wasm = await loadManifold();
  const geo = buildGear5Geometry(wasm);
  const visuals = buildGear5Visuals(geo);
  const root = new THREE.Group();
  for (const p of visuals.pieces) {
    root.add(p.group);
    if (p.carrierGroup) root.add(p.carrierGroup);
  }
  root.add(visuals.core);
  const anim = new Gear5Animator(visuals, Gear5State.solved());
  best('gear-5x5', 250, (seed, size) => {
    const st = Gear5State.solved().applySequence(generateGear5Scramble(22, mulberry32(seed)));
    anim.jumpTo(st);
    return rasterise(root, IDENTITY, size, 0.989);
  }, 0.25);
}, 300_000);
