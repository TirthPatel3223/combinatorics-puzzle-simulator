/**
 * MF8 Quantum Cube V1 / V2 / V3 / V4 (src/quantum4): an 18-axis hybrid jumbler. Six face axes turn in 45 degree steps,
 * twelve edge axes turn to the jumbling stops (+-70.53, +-90, +-109.47, 180 degrees). A turn is legal only when no piece
 * (visible or hidden) straddles the cut (QuantumState.canTurn). The four versions differ only in the piece set
 * (getPieceSet(variant)), so one factory builds all four adapters.
 */
import { FACE_COLORS, FACE_ORDER, EDGE_ORDER, type QuantumVariant } from '../../../../src/quantum4/config';
import { formatMove, parseMove } from '../../../../src/quantum4/notation';
import { OrientationTable } from '../../../../src/quantum4/orient';
import { getPieceSet } from '../../../../src/quantum4/pieces';
import { type QuantumMove, QuantumState, invertMove } from '../../../../src/quantum4/state';
import { type Vec3, cross, length, normalize, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const FACE_TOKENS = FACE_ORDER.flatMap((f) => [`${f}+`, `${f}-`]);
const EDGE_SUFFIXES = ['+', '-', 'q', "q'", '2+', '2-', ''] as const;
const EDGE_TOKENS = EDGE_ORDER.flatMap((e) => EDGE_SUFFIXES.map((s) => `${e}${s}`));
const TOKENS = [...FACE_TOKENS, ...EDGE_TOKENS];
const BY_TOKEN = new Map(
  TOKENS.map((t) => {
    const m = parseMove(t);
    if (formatMove(m) !== t) throw new Error(`bad token ${t}`);
    return [t, m] as const;
  }),
);
const INVERSE: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [t, formatMove(invertMove(BY_TOKEN.get(t)!))]));
for (const t of TOKENS) if (!BY_TOKEN.has(INVERSE[t])) throw new Error(`inverse of ${t} (${INVERSE[t]}) is not a token`);

const HIDDEN_COLOUR = FACE_ORDER.length;
const COLOURS = [...FACE_ORDER.map((f) => `${f}:0x${FACE_COLORS[f].toString(16)}`), 'hidden'];

interface Anchor {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
}

function anchorsOf(variant: QuantumVariant): Anchor[] {
  const out: Anchor[] = [];
  for (const p of getPieceSet(variant).pieces) {
    if (p.surface) {
      const frames = p.stickers.map((s) => ({ c: polygonCentroid(s.verts), n: s.normal, verts: s.verts }));
      // A piece is pinned by one sticker whose centre is off its own normal axis; a piece whose stickers all sit on
      // their normal axis (a face-centre cap) could still turn about it, so its first sticker also carries a tangent.
      const pinned = frames.some((f) => length(cross(f.c, f.n)) > 1e-3);
      p.stickers.forEach((s, k) => {
        const f = frames[k];
        let tangent: Vec3 | undefined;
        if (!pinned && k === 0) tangent = normalize(sub(f.verts[0], f.c));
        out.push({
          piece: p.id,
          key: `${p.id}:${k}`,
          colour: FACE_ORDER.indexOf(s.face),
          centre: f.c,
          normal: f.n,
          ...(tangent ? { tangent } : {}),
        });
      });
    } else {
      // Hidden piece: one pseudo-sticker with a full frame (centroid, a direction to its farthest vertex, a second
      // direction to the vertex farthest from that line), which fixes its orientation.
      const c = p.centroid;
      const rel = p.samples.map((s) => sub(s, c)).filter((v) => length(v) > 1e-6);
      let a = rel[0];
      for (const v of rel) if (length(v) > length(a) + 1e-9) a = v;
      const n = normalize(a);
      let t = rel[0];
      let best = -1;
      for (const v of rel) {
        const d = length(cross(n, v));
        if (d > best + 1e-9) {
          best = d;
          t = v;
        }
      }
      if (best < 1e-6) throw new Error(`hidden piece ${p.id} has collinear vertices`);
      out.push({ piece: p.id, key: `h:${p.id}`, colour: HIDDEN_COLOUR, centre: c, normal: n, tangent: normalize(t) });
    }
  }
  return out;
}

function make(libraryId: string, variant: QuantumVariant, title: string): EngineAdapter<QuantumState> {
  const set = getPieceSet(variant);
  const pieces = set.pieces;
  const anchors = anchorsOf(variant);
  // one orientation table for every state: the same rotation always has the same matrix, so frames repeat exactly
  const table = new OrientationTable();
  const visible = anchors.filter((a) => a.colour !== HIDDEN_COLOUR).length;
  if (visible !== set.stickerCount) throw new Error(`${libraryId}: ${visible} stickers, piece set says ${set.stickerCount}`);
  return {
    id: libraryId,
    title,
    app: 'quantum4',
    colours: COLOURS,
    tokens: TOKENS,
    inverse: INVERSE,
    decimals: 5,
    solved: () => new QuantumState(pieces, undefined, table),
    apply(state, token) {
      const m: QuantumMove = BY_TOKEN.get(token)!;
      if (!state.canTurn(m.axis)) return null;
      return state.apply(m);
    },
    stickers(state): StickerFrame[] {
      return anchors.map((a) => {
        const r = state.orientation(a.piece);
        const f: StickerFrame = { key: a.key, colour: a.colour, centre: move(r, a.centre), normal: turn(r, a.normal) };
        return a.tangent ? { ...f, tangent: turn(r, a.tangent) } : f;
      });
    },
    notes: [
      'tokens: 6 face axes x 45 degree steps (+ / -; 90, 135 and 180 degree turns are sequences of them, all legal alike since a face turn keeps n.x), 12 edge axes x 7 stops (+ - q q\' 2+ 2- and 180)',
      'legality is QuantumState.canTurn (no piece straddles the cut); a blocked turn is null',
      `${visible} visible stickers; ${anchors.length - visible} hidden (internal) pieces are exported as pseudo-stickers (colour "hidden") with a full frame, since they can block a later turn`,
      'pieces whose stickers all sit on their own normal axis (face-centre caps) carry a tangent on their first sticker',
      'whole-cube orientation is part of the state as the app stores it (no fixed core)',
    ],
  };
}

export const adapters: EngineAdapter<QuantumState>[] = [
  make('mf8-quantum-cube-v1', 'v1', 'MF8 Quantum Cube V1'),
  make('mf8-quantum-cube-v2', 'v2', 'MF8 Quantum Cube V2'),
  make('mf8-quantum-cube-v3', 'v3', 'MF8 Quantum Cube V3'),
  make('mf8-quantum-cube-v4', 'v4', 'MF8 Quantum Cube V4'),
];
