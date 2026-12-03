/**
 * Generates crisp, authentic scrambled 64×64 vector SVG favicons for every single cuboid in
 * `CUBOID_CATALOG` directly from its real 3D model, exact `CuboidState`, and multi-phase
 * algorithmic scrambler.
 *
 * Writes:
 *   - `public/favicons/cuboids/<id>.svg` for every cuboid in `CUBOID_CATALOG`
 *   - `public/favicons/cuboids.svg` (the top-level Cuboids icon, rendered from Extended 3×5×7)
 *
 * Run:
 *   npx vitest run --config tools/favicons/vitest.config.ts tools/favicons/cuboids.gen.ts --configLoader native
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { CUBOID_CATALOG, type CuboidSpec } from '../../src/cuboids/catalog';
import type { PaletteId } from '../../src/cuboids/config';
import { type Box6, type FaceId, rotateFace } from '../../src/cuboids/geometry';
import { type CuboidModel, buildCuboidModel } from '../../src/cuboids/model';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const ROOT = join(__dirname, '../..');
const OUT_DIR = join(ROOT, 'public/favicons/cuboids');
const MAIN_CUBOIDS_SVG = join(ROOT, 'public/favicons/cuboids.svg');

/** Harmonized high-contrast favicon palette (matches tangram / curvy / maltese / david / crazybad). */
const FAVICON_PALETTES: Readonly<Record<PaletteId, Readonly<Record<FaceId, string>>>> = {
  western: {
    U: '#f5f5f2',
    D: '#ffd21f',
    F: '#11a94f',
    B: '#1557d6',
    R: '#d0142c',
    L: '#ff6b1a',
  },
  crazybad: {
    U: '#ff6b1a',
    D: '#d0142c',
    F: '#11a94f',
    B: '#1557d6',
    R: '#f5f5f2',
    L: '#ffd21f',
  },
};

const BODY = '#141416';
const VIEW = 64;
const MARGIN = 2;

type ViewDir = 'Z' | 'X' | 'Y';

interface ProjectedPiece {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  readonly depth: number;
  readonly color: string | null;
  /** Optional front-lip color for flat 1×N×M floppies (shows the real scrambled +Z edge below). */
  readonly frontLipColor?: string | null;
}

function projectBox(
  box: Box6,
  view: ViewDir,
): { u0: number; u1: number; v0: number; v1: number; depth: number; face: FaceId } {
  if (view === 'Z') {
    // Looking from +Z towards -Z: u = +X (left->right), v = -Y (top->bottom)
    return { u0: box[0], u1: box[1], v0: -box[3], v1: -box[2], depth: box[5], face: 'F' };
  }
  if (view === 'X') {
    // Looking from +X towards -X: u = -Z (left->right), v = -Y (top->bottom)
    return { u0: -box[5], u1: -box[4], v0: -box[3], v1: -box[2], depth: box[1], face: 'R' };
  }
  // Looking from +Y down towards -Y: u = +X (left->right), v = +Z (top->bottom)
  return { u0: box[0], u1: box[1], v0: box[4], v1: box[5], depth: box[3], face: 'U' };
}

/**
 * Produce a clean, deeply scrambled, visually iconic `CuboidState` + best viewing direction for
 * each cuboid type (using our real algorithmic scrambler so every state is 100% reachable).
 */
function buildIconState(model: CuboidModel, seed: number): { state: CuboidState; view: ViewDir; floppyLip: boolean } {
  const spec = model.spec;
  const rng = mulberry32(seed);
  const full = generateDetailedScramble(model, rng);

  // Flat 1×N×M floppies (non-shapeshifting): view +Y with real scrambled +Z front lip.
  if (spec.rule === 'domino' && spec.widths.Y.length === 1) {
    const st = CuboidState.solved(model).applyAll(full.moves, true);
    return { state: st, view: 'Y', floppyLip: true };
  }

  // 1×3×3 Super Floppy: full 90° shape-shifted scramble viewed from +Y.
  if (spec.id === '1x3x3-super') {
    const st = CuboidState.solved(model).applyAll(full.moves, true);
    return { state: st, view: 'Y', floppyLip: false };
  }

  // Non-shapeshifting Dominoes & Towers: full algorithmic scramble viewed straight-on from +Z.
  if (spec.rule === 'domino') {
    const st = CuboidState.solved(model).applyAll(full.moves, true);
    return { state: st, view: 'Z', floppyLip: false };
  }

  // Helper: replay all cuboid-preserving Phase 1/2 prefix moves up to the last cuboid-shaped step!
  const replayCuboidPrefix = (): CuboidState => {
    const st = CuboidState.solved(model);
    let lastCuboidIdx = 0;
    for (let i = 0; i < full.moves.length; i++) {
      st.apply(full.moves[i], true);
      if (st.isCuboidShape()) lastCuboidIdx = i + 1;
    }
    const clean = CuboidState.solved(model);
    for (let i = 0; i < lastCuboidIdx; i++) clean.apply(full.moves[i], true);
    return clean;
  };

  // Multi-Cap 3×3×5 Extensions (L-Cube, T-Cube, Trio, Crossoid, Temple, Cross):
  // Keep the iconic L / T / Trio / X / Temple / 6-Arm Cross silhouette deeply scrambled in 6 colors!
  if (spec.capFaces && spec.capFaces.length > 0) {
    if (spec.id === '3x3x5-l-cube') {
      // On L-Cube, apply full scramble (so the 3×3 core face also mixes all 6 colors alongside the shifted caps!).
      const st = CuboidState.solved(model).applyAll(full.moves, true);
      return { state: st, view: 'Z', floppyLip: false };
    }
    const st = spec.capFaces.length === 6 ? CuboidState.solved(model).applyAll(full.moves, true) : replayCuboidPrefix();
    const view: ViewDir = spec.id === '3x3x5-temple' ? 'X' : 'Z';
    return { state: st, view, floppyLip: false };
  }

  // WitEden 3×3×10..17 II (Rotated Middle): view from +X showing the signature vertical-split
  // equatorial edges + solid 3×3 center alongside the tall thin layers and a shifted wing!
  if (spec.splitStyle === 'rotated-mid-3') {
    const st = replayCuboidPrefix();
    const turnAmt = (spec.shiftY ?? 0) !== 0 ? 2 : 1;
    if (st.checkMove('F', turnAmt).ok) st.apply({ token: 'F', amount: turnAmt }, true);
    return { state: st, view: 'X', floppyLip: false };
  }

  // Center-Shifted iCubes (including 2×2×6 II, 2×2×7 Shift, 3×3×10 I):
  // Full Cap-Cycling algorithmic scramble + signature R2 shift viewed from +Z!
  if (spec.rule === 'tower' && (spec.shiftY ?? 0) !== 0) {
    const st = replayCuboidPrefix();
    if (st.checkMove('R', 2).ok) st.apply({ token: 'R', amount: 2 }, true);
    return { state: st, view: 'Z', floppyLip: false };
  }

  // Extended/Bandaged Tower (Calvin's Flat 2×4×6: [1,1,1,1] × [1⁶] × [2,2] on TomZ 4×4×6 core):
  // View from +X (the signature 2×6 elongated-brick face!) after U (90°) + D (90°) + F (90°):
  // shows the wide 2×1 bricks, the rotated 1×1 square cap ends, AND a bold shape-shifted wing!
  if (spec.id === '2x4x6') {
    const st = replayCuboidPrefix();
    if (st.checkMove('U', 1).ok) st.apply({ token: 'U', amount: 1 }, true);
    if (st.checkMove('D', -1).ok) st.apply({ token: 'D', amount: -1 }, true);
    if (st.checkMove('F', 1).ok) st.apply({ token: 'F', amount: 1 }, true);
    return { state: st, view: 'X', floppyLip: false };
  }

  // Symmetric Shape-Shifting Towers (2×2×4..4×4×6, WitEden 3×3×11..17 I):
  // Full cap-swap scramble + signature R (90°) viewed from +Z: 100% exterior stickered faces
  // (zero bare black interior walls!), notched shape-shifted silhouette & all 6 colors!
  if (spec.rule === 'tower') {
    const st = replayCuboidPrefix();
    if (st.checkMove('R', 1).ok) st.apply({ token: 'R', amount: 1 }, true);
    return { state: st, view: 'Z', floppyLip: false };
  }

  // WitEden 3×3×9 II (Split Centers): view from +Y after R (90°) showing BOTH the signature
  // 3-strip split center in the middle AND the 9-layer thin stripes along the rotated right edge!
  if (spec.splitStyle === 'split-centers-9') {
    const st = replayCuboidPrefix();
    if (st.checkMove('R', 1).ok) st.apply({ token: 'R', amount: 1 }, true);
    return { state: st, view: 'Y', floppyLip: false };
  }

  // Cube4You Roadblock 3×3×5 & 3×3×7 V1/V2: view from +X showing the signature fused/split edges
  // & horizontal thin stripes cleanly scrambled across all 6 colors!
  if (spec.splitStyle === 'roadblock-v1' || spec.splitStyle === 'roadblock-v2') {
    const st = replayCuboidPrefix();
    if (st.checkMove('F', 1).ok) st.apply({ token: 'F', amount: 1 }, true);
    return { state: st, view: 'X', floppyLip: false };
  }

  // WitEden 3×3×2 & 4×4×2 Camouflage: view from +Y showing the signature wide corners + skinny
  // inner bars alongside shape-shifting!
  if (spec.id === '3x3x2-camouflage') {
    const st = CuboidState.solved(model).applyAll(full.moves, true);
    return { state: st, view: 'Y', floppyLip: false };
  }
  if (spec.id === '4x4x2-camouflage') {
    const st = replayCuboidPrefix();
    if (st.checkMove('R', 1).ok) st.apply({ token: 'R', amount: 1 }, true);
    return { state: st, view: 'Y', floppyLip: false };
  }

  // Extended & Cubic Bandaged Cuboids (Extended 3×5×7, Cubic 3×3×5/7/9):
  // Full Orbit-Exchange scramble + R (90°) + aligned inner U cut (90°) viewed from +Z so ALL 6
  // sticker colors appear vividly alongside rotated stripes & giant 3×3 corners!
  if (spec.rule === 'extended') {
    const st = replayCuboidPrefix();
    if (st.checkMove('R', 1).ok) st.apply({ token: 'R', amount: 1 }, true);
    // Optional second turn on the unlocked inner Y slice mixes horizontal + vertical strips in 6 colors.
    const innerU = spec.id === '3x5x7-extended' ? 'U' : spec.id === '3x3x5-cubic' ? '2U' : '3U';
    if (st.checkMove(innerU, 1).ok) st.apply({ token: innerU, amount: 1 }, true);
    return { state: st, view: 'Z', floppyLip: false };
  }

  // Asymmetric Shape-Shifting Bricks (100% exterior stickered faces, zero bare black walls!):
  const st = replayCuboidPrefix();
  if (spec.id === '5x5x3' || spec.id === '2x3x5') {
    // R (90°) viewed from +Z: right column rises vertically above/below the brick with 100% exterior stickers!
    if (st.checkMove('R', 1).ok) st.apply({ token: 'R', amount: 1 }, true);
    return { state: st, view: 'Z', floppyLip: false };
  }
  // 2×3×4, 3×4×5, 4×5×6: U (90°) viewed from +Z => iconic T-shaped staircase silhouette with 100% exterior stickers!
  if (st.checkMove('U', 1).ok) st.apply({ token: 'U', amount: 1 }, true);
  return { state: st, view: 'Z', floppyLip: false };
}

/** Extract visible projected pieces (exact painter's occlusion along view ray). */
function extractVisible(
  st: CuboidState,
  view: ViewDir,
  floppyLip: boolean,
): ProjectedPiece[] {
  const model = st.model;
  const palette = FAVICON_PALETTES[model.spec.palette ?? 'western'];

  const raw: ProjectedPiece[] = [];
  for (const p of model.pieces) {
    const box = st.boxes[p.id];
    const proj = projectBox(box, view);
    let color: string | null = null;
    let frontLipColor: string | null = null;

    for (const sticker of p.stickers) {
      const wf = rotateFace(st.ori[p.id], sticker.face);
      if (wf === proj.face) color = palette[sticker.color];
      if (floppyLip && wf === 'F') frontLipColor = palette[sticker.color];
    }
    raw.push({
      u0: proj.u0,
      u1: proj.u1,
      v0: proj.v0,
      v1: proj.v1,
      depth: proj.depth,
      color,
      frontLipColor,
    });
  }

  // Painter's order: farthest behind first, closest to viewer last.
  raw.sort((a, b) => a.depth - b.depth);

  // Drop pieces completely occluded by closer pieces (keeps SVG tiny and clean!).
  const visible: ProjectedPiece[] = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    // Test whether center of `a` is strictly covered by any closer piece `b`.
    const cu = (a.u0 + a.u1) * 0.5;
    const cv = (a.v0 + a.v1) * 0.5;
    let covered = false;
    for (let j = i + 1; j < raw.length; j++) {
      const b = raw[j];
      if (b.depth > a.depth && b.u0 <= cu && cu <= b.u1 && b.v0 <= cv && cv <= b.v1) {
        covered = true;
        break;
      }
    }
    if (!covered) visible.push(a);
  }
  return visible;
}

/**
 * Aesthetic score matching `tools/favicons/render.gen.ts`:
 *   - High Shannon entropy across sticker colors (balanced vibrant palette, no single dominant color)
 *   - Low same-color adjacency (neighboring stickers differ in color so the face reads unmistakably scrambled)
 */
function scoreVisible(pieces: readonly ProjectedPiece[]): number {
  const colored = pieces.filter((p) => p.color !== null);
  if (colored.length === 0) return -Infinity;

  const counts = new Map<string, number>();
  let totalArea = 0;
  for (const p of colored) {
    const area = (p.u1 - p.u0) * (p.v1 - p.v0);
    counts.set(p.color!, (counts.get(p.color!) ?? 0) + area);
    totalArea += area;
    if (p.frontLipColor) {
      counts.set(p.frontLipColor, (counts.get(p.frontLipColor) ?? 0) + area * 0.35);
      totalArea += area * 0.35;
    }
  }

  let entropy = 0;
  let maxShare = 0;
  for (const a of counts.values()) {
    const prob = a / totalArea;
    entropy -= prob * Math.log(prob);
    maxShare = Math.max(maxShare, prob);
  }

  let adjPairs = 0;
  let samePairs = 0;
  for (let i = 0; i < colored.length; i++) {
    const a = colored[i];
    for (let j = i + 1; j < colored.length; j++) {
      const b = colored[j];
      const touchU = (a.u1 === b.u0 || b.u1 === a.u0) && a.v0 < b.v1 && b.v0 < a.v1;
      const touchV = (a.v1 === b.v0 || b.v1 === a.v0) && a.u0 < b.u1 && b.u0 < a.u1;
      if (touchU || touchV) {
        adjPairs++;
        if (a.color === b.color) samePairs++;
      }
    }
  }
  const sameShare = adjPairs > 0 ? samePairs / adjPairs : 0;
  const bareShare = (pieces.length - colored.length) / Math.max(1, pieces.length);
  return (
    entropy +
    0.18 * counts.size -
    2.5 * Math.max(0, maxShare - 0.34) -
    1.6 * sameShare -
    2.4 * bareShare
  );
}

const fmt = (n: number) => Number(n.toFixed(2)).toString();

function renderSvg(
  spec: CuboidSpec,
  pieces: readonly ProjectedPiece[],
  floppyLip: boolean,
  title: string,
  note: string,
): string {
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  let minUnit = Infinity;

  for (const p of pieces) {
    minU = Math.min(minU, p.u0);
    maxU = Math.max(maxU, p.u1);
    minV = Math.min(minV, p.v0);
    maxV = Math.max(maxV, p.v1);
    minUnit = Math.min(minUnit, p.u1 - p.u0, p.v1 - p.v0);
  }

  // Reserve a slim front-edge lip directly beneath flat 1×N×M floppies (0.42 of one cubie height).
  const lipUnits = floppyLip ? minUnit * 0.44 : 0;
  const spanU = maxU - minU;
  const spanV = maxV - minV + lipUnits;
  const usable = VIEW - 2 * MARGIN;
  const scale = usable / Math.max(spanU, spanV);

  const ox = (VIEW - spanU * scale) * 0.5 - minU * scale;
  const oy = (VIEW - spanV * scale) * 0.5 - minV * scale;

  const minCubiePx = minUnit * scale;
  const bodyRx = Math.max(1.0, Math.min(2.4, minCubiePx * 0.18));
  const stickerPad = Math.max(0.55, Math.min(1.45, minCubiePx * 0.115));
  const stickerRx = Math.max(0.45, Math.min(2.1, minCubiePx * 0.17));

  const lines: string[] = [];

  // Layer pieces cleanly by depth bucket (so within each depth plane all black bodies merge seamlessly
  // underneath their stickers, and closer depth layers cleanly occlude farther ones!).
  const depths = Array.from(new Set(pieces.map((p) => p.depth))).sort((a, b) => a - b);

  for (const d of depths) {
    const layer = pieces.filter((p) => p.depth === d);
    // 1. Solid black plastic silhouette for this depth layer (slight 0.28px bleed fuses adjacent cubies).
    const bleed = 0.28;
    for (const p of layer) {
      const x = ox + p.u0 * scale - bleed;
      const y = oy + p.v0 * scale - bleed;
      const w = (p.u1 - p.u0) * scale + 2 * bleed;
      const h = (p.v1 - p.v0) * scale + 2 * bleed;
      lines.push(
        `  <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" rx="${fmt(bodyRx)}" fill="${BODY}"/>`,
      );
    }
    // 2. Crisp rounded colored stickers for this depth layer.
    for (const p of layer) {
      if (!p.color) continue;
      const x = ox + p.u0 * scale + stickerPad;
      const y = oy + p.v0 * scale + stickerPad;
      const w = Math.max(0.8, (p.u1 - p.u0) * scale - 2 * stickerPad);
      const h = Math.max(0.8, (p.v1 - p.v0) * scale - 2 * stickerPad);
      const rx = Math.min(stickerRx, Math.min(w, h) * 0.34);
      lines.push(
        `  <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" rx="${fmt(rx)}" fill="${p.color}"/>`,
      );
    }
  }

  // For flat 1×N×M floppies, add the slim front-edge plastic rim & real scrambled +Z stickers right below!
  if (floppyLip) {
    const frontRow = pieces.filter((p) => Math.abs(p.v1 - maxV) < 1e-6 && p.frontLipColor);
    const lipY = oy + maxV * scale;
    const lipH = lipUnits * scale;
    const lipPadX = stickerPad;
    const lipPadY = Math.max(0.5, lipH * 0.18);
    // Connecting dark bevel body under front edge
    const fullX = ox + minU * scale - 0.28;
    const fullW = spanU * scale + 0.56;
    lines.push(
      `  <rect x="${fmt(fullX)}" y="${fmt(lipY - 0.5)}" width="${fmt(fullW)}" height="${fmt(lipH + 0.78)}" rx="${fmt(bodyRx * 0.75)}" fill="${BODY}"/>`,
    );
    for (const p of frontRow) {
      const x = ox + p.u0 * scale + lipPadX;
      const y = lipY + lipPadY;
      const w = Math.max(0.8, (p.u1 - p.u0) * scale - 2 * lipPadX);
      const h = Math.max(0.8, lipH - 2 * lipPadY);
      const rx = Math.min(stickerRx * 0.7, Math.min(w, h) * 0.35);
      lines.push(
        `  <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" rx="${fmt(rx)}" fill="${p.frontLipColor!}"/>`,
      );
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}">\n` +
    `  <title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>\n` +
    `  <!-- Generated by tools/favicons/cuboids.gen.ts (${spec.id}): ${note} -->\n` +
    `${lines.join('\n')}\n</svg>\n`
  );
}

it('generates scrambled SVG favicons for all cuboids', () => {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
  const SEEDS = 80;

  for (const spec of CUBOID_CATALOG) {
    const model = buildCuboidModel(spec);
    let bestSeed = 1;
    let bestScore = -Infinity;
    let bestPieces: ProjectedPiece[] = [];
    let bestLip = false;
    let bestView: ViewDir = 'Z';

    for (let seed = 1; seed <= SEEDS; seed++) {
      const { state, view, floppyLip } = buildIconState(model, seed * 37 + spec.id.length * 11);
      const vis = extractVisible(state, view, floppyLip);
      const score = scoreVisible(vis);
      if (score > bestScore) {
        bestScore = score;
        bestSeed = seed;
        bestPieces = vis;
        bestLip = floppyLip;
        bestView = view;
      }
    }

    const note = `seed ${bestSeed}, view +${bestView}, score ${bestScore.toFixed(3)}`;
    const svg = renderSvg(spec, bestPieces, bestLip, spec.name, note);
    writeFileSync(join(OUT_DIR, `${spec.id}.svg`), svg, 'utf-8');

    // Keep the top-level Cuboids tab icon synchronized with the showcase Extended 3×5×7!
    if (spec.id === '3x5x7-extended') {
      const tabSvg = renderSvg(spec, bestPieces, bestLip, 'Cuboids', note);
      writeFileSync(MAIN_CUBOIDS_SVG, tabSvg, 'utf-8');
    }

    console.log(`${spec.id.padEnd(18)} ${bestPieces.length.toString().padStart(3)} pcs  ${note}`);
  }
});
