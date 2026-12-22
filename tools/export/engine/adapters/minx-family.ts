/**
 * The dodecahedra with more layers or fewer stickers than a Megaminx, and the two Pyraminxes: Kilominx, Master Kilominx,
 * Gigaminx, Teraminx, Petaminx, Pyraminx, Master Pyraminx. Every one is a set of pieces with a pose and layers that always
 * turn, so they share one adapter; each app's own state class makes the turns.
 */
import type { Mat3, Vec3 } from '../../../../src/puzzle/vec';
import { add, dot, scale } from '../../../../src/puzzle/vec';
import * as giga from '../../../../src/gigaminx/config';
import * as gigaG from '../../../../src/gigaminx/geometry';
import * as gigaN from '../../../../src/gigaminx/notation';
import * as gigaP from '../../../../src/gigaminx/pieces';
import { GigaminxState } from '../../../../src/gigaminx/state';
import * as kilo from '../../../../src/kilominx/config';
import * as kiloG from '../../../../src/kilominx/geometry';
import * as kiloN from '../../../../src/kilominx/notation';
import * as kiloP from '../../../../src/kilominx/pieces';
import { KilominxState } from '../../../../src/kilominx/state';
import * as mk from '../../../../src/masterkilominx/config';
import * as mkG from '../../../../src/masterkilominx/geometry';
import * as mkN from '../../../../src/masterkilominx/notation';
import * as mkP from '../../../../src/masterkilominx/pieces';
import { MasterKilominxState } from '../../../../src/masterkilominx/state';
import * as mp from '../../../../src/masterpyraminx/config';
import * as mpG from '../../../../src/masterpyraminx/geometry';
import * as mpN from '../../../../src/masterpyraminx/notation';
import * as mpP from '../../../../src/masterpyraminx/pieces';
import { MasterPyraminxState } from '../../../../src/masterpyraminx/state';
import * as peta from '../../../../src/petaminx/config';
import * as petaG from '../../../../src/petaminx/geometry';
import * as petaN from '../../../../src/petaminx/notation';
import * as petaP from '../../../../src/petaminx/pieces';
import { PetaminxState } from '../../../../src/petaminx/state';
import * as pyra from '../../../../src/pyraminx/config';
import * as pyraG from '../../../../src/pyraminx/geometry';
import * as pyraN from '../../../../src/pyraminx/notation';
import * as pyraP from '../../../../src/pyraminx/pieces';
import { PyraminxState } from '../../../../src/pyraminx/state';
import * as tera from '../../../../src/teraminx/config';
import * as teraG from '../../../../src/teraminx/geometry';
import * as teraN from '../../../../src/teraminx/notation';
import * as teraP from '../../../../src/teraminx/pieces';
import { TeraminxState } from '../../../../src/teraminx/state';
import type { AnyAdapter, EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

interface State<M> {
  clone(): State<M>;
  apply(m: M): void;
  pose(piece: number): Mat3;
}

interface Sticker {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
}

interface PolygonPiece {
  readonly stickers: readonly { readonly face: number; readonly polygon: readonly Vec3[] }[];
}

/**
 * Stickers whose polygon the app models. The polygons come out of plane cuts, so the centres of two stickers that a turn takes to
 * each other agree only to about 1e-5, which rounding can tear apart: every centre is the exact image of the first one of its kind.
 */
function drawn(pieces: readonly PolygonPiece[], faces: readonly { readonly n: Vec3 }[], group: readonly Mat3[]): Sticker[] {
  const kinds: Vec3[] = [];
  const near = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-3;
  const snap = (c: Vec3): Vec3 => {
    for (const k of kinds) for (const g of group) if (near(move(g, k), c)) return move(g, k);
    // a face centre lies on its axis only to 1e-5 as well: the mean over the turns that keep it lies on it exactly
    const same = group.map((g) => move(g, c)).filter((x) => near(x, c));
    const mean = scale(same.reduce((a, x) => add(a, x), [0, 0, 0] as Vec3), 1 / same.length);
    kinds.push(mean);
    return mean;
  };
  return pieces.flatMap((p, piece) =>
    p.stickers.map((s, k) => ({ piece, key: `${piece}:${k}`, colour: s.face, centre: snap(polygonCentroid(s.polygon)), normal: faces[s.face].n })),
  );
}

/** Stickers of the Kilominxes, whose app has only a direction per piece: a point of the face, a little in from that direction. */
const pointed = (pieces: readonly { readonly stickers: readonly number[]; readonly dir: Vec3 }[], faces: readonly { readonly n: Vec3 }[]): Sticker[] =>
  pieces.flatMap((p, piece) =>
    p.stickers.map((face, k) => {
      const n = faces[face].n;
      return { piece, key: `${piece}:${k}`, colour: face, centre: add(scale(p.dir, 0.8 / dot(n, p.dir)), scale(n, 0.2)), normal: n };
    }),
  );

function build<M>(
  id: string,
  title: string,
  app: string,
  colours: readonly string[],
  moves: readonly M[],
  format: (m: M) => string,
  invert: (m: M) => M,
  solved: () => State<M>,
  stickers: readonly Sticker[],
  notes: readonly string[],
): AnyAdapter {
  const byToken = new Map(moves.map((m) => [format(m), m]));
  const adapter: EngineAdapter<State<M>> = {
    id,
    title,
    app,
    colours,
    tokens: [...byToken.keys()],
    inverse: Object.fromEntries(moves.map((m) => [format(m), format(invert(m))])),
    solved,
    decimals: 5, // some layer depths put a coordinate exactly between two 4-decimal values
    apply(state, token) {
      const next = state.clone();
      next.apply(byToken.get(token)!);
      return next;
    },
    stickers: (state): StickerFrame[] =>
      stickers.map((s) => {
        const r = state.pose(s.piece);
        return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
      }),
    notes,
  };
  return adapter as AnyAdapter;
}

const SIGNS = [1, -1] as const;
const slabs = (layers: number) =>
  Array.from({ length: 12 }, (_, face) => Array.from({ length: layers }, (_, layer) => SIGNS.map((k) => ({ face, layer, k })))).flat(2);
const HELD = 'no fixed core: the whole-puzzle orientation is part of the state, as the app stores it';

export const adapters: AnyAdapter[] = [
  build<kiloG.Move>('kilominx', 'Kilominx', 'kilominx', kilo.FACE_COLORS, slabs(1).map(({ face, k }) => ({ face, k })), kiloN.formatMove,
    kiloG.invertMove, () => KilominxState.solved(), pointed(kiloP.PIECES, kiloG.FACES), [HELD, 'the bare black pieces are not exported']),
  build<mkG.Move>('master-kilominx', 'Master Kilominx', 'masterkilominx', mk.FACE_COLORS, slabs(2), mkN.formatMove, mkG.invertMove,
    () => MasterKilominxState.solved(), pointed(mkP.PIECES, mkG.FACES), [HELD, 'the bare black pieces are not exported']),
  build<gigaG.Move>('gigaminx', 'Gigaminx', 'gigaminx', giga.FACE_COLORS, slabs(3), gigaN.formatMove, gigaG.invertMove,
    () => GigaminxState.solved(), drawn(gigaP.PIECES, gigaG.FACES, gigaG.GROUP), [HELD]),
  build<teraG.Move>('teraminx', 'Teraminx', 'teraminx', tera.FACE_COLORS, slabs(4), teraN.formatMove, teraG.invertMove,
    () => TeraminxState.solved(), drawn(teraP.PIECES, teraG.FACES, teraG.GROUP), [HELD]),
  build<petaG.Move>('petaminx', 'Petaminx', 'petaminx', peta.FACE_COLORS, slabs(5), petaN.formatMove, petaG.invertMove,
    () => PetaminxState.solved(), drawn(petaP.PIECES, petaG.FACES, petaG.GROUP), [HELD]),
  build<pyraG.Move>('pyraminx', 'Pyraminx', 'pyraminx', pyra.FACE_COLORS,
    [0, 1, 2, 3].flatMap((v) => [false, true].flatMap((tip) => SIGNS.map((k) => ({ v, tip, k })))), pyraN.formatMove, pyraG.invertMove,
    () => PyraminxState.solved(), drawn(pyraP.PIECES, pyraG.FACES, pyraG.GROUP), []),
  build<mpG.Move>('master-pyraminx', 'Master Pyraminx', 'masterpyraminx', mp.FACE_COLORS,
    [0, 1, 2, 3].flatMap((v) => [1, 2, 3].flatMap((to) => SIGNS.map((k) => ({ v, from: 1, to, k })))), mpN.formatMove, mpG.invertMove,
    () => MasterPyraminxState.solved(), drawn(mpP.PIECES, mpG.FACES, mpG.GROUP), []),
];
