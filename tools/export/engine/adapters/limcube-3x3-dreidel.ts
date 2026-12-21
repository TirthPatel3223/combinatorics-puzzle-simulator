/**
 * LimCube 3x3 Dreidel (src/dreidel): a 3x3x3 whose eight corner units also turn in 60 degree steps inside a cone.
 *
 * Tokens: nine layer quarter turns (R L U D F B M E S, both ways) and eight corner 60-degree steps (ufr ... dbl, both
 * ways). Half turns and 120/180-degree corner turns are products of these steps, so they are not tokens.
 * Blocking is the engine's own `turnCheck` (a piece lying across the cut); the model says none happens at the exact
 * stops, so the export is expected to be a single shape.
 *
 * Stickers: each piece's stickers sit at the centroid of (its cell cut by the cube face), computed once per
 * (shape, face) in the shape frame on an odd, symmetric grid, then carried by the piece's world matrix
 * (orientation . home). 174 visible stickers; the hidden core has none.
 */
import { FACE_IDS } from '../../../../src/dreidel/config';
import { FACES, FACE_NORMAL, signature } from '../../../../src/dreidel/geometry';
import { turnFor } from '../../../../src/dreidel/notation';
import { buildModel } from '../../../../src/dreidel/pieces';
import { DreidelState } from '../../../../src/dreidel/state';
import { type Mat3, type Vec3, mat3Mul } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn as turnVec } from '../helpers';

const LAYERS = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'];
const CORNER_TURNS = ['ufr', 'ufl', 'ubr', 'ubl', 'dfr', 'dfl', 'dbr', 'dbl'];

interface Step {
  readonly turn: string;
  readonly dir: 1 | -1;
  readonly degrees: number;
}
const BY_TOKEN = new Map<string, Step>();
const TOKENS: string[] = [];
for (const t of LAYERS) {
  for (const dir of [1, -1] as const) {
    const name = dir > 0 ? t : `${t}'`;
    BY_TOKEN.set(name, { turn: t, dir, degrees: 90 });
    TOKENS.push(name);
  }
}
for (const t of CORNER_TURNS) {
  for (const dir of [1, -1] as const) {
    const name = dir > 0 ? t : `${t}'`;
    BY_TOKEN.set(name, { turn: t, dir, degrees: 60 });
    TOKENS.push(name);
  }
}

const model = buildModel();

/** Centroid of each shape's cell on each of its sticker faces (shape frame), on an odd grid so no sample sits on a cut. */
const N = 401;
function stickerCentre(shapeIndex: number, face: (typeof FACES)[number]): Vec3 {
  const sig = model.shapes[shapeIndex].signature;
  const n = FACE_NORMAL[face];
  const a = n[0] !== 0 ? 0 : n[1] !== 0 ? 1 : 2;
  const [u, v] = [0, 1, 2].filter((x) => x !== a);
  let sx = 0;
  let sy = 0;
  let cnt = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const q: [number, number, number] = [0, 0, 0];
      q[a] = n[a];
      q[u] = ((2 * i + 1) / N) - 1;
      q[v] = ((2 * j + 1) / N) - 1;
      if (signature(q) === sig) {
        sx += q[u];
        sy += q[v];
        cnt++;
      }
    }
  }
  if (cnt === 0) throw new Error(`no sticker of shape ${sig} on face ${face}`);
  const c: [number, number, number] = [0, 0, 0];
  c[a] = n[a];
  c[u] = sx / cnt;
  c[v] = sy / cnt;
  return c;
}

const centreCache = new Map<string, Vec3>();
const centreOf = (shape: number, face: (typeof FACES)[number]): Vec3 => {
  const key = `${shape}:${face}`;
  let c = centreCache.get(key);
  if (!c) centreCache.set(key, (c = stickerCentre(shape, face)));
  return c;
};

const STICKERS = model.pieces.flatMap((p) => {
  const shape = model.shapes[p.shape];
  return p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: FACE_IDS.indexOf(s.color),
    centre: centreOf(p.shape, shape.stickerFaces[k]),
    normal: FACE_NORMAL[shape.stickerFaces[k]],
  }));
});

/** World matrix of a piece without the engine's per-state cache (orientation . home). */
const pose = (state: DreidelState, i: number): Mat3 => mat3Mul(model.table.get(state.orient[i]), model.pieces[i].home);

export const adapter: EngineAdapter<DreidelState> = {
  id: 'limcube-3x3-dreidel',
  title: 'LimCube 3x3 Dreidel',
  app: 'dreidel',
  colours: [...FACE_IDS],
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => DreidelState.solved(model),
  apply(state, token) {
    const step = BY_TOKEN.get(token)!;
    // The engine caches world sample points per piece (hundreds of KB a state). Probe on a throwaway clone and hand
    // back a state with no caches, so the harness can keep tens of thousands of representatives.
    const probe = state.clone();
    if (!probe.turnCheck(step.turn).ok) return null;
    probe.apply(turnFor(step.turn, step.dir, step.degrees));
    return new DreidelState(model, probe.orient);
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = pose(state, s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turnVec(r, s.normal) };
    });
  },
  notes: [
    'tokens: layer quarter turns R L U D F B M E S and corner 60-degree steps; half turns and 120/180 corner turns are products',
    'blocking: DreidelState.turnCheck (a piece across the cut)',
    'no tangents: the centre squares are 4-fold symmetric, every other cell is distinguished by its stickers',
    'the hidden core is a piece without stickers and never moves',
  ],
};
