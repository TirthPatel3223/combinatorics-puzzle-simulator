/**
 * 2x2 Time Machine (src/timemachine): a 2x2 whose six faces each carry a wheel of 12 numbered ring sectors.
 *
 * Moves: a clockwise / anticlockwise quarter turn of each of the six layers (U D F B R L), and a one-sector (30 degree)
 * clockwise / anticlockwise turn of each of the six dials (*U ...). Both are the engine's own `Move`s, applied with
 * TimeMachineState.apply. Nothing is ever blocked (the app never blocks a move), so the puzzle has one shape.
 * Half turns and multi-sector dial turns are repeats of these tokens, not extra tokens.
 *
 * Stickers (what meshes.ts draws): per corner three hub quarters and three curved corner triangles (one on each outer
 * face, in the face colour); per ring sector a numbered top sticker and a rim sticker. A corner's stickers move with
 * its pose (state.corners[i]); a sector's with state.ringPoseOf(p).
 *
 * Colours: the face colours (6) for hub quarters, corner triangles and sector rims, plus one colour per numbered top
 * sticker (72: face letter + number 1..12 as printed on it), because the numbers are part of what "solved" means
 * (every wheel holds its colour's sectors 1 to 12 clockwise). No fixed core: whole-body orientation is part of the state.
 */
import { FACE_COLORS, LOOK, MM, SECTORS, SECTOR_DEG, WHEEL } from '../../../../src/timemachine/config';
import {
  FACE_LETTERS,
  FRAMES,
  NORMALS,
  cornerFaces,
  cornerSigns,
  faceOfNormal,
  mulVec,
  numberOfSlot,
  slotAngle,
  type Face,
} from '../../../../src/timemachine/geometry';
import { CORNERS, PIECES, TimeMachineState, dial, homeOf, turn, type Move } from '../../../../src/timemachine/state';
import { formatMove } from '../../../../src/timemachine/notation';
import { cornerTriangleOutline, quarterOutline, sectorOutline, sideAngle } from '../../../../src/timemachine/render/shapes';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn as rotate } from '../helpers';

// Same derived sizes as render/meshes.ts (kept in step by hand: that file imports three.js, which adapters must not).
const G = (LOOK.gapMm * MM) / 2;
const BEV = LOOK.bevelMm * MM;
const MARGIN = (LOOK.bevelMm + LOOK.stickerMarginMm) * MM;
const LIFT = LOOK.stickerLiftMm * MM;
const { hubRadius: RH, outerRadius: RO, height: H } = WHEEL;
const RI = RH + 2 * G;
void BEV;

const FACE_NAMES = ['white', 'yellow', 'green', 'blue', 'red', 'orange'];
const colours: string[] = [...FACE_NAMES];
const topColour = new Map<string, number>();
for (let f = 0; f < 6; f++) {
  for (let n = 1; n <= SECTORS; n++) {
    topColour.set(`${f}:${n}`, colours.length);
    colours.push(`${FACE_LETTERS[f]}${n}`);
  }
}

const MOVES: Move[] = ([0, 1, 2, 3, 4, 5] as Face[]).flatMap((f) => [turn(f, 1), turn(f, 3), dial(f, 1), dial(f, -1)]);
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];
const INVERSE: Record<string, string> = {};
for (const t of TOKENS) INVERSE[t] = t.endsWith("'") ? t.slice(0, -1) : `${t}'`;

interface Sticker {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly kind: 'corner' | 'ring';
  readonly id: number;
}

const STICKERS: Sticker[] = [];

// -- corners: hub quarter + corner triangle on each of the three outer faces --------------------------------------
const hubCentroid2 = polygonCentroid(quarterOutline(RH - MARGIN, G + MARGIN).map(([x, y]) => [x, y, 0] as Vec3));
const triCentroid2 = polygonCentroid(cornerTriangleOutline(RO + MARGIN, 1 - MARGIN).map(([x, y]) => [x, y, 0] as Vec3));
for (let i = 0; i < CORNERS; i++) {
  const signs = cornerSigns(i);
  const e = (axis: number): Vec3 => [axis === 0 ? signs[0] : 0, axis === 1 ? signs[1] : 0, axis === 2 ? signs[2] : 0];
  for (let k = 0; k < 3; k++) {
    const ex = e((k + 1) % 3);
    const ey = e((k + 2) % 3);
    const ez = e(k);
    const face = faceOfNormal(ez) as Face;
    if (!cornerFaces(i).includes(face)) throw new Error('corner face mismatch');
    const at = (p: Vec3, z: number): Vec3 => [
      ez[0] + ex[0] * p[0] + ey[0] * p[1] + ez[0] * z,
      ez[1] + ex[1] * p[0] + ey[1] * p[1] + ez[1] * z,
      ez[2] + ex[2] * p[0] + ey[2] * p[1] + ez[2] * z,
    ];
    STICKERS.push({ key: `c${i}:${k}:hub`, colour: face, centre: at(hubCentroid2, H + LIFT), normal: ez, kind: 'corner', id: i });
    STICKERS.push({ key: `c${i}:${k}:tri`, colour: face, centre: at(triCentroid2, LIFT), normal: ez, kind: 'corner', id: i });
  }
}

// -- ring sectors: numbered top sticker and rim sticker ------------------------------------------------------------
for (let p = 0; p < PIECES; p++) {
  const home = homeOf(p);
  const s = home.slot;
  const a0 = (s * SECTOR_DEG * Math.PI) / 180;
  const a1 = ((s + 1) * SECTOR_DEG * Math.PI) / 180;
  const c2 = polygonCentroid(sectorOutline(a0, a1, RI + MARGIN, RO - MARGIN, G + MARGIN).map(([x, y]) => [x, y, 0] as Vec3));
  const mid = slotAngle(s);
  const edge = sideAngle(G + MARGIN, RO);
  void edge;
  const toModel = (v: Vec3): Vec3 => {
    const m = mulVec(FRAMES[home.face], v);
    return [m[0] + NORMALS[home.face][0], m[1] + NORMALS[home.face][1], m[2] + NORMALS[home.face][2]];
  };
  const top = toModel([c2[0], c2[1], H + LIFT]);
  const zRim = (MARGIN * 0.8 + (H - MARGIN * 0.9)) / 2;
  const rim = toModel([(RO + LIFT) * Math.cos(mid), (RO + LIFT) * Math.sin(mid), zRim]);
  const dirOf = (v: Vec3): Vec3 => mulVec(FRAMES[home.face], v);
  STICKERS.push({
    key: `r${p}:top`,
    colour: topColour.get(`${home.face}:${numberOfSlot(s)}`)!,
    centre: top,
    normal: dirOf([0, 0, 1]),
    kind: 'ring',
    id: p,
  });
  STICKERS.push({ key: `r${p}:rim`, colour: home.face, centre: rim, normal: dirOf([Math.cos(mid), Math.sin(mid), 0]), kind: 'ring', id: p });
}

export const adapter: EngineAdapter<TimeMachineState> = {
  id: 'time-machine',
  title: '2x2 Time Machine (stickered, 12-sector dials)',
  app: 'timemachine',
  colours,
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => TimeMachineState.solved(),
  apply(state, token) {
    const next = state.clone();
    next.apply(BY_TOKEN.get(token)!);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = s.kind === 'corner' ? state.corners[s.id] : state.ringPoseOf(s.id);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: rotate(r, s.normal) };
    });
  },
  notes: [
    'tokens: quarter turns of the 6 layers and one-sector (30 deg) dial turns of the 6 dials, both directions; the app never blocks a move',
    'no fixed core: whole-body orientation is part of the state, as the app stores it',
    'sector top stickers carry a colour per printed number (72) so the numbers 1..12 count in the solved condition',
    'solved in the app also accepts any dial rotation and any of 24 body orientations; the export has the single home state as goal',
  ],
};
