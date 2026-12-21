/**
 * Square-1 (src/square1): two rings of twelve 30 degree slots and the middle layer's flipped bit.
 *
 * Tokens: the top ring one step each way (`U`, `U'`), the bottom ring one step each way (`D`, `D'`), and the slash
 * (`/`, its own inverse). A WCA move (x,y) is x top steps and y bottom steps, so these generate everything. Turns of a
 * layer are never blocked; the slash is blocked when a corner lies across the slice, decided by the engine's own
 * Square1State.canSlash() (apply returns null then).
 *
 * Frames: the engine stores only the two rings and `flipped`. Every sticker of every piece (16 layer pieces and the two
 * middle halves) is its home polygon (CELLS[id].stickers) carried by the engine's own pieceMatrix(state, id), so the
 * frame is centroid and outward normal of the carried polygon. The middle halves are included: the right half is turned
 * over by a slash, so the `flipped` bit shows in where its (large) stickers sit. No tangents: a sticker is a distinct
 * shape per slot already, and a piece's orientation is fixed by where it sits.
 */
import { FACE_IDS } from '../../../../src/puzzle/pieces';
import type { Vec3 } from '../../../../src/puzzle/vec';
import { CELLS, PIECE_COUNT, pieceMatrix } from '../../../../src/square1/geometry';
import { Square1State, SLASH, turn } from '../../../../src/square1/state';
import type { Move } from '../../../../src/square1/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move as moveRigid, polygonCentroid, polygonNormal, turn as turnDir } from '../helpers';

const MOVES: Record<string, Move> = {
  U: turn(1, 0),
  "U'": turn(-1, 0),
  D: turn(0, 1),
  "D'": turn(0, -1),
  '/': SLASH,
};

// home frames per piece
const HOME = CELLS.map((cell) =>
  cell.stickers.map((s) => ({
    face: s.face,
    centre: polygonCentroid(s.polygon),
    normal: polygonNormal(s.polygon),
  })),
);

export const adapter: EngineAdapter<Square1State> = {
  id: 'square-1',
  title: 'Square-1',
  app: 'square1',
  colours: FACE_IDS.map((f) => f as string),
  tokens: Object.keys(MOVES),
  inverse: { U: "U'", "U'": 'U', D: "D'", "D'": 'D', '/': '/' },
  solved: () => Square1State.solved(),
  apply(state, token) {
    const m = MOVES[token];
    if (m.kind === 'slash' && !state.canSlash()) return null;
    const next = state.clone();
    next.apply(m);
    return next;
  },
  stickers(state) {
    const out: StickerFrame[] = [];
    for (let id = 0; id < PIECE_COUNT; id++) {
      const r = pieceMatrix(state, id);
      HOME[id].forEach((s, k) => {
        const centre: Vec3 = moveRigid(r, s.centre);
        out.push({ key: `${id}:${k}`, colour: FACE_IDS.indexOf(s.face), centre, normal: turnDir(r, s.normal) });
      });
    }
    return out;
  },
  notes: [
    'tokens: U/U\' top ring one 30 degree step, D/D\' bottom ring one step, / slash (blocked by Square1State.canSlash)',
    'frames: home sticker polygons carried by pieceMatrix; middle halves included so the flipped bit is visible',
    'no tangents, whole-puzzle rotations are not moves (the slice is fixed in the frame)',
  ],
};
