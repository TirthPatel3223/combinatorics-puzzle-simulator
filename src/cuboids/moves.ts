import { AXIS_FACES, type AxisId, type FaceId } from './geometry';
import type { CuboidModel } from './model';

/**
 * Dynamic slice catalog for any cuboid model.
 *
 * Naming follows standard WCA / cuboid wide-slice convention:
 *   - Positive side (+X: R, +Y: U, +Z: F): outermost cut is `U`/`R`/`F`, then `2U`, `3U`, `4U`, ...
 *   - Negative side (-X: L, -Y: D, -Z: B): outermost cut is `D`/`L`/`B`, then `2D`, `3D`, `4D`, ...
 *
 * Sign convention:
 *   `amount = +1` is 90° clockwise looking straight at the slice's `face` (`U, D, R, L, F, B`).
 *   `amount = -1` is 90° counter-clockwise; `amount = 2` is 180°.
 *   A positive face (`+X, +Y, +Z`) rotates clockwise by `-90°` right-handed (`rotSteps = -1`),
 *   while a negative face (`-X, -Y, -Z`) rotates clockwise by `+90°` right-handed (`rotSteps = +1`).
 */
export interface SliceSpec {
  readonly token: string;
  readonly axis: AxisId;
  readonly face: FaceId;
  /** Which half-space of `cut` moves: +1 => min >= cut; -1 => max <= cut. */
  readonly side: 1 | -1;
  /** Exact doubled integer coordinate of the cut plane. */
  readonly cut: number;
  /** Layer depth from the outer face (1 = outermost face, 2 = 2 layers deep, ...). */
  readonly depth: number;
  /** Whether this axis permits 90° turns (false => 180° only). */
  readonly quarterAllowed: boolean;
  /** Turns only what lies in the circle of this face (or its cap): cuboids with free circles. */
  readonly slot?: FaceId;
  /** Turns what sticks out past the solved puzzle's end. Empty until a slab has been flipped. */
  readonly beyond?: boolean;
  /** Human-readable description for tooltips and aria labels. */
  readonly label: string;
}

export interface CuboidMoveCatalog {
  /** Primary UI slices grouped by axis in natural display order (Y, X, Z). */
  readonly byAxis: Readonly<Record<AxisId, readonly SliceSpec[]>>;
  /** Flat ordered list of primary UI slices. */
  readonly primary: readonly SliceSpec[];
  /** Lookup by canonical token (and common aliases like `Uw` -> `2U`, `3U` -> middle cut). */
  readonly byToken: ReadonlyMap<string, SliceSpec>;
}

function makeSlice(
  axis: AxisId,
  side: 1 | -1,
  cut: number,
  depth: number,
  quarterAllowed: boolean,
  isHalfOnlySplit: boolean,
): SliceSpec {
  const face = side === 1 ? AXIS_FACES[axis].pos : AXIS_FACES[axis].neg;
  const token = depth === 1 ? face : `${depth}${face}`;
  const label = isHalfOnlySplit
    ? `${face} half`
    : depth === 1
      ? `${face} outer layer`
      : `${depth} ${face} layers`;
  return { token, axis, face, side, cut, depth, quarterAllowed, label };
}

/**
 * Calvin's Super cuboids. A face with a circle has two turns: `F` the layer with whatever lies in the circle, `Fo` the circle alone.
 * A capped face has the names of the plain cuboids: `U` the cap, `2U` the cap and the layer below it.
 */
function buildFreeCatalog(model: CuboidModel): CuboidMoveCatalog {
  const { circles, capFaces = [] } = model.spec;
  const byAxis: Record<AxisId, SliceSpec[]> = { X: [], Y: [], Z: [] };
  const byToken = new Map<string, SliceSpec>();
  for (const axis of ['Y', 'X', 'Z'] as const) {
    for (const side of [1, -1] as const) {
      const face = side === 1 ? AXIS_FACES[axis].pos : AXIS_FACES[axis].neg;
      const base = { axis, face, side, quarterAllowed: true } as const;
      const capped = capFaces.includes(face);
      const list: SliceSpec[] = [];
      if (capped) list.push({ ...base, token: face, cut: 3 * side, depth: 1, slot: face, label: `${face} cap` });
      else if (circles!.faces[face] !== undefined) list.push({ ...base, token: `${face}o`, cut: 3 * side, depth: 1, slot: face, label: `${face} circle only` });
      const layer: SliceSpec = capped
        ? { ...base, token: `2${face}`, cut: side, depth: 2, label: `2 ${face} layers` }
        : { ...base, token: face, cut: side, depth: 1, label: `${face} layer` };
      list.push(layer);
      if (capped) for (const alias of [`${face}w`, face.toLowerCase(), `2${face}w`]) byToken.set(alias, layer);
      for (const s of list) byToken.set(s.token, s);
      byAxis[axis].push(...(side === 1 ? list : list.slice().reverse()));
    }
  }
  return { byAxis, primary: [...byAxis.Y, ...byAxis.X, ...byAxis.Z], byToken };
}

/** Build the complete slice catalog for a cuboid model. */
export function buildMoveCatalog(model: CuboidModel): CuboidMoveCatalog {
  if (model.spec.circles?.style === 'free') return buildFreeCatalog(model);
  const byAxis: Record<AxisId, SliceSpec[]> = { X: [], Y: [], Z: [] };
  const byToken = new Map<string, SliceSpec>();

  for (const axis of ['Y', 'X', 'Z'] as const) {
    const cuts = model.cuts[axis];
    if (cuts.length === 0) continue;
    const q = model.quarterAllowed[axis];
    const posFace = AXIS_FACES[axis].pos;
    const negFace = AXIS_FACES[axis].neg;

    const posCuts = cuts.filter((c) => c > 0).sort((a, b) => b - a); // outermost -> inward
    const negCuts = cuts.filter((c) => c < 0).sort((a, b) => a - b); // outermost -> inward
    const hasZero = cuts.includes(0);

    const posList: SliceSpec[] = [];
    const negList: SliceSpec[] = [];

    if (cuts.length === 1) {
      // 2-layer axis (single cut, either centered at 0 or shifted e.g. +1 on 3×3×2 Camouflage):
      // provide both outer faces (e.g. R and L, U and D, F and B).
      posList.push(makeSlice(axis, 1, cuts[0], 1, q, true));
      negList.push(makeSlice(axis, -1, cuts[0], 1, q, true));
    } else {
      for (let i = 0; i < posCuts.length; i++) {
        posList.push(makeSlice(axis, 1, posCuts[i], i + 1, q, false));
      }
      for (let i = 0; i < negCuts.length; i++) {
        negList.push(makeSlice(axis, -1, negCuts[i], i + 1, q, false));
      }
      if (hasZero) {
        if (posCuts.length === negCuts.length) {
          // Symmetric even axis (4, 6, 8 layers): offer both half-turns from positive & negative side.
          const d = posCuts.length + 1;
          posList.push(makeSlice(axis, 1, 0, d, q, false));
          negList.push(makeSlice(axis, -1, 0, d, q, false));
        } else if (negCuts.length < posCuts.length) {
          // Shifted upward (e.g. CrazyBad 4×4×5 or 2×2×3 shifted): zero cut sits closer to negative side.
          const negDepth = negCuts.length + 1;
          negList.push(makeSlice(axis, -1, 0, negDepth, q, false));
          // Also register the positive-side alias (e.g. `3U` on CrazyBad 4×4×5, `2U` on 2×2×3 shifted) in parser.
          const posAlias = makeSlice(axis, 1, 0, posCuts.length + 1, q, false);
          byToken.set(posAlias.token, posAlias);
        } else {
          const posDepth = posCuts.length + 1;
          posList.push(makeSlice(axis, 1, 0, posDepth, q, false));
          const negAlias = makeSlice(axis, -1, 0, negCuts.length + 1, q, false);
          byToken.set(negAlias.token, negAlias);
        }
      }
    }

    // Display order: positive outermost -> inward, then negative inward -> outermost
    // (e.g. U, 2U, 2D, D; R, 2R, 2L, L; F, 2F, 3F, 3B, 2B, B).
    const ordered = [...posList, ...negList.slice().reverse()];
    byAxis[axis] = ordered;
    for (const s of ordered) {
      byToken.set(s.token, s);
      // Register WCA wide aliases (`Uw` -> `2U`, `2Uw` -> `2U`, `3Uw` -> `3U`, etc.)
      if (s.depth === 2) {
        byToken.set(`${s.face}w`, s);
        byToken.set(`${s.face.toLowerCase()}`, s);
      }
      if (s.depth >= 2) {
        byToken.set(`${s.depth}${s.face}w`, s);
      }
    }

    // WitEden's circles hold a ring that a half turn has put on top of the short end, so it can turn there.
    const ends = model.spec.circles?.style === 'locked' ? model.spec.circles.faces : null;
    if (ends && axis === 'Y' && ends.U !== undefined && ends.D !== undefined && model.bounds[3] !== -model.bounds[2]) {
      const side = model.bounds[3] < -model.bounds[2] ? 1 : -1;
      const face = side === 1 ? posFace : negFace;
      const cut = side === 1 ? model.bounds[3] : model.bounds[2];
      const s: SliceSpec = { token: `${face}+`, axis, face, side, cut, depth: 0, quarterAllowed: q, beyond: true, label: `what sticks out past ${face}` };
      if (side === 1) byAxis[axis].unshift(s);
      else byAxis[axis].push(s);
      byToken.set(s.token, s);
    }

    // Ensure bare `posFace` / `negFace` always resolve if only 1 cut exists on one side.
    if (!byToken.has(posFace) && posList.length > 0) byToken.set(posFace, posList[0]);
    if (!byToken.has(negFace) && negList.length > 0) byToken.set(negFace, negList[0]);
  }

  const primary = [...byAxis.Y, ...byAxis.X, ...byAxis.Z];
  return { byAxis, primary, byToken };
}
