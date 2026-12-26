/**
 * Cuboids with circles: the WitEden "Super" 3×3×N and 2×2×4, and Calvin's "Super" 3×3×5 family.
 *
 * A circle face has a round cut about the face's own axis, so its cells fall into an outer ring and nine inner circle pieces. What
 * the circle does when a layer turns is what sets the three designs apart (sources: docs/super-cuboids.md):
 *
 *  - `locked` (WitEden 3×3×N). The centre piece decides. Type 0: the circle is held by the core and the ring turns round it.
 *    Type 1: the circle goes with the ring. The type travels with the centre piece when a half turn takes it to the other end.
 *  - `free` (Calvin's). A circle is a 3×3×1 cap with its height cut off: it turns by itself, a cap that lands on the face turns with
 *    it, and nothing ever bandages. A face without a circle (the semi-super) has whole pieces, which block that.
 *  - `stem` (WitEden 2×2×4). A circle quarter is the top of the inner 2×2×2 piece below it, seen through the cap.
 *
 * Coordinates are the engine's doubled cubie units: a cubie is 2 wide.
 */
import type { CuboidSpec } from './catalog';
import {
  AXES,
  AXIS_FACES,
  AXIS_INDEX,
  type AxisId,
  type Box6,
  FACE_AXIS,
  FACES,
  type FaceId,
  boxCenter,
  boxSize,
  boxesOverlapStrict,
  rotateFace,
} from './geometry';
import type { CuboidModel, CuboidPieceDef, CuboidSticker, InnerSticker } from './model';
import type { SliceSpec } from './moves';
import type { CuboidState, MoveCheck } from './state';

export type CentreType = 0 | 1;

export interface CircleSpec {
  readonly style: 'locked' | 'free' | 'stem';
  /** Radius of the round cut, in cubies. Fitted to photographs. */
  readonly rho: number;
  /** The faces that have a circle. For `locked`, the type of their centre piece. */
  readonly faces: Partial<Record<FaceId, CentreType>>;
  /** Stickers also on the sides that show only when the puzzle is out of shape, coloured like the plastic of the stickerless edition. */
  readonly innerStickers?: boolean;
}

/** How deep a circle piece reaches where another layer lies right under it, in doubled units. */
export const LOCKED_FOOT = 0.7;
/** The same for the free circles. Three of them meet in a corner piece, which leaves less than 1.5 − ρ cubies. */
export const FREE_FOOT = 0.56;

/** A straight piece of a solid: a cross-section pushed from `from` to `to` along the outward direction of `face`. */
export interface PrismPart {
  readonly face: FaceId;
  /** Distances from the middle of the puzzle along `face`. */
  readonly from: number;
  readonly to: number;
  /** [u0, u1, v0, v1] on the two other axes, in the order X, Y, Z. */
  readonly rect: readonly [number, number, number, number];
  /** Keep only what is inside or outside the circle. */
  readonly disc?: 'in' | 'out';
  /** Ends and sides that are the surface of the piece. The others are glued to another part: no gap, no rounding. */
  readonly freeFrom: boolean;
  readonly freeTo: boolean;
  readonly freeSides?: readonly [boolean, boolean, boolean, boolean];
}

export interface CirclePieceInfo {
  /** `disc`: sits in the circle of a face (for `free` also the caps). `body`: everything else. */
  readonly role: 'disc' | 'body';
  /** The face whose circle the piece fills in the solved puzzle. */
  readonly disc?: FaceId;
  /** Only on the centre pieces of `locked` circles. */
  readonly centre?: CentreType;
  /** Faces (of the solved puzzle) on which a body piece makes room for circle pieces. */
  readonly recess: readonly FaceId[];
  /** The piece as it is drawn, in the solved puzzle's coordinates. */
  readonly parts: readonly PrismPart[];
  /** For each sticker of the piece: which side of the circle it is on. */
  readonly stickerDisc: readonly ('in' | 'out' | undefined)[];
}

/** The two other axes of a face, in the order X, Y, Z. */
export function sideAxes(face: FaceId): readonly [0 | 1 | 2, 0 | 1 | 2] {
  const a = AXIS_INDEX[FACE_AXIS[face].axis];
  return a === 0 ? [1, 2] : a === 1 ? [0, 2] : [0, 1];
}

function rectOf(box: Box6, face: FaceId): readonly [number, number, number, number] {
  const [u, v] = sideAxes(face);
  return [box[2 * u], box[2 * u + 1], box[2 * v], box[2 * v + 1]];
}

/** [near, far] of a box along the outward direction of a face. */
function spanOf(box: Box6, face: FaceId): readonly [number, number] {
  const { axis, sign } = FACE_AXIS[face];
  const i = AXIS_INDEX[axis];
  return sign === 1 ? [box[2 * i], box[2 * i + 1]] : [-box[2 * i + 1], -box[2 * i]];
}

const prism = (
  box: Box6,
  face: FaceId,
  from: number,
  to: number,
  disc?: 'in' | 'out',
  freeFrom = true,
  freeTo = true,
): PrismPart => ({ face, from, to, rect: rectOf(box, face), disc, freeFrom, freeTo });

/** Where two parts of one piece meet, one reaches this far into the other. */
const GLUE = 0.04;

/** A cell with a shallow round pocket on some of its faces, as straight pieces that together are exactly that. */
function pocketedCell(box: Box6, pockets: readonly FaceId[], depth: number): PrismPart[] {
  if (pockets.length === 0) return [];
  const parts: PrismPart[] = pockets.map((f) => {
    const [, far] = spanOf(box, f);
    return prism(box, f, far - depth - GLUE, far, 'out', false, true);
  });
  // What is left under the pockets is a smaller box. Its sides under a pocket are glued to the plates above.
  const cut = [...box] as [number, number, number, number, number, number];
  const glued = new Set<FaceId>(pockets);
  for (const f of pockets) {
    const { axis, sign } = FACE_AXIS[f];
    const i = AXIS_INDEX[axis];
    if (sign === 1) cut[2 * i + 1] -= depth;
    else cut[2 * i] += depth;
  }
  // Push it along the axis with the most free ends, so that every edge that shows can be rounded.
  const dir = [...AXES]
    .map((a) => AXIS_FACES[a])
    .sort((a, b) => Number(glued.has(a.pos)) + Number(glued.has(a.neg)) - Number(glued.has(b.pos)) - Number(glued.has(b.neg)))[0].pos;
  const [u, v] = sideAxes(dir).map((i) => AXIS_FACES[AXES[i]]);
  const [from, to] = spanOf(cut, dir);
  parts.push({
    face: dir,
    from,
    to,
    rect: rectOf(cut, dir),
    freeFrom: !glued.has(AXIS_FACES[FACE_AXIS[dir].axis].neg),
    freeTo: !glued.has(dir),
    freeSides: [!glued.has(u.neg), !glued.has(u.pos), !glued.has(v.neg), !glued.has(v.pos)],
  });
  return parts;
}

interface Draft {
  readonly box: Box6;
  readonly stickers: CuboidSticker[];
  readonly info: CirclePieceInfo;
  readonly inner?: readonly InnerSticker[];
  readonly gridIdx: readonly [number, number, number];
}

/** Key of a place for a piece: bodies by their box, circle pieces also by the face they lie in. */
export function placeKey(box: Box6, disc: FaceId | null): string {
  return `${disc ?? ''}|${box.join(',')}`;
}

function finish(
  spec: CuboidSpec,
  drafts: readonly Draft[],
  rest: Pick<CuboidModel, 'intervals' | 'cuts' | 'bounds' | 'quarterAllowed' | 'halfUnitScale' | 'coreBox'>,
): CuboidModel {
  const pieces: CuboidPieceDef[] = drafts.map((d, id) => ({
    id,
    homeBox: d.box,
    homeCenter: boxCenter(d.box),
    size: boxSize(d.box),
    stickers: d.stickers,
    gridIdx: d.gridIdx,
    circle: d.info,
    inner: d.inner,
  }));
  const homeBoxKeys = new Set<string>();
  const exteriorFacesByBoxKey = new Map<string, Set<FaceId>>();
  for (const d of drafts) {
    homeBoxKeys.add(d.box.join(','));
    exteriorFacesByBoxKey.set(placeKey(d.box, d.info.disc ?? null), new Set(d.stickers.map((s) => s.face)));
  }
  return {
    spec,
    ...rest,
    pieces,
    totalStickers: pieces.reduce((n, p) => n + p.stickers.length, 0),
    homeBoxKeys,
    exteriorFacesByBoxKey,
  };
}

const sticker = (f: FaceId): CuboidSticker => ({ face: f, color: f });

const CORE: readonly (readonly [number, number])[] = [
  [-3, -1],
  [-1, 1],
  [1, 3],
];

/**
 * The hidden sides of a cap piece that can come to light, coloured as on Calvin's stickerless puzzles: a side has the colours of the
 * outer faces it touches, the cap's own and that of the cap's edge if the piece lies there, and they meet on the diagonal from the
 * corner they share. Not the underside: something always lies under a cap piece.
 */
function capInner(cap: FaceId, outer: readonly FaceId[]): InnerSticker[] {
  const { axis } = FACE_AXIS[cap];
  return FACES.filter((s) => FACE_AXIS[s].axis !== axis && !outer.includes(s)).map((face) => {
    const next = outer.find((g) => FACE_AXIS[g].axis !== FACE_AXIS[face].axis);
    return { face, colors: next ? [cap, next] : [cap] };
  });
}

/** Calvin's Super cuboids: a 3×3×3 whose six faces each carry nine pieces, tall ones (a cap) or flat ones (a circle). */
export function buildFreeCircleModel(spec: CuboidSpec, scale: (b: Box6) => number): CuboidModel {
  const caps = new Set<FaceId>(spec.capFaces ?? []);
  const circles = spec.circles!.faces;
  const whole = (f: FaceId) => !caps.has(f) && circles[f] === undefined;
  const inside = spec.circles!.innerStickers === true;
  const drafts: Draft[] = [];

  for (let ix = 0; ix < 3; ix++) {
    for (let iy = 0; iy < 3; iy++) {
      for (let iz = 0; iz < 3; iz++) {
        if (ix === 1 && iy === 1 && iz === 1) continue;
        const box: Box6 = [...CORE[ix], ...CORE[iy], ...CORE[iz]] as unknown as Box6;
        const outer = FACES.filter((f) => spanOf(box, f)[1] === 3);
        const recess = outer.filter((f) => !whole(f));
        // A centre lies wholly under its circle piece or cap.
        const centre = outer.length === 1;
        const shown = outer.filter((f) => whole(f) || (!caps.has(f) && !centre));
        drafts.push({
          box,
          gridIdx: [ix, iy, iz],
          stickers: shown.map(sticker),
          // Under a cap the core has the cap's colour. It shows round the circle when flat pieces take the cap's place.
          inner: inside && !centre ? outer.filter((f) => caps.has(f)).map((f) => ({ face: f, colors: [f], ring: true })) : undefined,
          info: {
            role: 'body',
            recess,
            stickerDisc: shown.map((f) => (whole(f) ? undefined : 'out')),
            parts:
              centre && recess.length > 0
                ? [prism(box, outer[0], 1, 3 - FREE_FOOT)]
                : pocketedCell(box, recess, FREE_FOOT),
          },
        });
      }
    }
  }

  for (const f of FACES) {
    if (whole(f)) continue;
    const { axis, sign } = FACE_AXIS[f];
    const ai = AXIS_INDEX[axis];
    const [ui, vi] = sideAxes(f);
    const tall = caps.has(f);
    for (let iu = 0; iu < 3; iu++) {
      for (let iv = 0; iv < 3; iv++) {
        const b = [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number];
        const layer = tall ? [3, 5] : [1, 3];
        b[2 * ai] = sign === 1 ? layer[0] : -layer[1];
        b[2 * ai + 1] = sign === 1 ? layer[1] : -layer[0];
        [b[2 * ui], b[2 * ui + 1]] = CORE[iu];
        [b[2 * vi], b[2 * vi + 1]] = CORE[iv];
        const box: Box6 = b;
        const centre = iu === 1 && iv === 1;
        const foot = centre ? undefined : ('in' as const);
        const stickers = [sticker(f)];
        const stickerDisc: ('in' | 'out' | undefined)[] = [tall || centre ? undefined : 'in'];
        if (tall) {
          for (const g of FACES) {
            if (FACE_AXIS[g].axis !== axis && spanOf(box, g)[1] === 3) {
              stickers.push(sticker(g));
              stickerDisc.push(undefined);
            }
          }
        }
        const gridIdx = [0, 0, 0] as [number, number, number];
        gridIdx[ai] = sign === 1 ? 3 : -1;
        gridIdx[ui] = iu;
        gridIdx[vi] = iv;
        drafts.push({
          box,
          gridIdx,
          stickers,
          inner: inside && tall ? capInner(f, stickers.slice(1).map((x) => x.face)) : undefined,
          info: {
            role: 'disc',
            disc: f,
            recess: [],
            stickerDisc,
            parts: tall
              ? [prism(box, f, 3, 5), prism(box, f, 3 - FREE_FOOT, 3 + 0.3, foot)]
              : [prism(box, f, 3 - FREE_FOOT, 3, foot)],
          },
        });
      }
    }
  }

  const reach = (f: FaceId) => (caps.has(f) ? 5 : 3);
  const bounds: Box6 = [-reach('L'), reach('R'), -reach('D'), reach('U'), -reach('B'), reach('F')];
  const along = (neg: FaceId, pos: FaceId) => ({
    intervals: [...(caps.has(neg) ? [[-5, -3] as const] : []), ...CORE, ...(caps.has(pos) ? [[3, 5] as const] : [])],
    cuts: [...(caps.has(neg) ? [-3] : []), -1, 1, ...(caps.has(pos) ? [3] : [])],
  });
  const x = along('L', 'R');
  const y = along('D', 'U');
  const z = along('B', 'F');
  return finish(spec, drafts, {
    intervals: { X: x.intervals, Y: y.intervals, Z: z.intervals },
    cuts: { X: x.cuts, Y: y.cuts, Z: z.cuts },
    bounds,
    quarterAllowed: { X: true, Y: true, Z: true },
    halfUnitScale: scale(bounds),
    coreBox: [-1, 1, -1, 1, -1, 1],
  });
}

/**
 * WitEden's Super 3×3×N, made from the plain 3×3×N of the same layers: the two 3×3 ends are split by their circle.
 *
 * Where one end reaches further from the axis than the other, its half turn puts it on top of the short end. The circle pieces of
 * the long end then stand on the same round track as the short end's, one layer higher. So the layer under a long end has a
 * pocket for their feet, and the short end's circle pieces are only as thick as that pocket.
 */
export function buildLockedCircleModel(spec: CuboidSpec, plain: CuboidModel): CuboidModel {
  const { faces } = spec.circles!;
  const top = plain.bounds[3];
  const bottom = -plain.bounds[2];
  const low = Math.min(top, bottom);
  const reach = (f: FaceId) => (f === 'U' ? top : bottom);
  // Both ends have a circle and one is longer: the feet of the long one need the pocket at the short one's level.
  const track = top !== bottom && faces.U !== undefined && faces.D !== undefined;

  const drafts: Draft[] = [];
  for (const p of plain.pieces) {
    const end = (['U', 'D'] as const).find((f) => faces[f] !== undefined && spanOf(p.homeBox, f)[1] === reach(f));
    const isCentre = p.gridIdx[0] === 1 && p.gridIdx[2] === 1;
    if (!end) {
      // The layer right under a long end.
      const under = track
        ? (['U', 'D'] as const).find((f) => reach(f) > low && spanOf(p.homeBox, f)[1] === low)
        : undefined;
      drafts.push({
        box: p.homeBox,
        gridIdx: p.gridIdx,
        stickers: [...p.stickers],
        info: {
          role: 'body',
          recess: under ? [under] : [],
          stickerDisc: p.stickers.map(() => undefined),
          parts: under
            ? isCentre
              ? [prism(p.homeBox, under, low - 2, low - LOCKED_FOOT)]
              : pocketedCell(p.homeBox, [under], LOCKED_FOOT)
            : [],
        },
      });
      continue;
    }
    const long = reach(end) > low;
    const far = reach(end);
    const discFrom = track ? low - LOCKED_FOOT : far - 2;
    if (track && isCentre && !long) {
      // The short end's centre piece is thin too, and stands on a plain block.
      drafts.push({
        box: p.homeBox,
        gridIdx: p.gridIdx,
        stickers: [],
        info: {
          role: 'body',
          recess: [end],
          stickerDisc: [],
          parts: [prism(p.homeBox, end, far - 2, far - LOCKED_FOOT)],
        },
      });
    }
    if (!isCentre) {
      const stickers = [...p.stickers];
      drafts.push({
        box: p.homeBox,
        gridIdx: p.gridIdx,
        stickers,
        info: {
          role: 'body',
          recess: [end],
          stickerDisc: stickers.map((s) => (s.face === end ? 'out' : undefined)),
          parts: track && !long ? pocketedCell(p.homeBox, [end], LOCKED_FOOT) : [prism(p.homeBox, end, far - 2, far, 'out')],
        },
      });
    }
    drafts.push({
      box: p.homeBox,
      gridIdx: p.gridIdx,
      stickers: [sticker(end)],
      info: {
        role: 'disc',
        disc: end,
        centre: isCentre ? faces[end] : undefined,
        recess: [],
        stickerDisc: [isCentre ? undefined : 'in'],
        parts: [prism(p.homeBox, end, discFrom, far, isCentre ? undefined : 'in')],
      },
    });
  }

  return finish(spec, drafts, plain);
}

/** WitEden's Super 2×2×4: the plain 2×2×4 whose inner pieces reach up through the caps. */
export function buildStemModel(spec: CuboidSpec, plain: CuboidModel): CuboidModel {
  const drafts: Draft[] = plain.pieces.map((p) => {
    const end: FaceId = p.homeBox[2] >= 0 ? 'U' : 'D';
    const [near, far] = spanOf(p.homeBox, end);
    const isCap = far === 4;
    const stickers = isCap ? [...p.stickers] : [...p.stickers, sticker(end)];
    return {
      box: p.homeBox,
      gridIdx: p.gridIdx,
      stickers,
      info: {
        role: 'body',
        recess: isCap ? [end] : [],
        stickerDisc: stickers.map((s) => (s.face === end ? (isCap ? 'out' : 'in') : undefined)),
        parts: isCap
          ? [prism(p.homeBox, end, near, far, 'out')]
          : [prism(p.homeBox, end, near, far), prism(p.homeBox, end, far - 0.4, 4, 'in')],
      },
    };
  });
  return finish(spec, drafts, plain);
}

// ------------------------------------------------------------------------------------------------ turning

/** The face whose circle piece `i` lies in now. */
export function discFace(st: CuboidState, i: number): FaceId | null {
  const d = st.model.pieces[i].circle?.disc;
  return d ? rotateFace(st.ori[i], d) : null;
}

/** How far from the middle the circles lie: the short end of WitEden's, every face of the 3×3×3 core of Calvin's. */
function trackLevel(model: CuboidModel): number {
  return model.spec.circles!.style === 'free' ? 3 : Math.min(model.bounds[3], -model.bounds[2]);
}

const endFace = (axis: AxisId, side: 1 | -1): FaceId => (side === 1 ? AXIS_FACES[axis].pos : AXIS_FACES[axis].neg);

/** Whether a body piece would be in the way of circle pieces that lie on `face`: it reaches their level and has no pocket there. */
function fills(st: CuboidState, i: number, face: FaceId, level: number): boolean {
  const info = st.model.pieces[i].circle!;
  if (info.role !== 'body') return false;
  const [near, far] = spanOf(st.boxes[i], face);
  if (!(near < level && level <= far)) return false;
  return !info.recess.some((f) => rotateFace(st.ori[i], f) === face);
}

/** Which pieces a turn takes along, and whether it is possible. Free circles (Calvin's). */
function checkFree(st: CuboidState, slice: SliceSpec): MoveCheck {
  if (slice.slot) {
    const face = slice.slot;
    const moving: number[] = [];
    for (let i = 0; i < st.boxes.length; i++) if (discFace(st, i) === face) moving.push(i);
    if (moving.length === 9) return { ok: true, moving };
    const blockers: number[] = [];
    for (let i = 0; i < st.boxes.length; i++) if (fills(st, i, face, 3)) blockers.push(i);
    return {
      ok: false,
      reason: `${blockers.length} whole piece${blockers.length === 1 ? '' : 's'} hold${blockers.length === 1 ? 's' : ''} the ${face} circle`,
      blockers,
    };
  }
  return { ok: true, moving: beyond(st, slice) };
}

function beyond(st: CuboidState, slice: SliceSpec): number[] {
  const ai = AXIS_INDEX[slice.axis];
  const out: number[] = [];
  for (let i = 0; i < st.boxes.length; i++) {
    const b = st.boxes[i];
    if (slice.side === 1 ? b[2 * ai] >= slice.cut : b[2 * ai + 1] <= slice.cut) out.push(i);
  }
  return out;
}

/** Locked circles (WitEden's 3×3×N). */
function checkLocked(st: CuboidState, slice: SliceSpec): MoveCheck {
  const { model } = st;
  const { spec } = model;
  const byBox = beyond(st, slice);
  const bodies = byBox.filter((i) => model.pieces[i].circle!.role === 'body');
  if (bodies.length === 0) return { ok: false, reason: `nothing sticks out past ${slice.face}`, blockers: [] };

  const ends = ([1, -1] as const).map((s) => {
    const face = endFace(slice.axis, s);
    const discs: number[] = [];
    let type: CentreType | null = null;
    for (let i = 0; i < st.boxes.length; i++) {
      if (discFace(st, i) !== face) continue;
      discs.push(i);
      const c = model.pieces[i].circle!.centre;
      if (c !== undefined) type = c;
    }
    return { face, side: s, discs, type };
  });
  const level = trackLevel(model);
  const track = spec.circles!.faces.U !== undefined && spec.circles!.faces.D !== undefined;

  const attempt = (coreMoves: boolean): MoveCheck => {
    const moving = new Set(byBox);
    for (const e of ends) {
      let goes: boolean | null;
      if (e.type === 0) goes = coreMoves;
      // Linked to the ring: a turn from this end always includes the outermost ring there.
      else if (e.type === 1 && track) goes = e.side === slice.side;
      else goes = null; // the circle pieces are part of the layer they lie in
      if (goes !== null) for (const i of e.discs) goes ? moving.add(i) : moving.delete(i);

      if (e.discs.length > 0) {
        const anyMoving = moving.has(e.discs[0]);
        const blockers: number[] = [];
        for (let i = 0; i < st.boxes.length; i++) {
          if (fills(st, i, e.face, level) && moving.has(i) !== anyMoving) blockers.push(i);
        }
        if (blockers.length > 0) {
          return {
            ok: false,
            reason: `${blockers.length} whole piece${blockers.length === 1 ? '' : 's'} jam${blockers.length === 1 ? 's' : ''} the ${e.face} circle`,
            blockers,
          };
        }
      }
    }
    return { ok: true, moving: [...moving].sort((a, b) => a - b) };
  };

  const reach = slice.cut * slice.side;
  const here = ends.find((e) => e.side === slice.side)!;
  if (reach >= level && track) {
    // A ring that sticks out rides on the circle, which reaches through it.
    if (here.discs.length < 9) return { ok: false, reason: `the ${slice.face} circle is not complete`, blockers: bodies };
  } else if (reach >= level) {
    // Without a circle such a layer hangs on its centre piece.
    const ai = AXIS_INDEX[slice.axis];
    const [u, v] = [(ai + 1) % 3, (ai + 2) % 3];
    const held = bodies.some((i) => {
      const c = boxCenter(st.boxes[i]);
      return c[u] === 0 && c[v] === 0;
    });
    if (!held) return { ok: false, reason: `the centre of the ${slice.face} layer is at the other end`, blockers: bodies };
  } else if (spec.rule === 'tower' && reach >= spec.coreHalf!) {
    // As on the plain towers: a layer outside the 3×3×3 core turns only when it is complete.
    const cap = st.checkTowerCap(slice, spec.coreHalf!, bodies);
    if (!cap.ok) return cap;
  }

  // The core stays with the side that has the middle of the puzzle. A cut through the middle leaves it to the hands, so there both
  // are tried.
  const first = attempt(false);
  if (first.ok || slice.cut !== 0) return first;
  const second = attempt(true);
  return second.ok ? second : first;
}

export function checkCircleMove(st: CuboidState, slice: SliceSpec): MoveCheck {
  return st.model.spec.circles!.style === 'free' ? checkFree(st, slice) : checkLocked(st, slice);
}

/** Two bodies in one place, two pieces in one spot of a circle, or a circle piece inside a body that has no room for it. */
export function circlesOverlap(st: CuboidState): boolean {
  const n = st.boxes.length;
  const level = trackLevel(st.model);
  const sameCell = (face: FaceId, i: number, j: number) => {
    const [u, v] = sideAxes(face);
    const a = st.boxes[i];
    const b = st.boxes[j];
    return a[2 * u] < b[2 * u + 1] && b[2 * u] < a[2 * u + 1] && a[2 * v] < b[2 * v + 1] && b[2 * v] < a[2 * v + 1];
  };
  for (let i = 0; i < n; i++) {
    const di = discFace(st, i);
    for (let j = i + 1; j < n; j++) {
      const dj = discFace(st, j);
      if (di === null && dj === null) {
        if (boxesOverlapStrict(st.boxes[i], st.boxes[j])) return true;
      } else if (di !== null && dj !== null) {
        if (di === dj && sameCell(di, i, j)) return true;
      } else {
        const [disc, body, face] = di !== null ? [i, j, di] : [j, i, dj!];
        if (fills(st, body, face, level) && sameCell(face, disc, body)) return true;
      }
    }
  }
  return false;
}
