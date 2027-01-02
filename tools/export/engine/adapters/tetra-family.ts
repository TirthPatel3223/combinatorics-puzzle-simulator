/**
 * Every tetrahedron of src/tetra (TETRA_IDS): the Pyraminxes of all makers and sizes, the Trefoils, the Vulcano, the Duomo,
 * the Carnation, the Platypus, the Gear Pyraminx, Lee's Pyraminx II and the jumbling Star and More Madness Pyraminxes.
 *
 * Played with the app's own engine and nothing else: a state is `TetraState` (one interned rotation for every piece), a turn
 * is what a click makes (app.ts), and it is blocked exactly when `TetraState.apply` says so (a piece lies across the cut).
 *
 * Tokens:
 *   `U` / `U'`   one step of the grip, clockwise / anticlockwise (`stepTurn`; a grip of two steps is one token). Also on the
 *                grips that jumble: the app's panel has a switch between whole steps and stops.
 *   `U+` / `U-`  only on a grip that jumbles: to the next stop clockwise / anticlockwise (`stops(...)[0]`), the first angle
 *                where cuts line up. The angle depends on the state, so the harness splits such a token into several moves.
 *
 * Stickers: one for every colour field of every tile of a piece (`TetraTile.parts`; a tile of the Trefoils can lie across two
 * colours), key `${piece}:${tile}:${part}`. Centre: the engine's own point of that field, carried by the piece's rotation.
 * Normal: the tile's, on flat-cut puzzles; on the round-cut ones the tile is a spot on a curved surface and the engine's
 * normal there comes from finite differences, so the direction from the centre through the spot is used instead (exact for
 * every copy of a piece). Colour: the engine's colour number, with its mark (`RoundDef.markAt`, the printed numbers of the
 * Time Wheel) where the engine's own solved test reads one. The hidden cells inside (past `model.surface`) never block and
 * show nothing: they are left out.
 *
 * Tangent: a piece with a single sticker has nothing else to show how it is turned about that sticker, so it gets a
 * direction in the sticker's plane: the argument of an angular moment of the piece's own points about the line from the
 * centre through the sticker, of the harmonic that is the order of the piece's symmetry about that line. A turn in place
 * that takes the piece into itself so gives the same frame, any other a different one. The order is read off the piece's
 * corners where the cuts are flat, and elsewhere from the puzzle: the rotations of the solid and the plain grips that turn
 * about that line. Pieces with more stickers are fixed by where these are.
 */
import { TETRA_IDS, type TetraId } from '../../../../src/tetra/ids';
import { type TetraModel, type TetraPiece, tetraModel } from '../../../../src/tetra/pieces';
import { TetraState, type TetraTurn } from '../../../../src/tetra/state';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const TAU = 2 * Math.PI;

/** Two directions square to u and to each other, found from u alone. */
export function basisOf(u: Vec3): readonly [Vec3, Vec3] {
  const e: Vec3 = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = normalize(sub(e, scale(u, dot(e, u))));
  return [e1, cross(u, e1)];
}

/**
 * The direction that shows how a set of points is turned about the line u: the argument of sum r^2 e^(i h a) over the points
 * (r their distance from the line, a their angle round it), for the first multiple h of `fold` where that sum does not vanish.
 * Turning the points by an angle t about u turns the result by h t. Null for points that lie round the line evenly.
 */
export function momentDirection(points: readonly Vec3[], u: Vec3, fold: number): Vec3 | null {
  const [e1, e2] = basisOf(u);
  let total = 0;
  const polar = points.map((p) => {
    const [x, y] = [dot(p, e1), dot(p, e2)];
    total += x * x + y * y;
    return [x * x + y * y, Math.atan2(y, x)] as const;
  });
  if (total < 1e-12) return null;
  for (let h = fold; h <= 4 * fold; h += fold) {
    let [re, im] = [0, 0];
    for (const [rr, a] of polar) {
      re += rr * Math.cos(h * a);
      im += rr * Math.sin(h * a);
    }
    if (Math.hypot(re, im) > 1e-4 * total) {
      const t = Math.atan2(im, re);
      return add(scale(e1, Math.cos(t)), scale(e2, Math.sin(t)));
    }
  }
  return null;
}

/** The largest m for which a turn by 360/m degrees about the line u takes the points into themselves. */
export function foldOf(points: readonly Vec3[], u: Vec3, tolerance: number): number {
  const [e1, e2] = basisOf(u);
  for (let m = 12; m > 1; m--) {
    const [c, s] = [Math.cos(TAU / m), Math.sin(TAU / m)];
    const fits = points.every((p) => {
      const [x, y, z] = [dot(p, e1), dot(p, e2), dot(p, u)];
      const q = add(add(scale(e1, c * x - s * y), scale(e2, s * x + c * y)), scale(u, z));
      return points.some((o) => length(sub(o, q)) < tolerance);
    });
    if (fits) return m;
  }
  return 1;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

interface Home {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  /** Null on a round-cut puzzle: the direction from the centre through the sticker. */
  readonly normal: Vec3 | null;
  /** The order of the piece's symmetry about the sticker, for a piece with one sticker. */
  readonly fold: number;
}

class Puzzle {
  readonly model: TetraModel;
  readonly colours: string[] = [];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  private readonly moves = new Map<string, (state: TetraState) => TetraTurn | null>();
  private readonly home: Home[] = [];
  private readonly ofPiece: number[][];
  /** Per piece and orientation: its stickers as the harness wants them. */
  private readonly known: Map<number, StickerFrame[]>[];

  constructor(readonly id: TetraId) {
    const model = (this.model = tetraModel(id));
    const { spec, grips, pieces, surface, k } = model;
    const round = spec.round;

    for (const g of grips) {
      const step = (steps: number) => (state: TetraState) => state.stepTurn(g.index, steps);
      if (g.order === 2) this.token(g.id, g.id, step(1));
      else {
        this.token(g.id, `${g.id}'`, step(1));
        this.token(`${g.id}'`, g.id, step(-1));
      }
      if (g.jumbles) {
        this.token(`${g.id}+`, `${g.id}-`, (state) => state.stops(g.index, 1)[0]?.turn ?? null);
        this.token(`${g.id}-`, `${g.id}+`, (state) => state.stops(g.index, -1)[0]?.turn ?? null);
      }
    }

    // colours: the engine's number, and its mark where the engine's solved test reads one
    const colourOf = new Map<string, number>();
    const colour = (value: number, at: Vec3): number => {
      const mark = round?.markAt ? round.markAt(scale(at, 1 / k)) : null;
      const name = `${value > 255 ? `#${value.toString(16).padStart(6, '0')}` : `colour ${value}`}${mark === null ? '' : ` mark ${mark}`}`;
      if (!colourOf.has(name)) {
        colourOf.set(name, this.colours.length);
        this.colours.push(name);
      }
      return colourOf.get(name)!;
    };

    this.ofPiece = pieces.map(() => []);
    let tangents = 0;
    for (let i = 0; i < surface; i++) {
      const piece = pieces[i];
      const count = piece.stickers.reduce((n, s) => n + s.parts.length, 0);
      piece.stickers.forEach((s, t) => {
        s.parts.forEach((part, q) => {
          const fold = count === 1 ? this.foldFor(piece, part.centre) : 0;
          if (fold) tangents++;
          this.ofPiece[i].push(this.home.length);
          this.home.push({ piece: i, key: `${i}:${t}:${q}`, colour: colour(part.colour, part.centre), centre: part.centre, normal: round ? null : s.normal, fold });
        });
      });
    }
    this.known = pieces.map(() => new Map());

    this.notes.push(
      `${spec.name} (${spec.shape}): ${surface} pieces with stickers, ${this.home.length} stickers; ${pieces.length - surface} hidden cells inside are left out (they never block)`,
      `grips: ${grips.map((g) => `${g.id} ${Math.round(3600 / g.order) / 10} deg${g.jumbles ? ' (jumbles)' : ''}`).join(', ')}`,
      `tokens: one step each way${grips.some((g) => g.jumbles) ? '; + / - on the jumbling grips = to the next stop clockwise / anticlockwise (the angle depends on the state)' : ''}; legality from the engine (TetraState.apply)`,
      round ? 'round cuts: a sticker is the spot of its tile on the surface, its normal the direction from the centre through it' : 'flat cuts: a sticker is the middle of its polygon, with the face normal',
      ...(tangents ? [`${tangents} pieces with a single sticker carry a tangent (an angular moment of the piece about its sticker, folded by the piece's symmetry)`] : []),
      'no fixed core is assumed: stickers are reported as the engine stores them',
    );
  }

  private token(name: string, inverse: string, move: (state: TetraState) => TetraTurn | null): void {
    if (this.moves.has(name)) throw new Error(`${this.id}: two tokens are called ${name}`);
    this.moves.set(name, move);
    this.tokens.push(name);
    this.inverse[name] = inverse;
  }

  /** The order of a piece's symmetry about the line through its one sticker. */
  private foldFor(piece: TetraPiece, centre: Vec3): number {
    const { model } = this;
    const u = normalize(centre);
    if (piece.atom) return foldOf(piece.points, u, 1e-6 * model.k);
    let fold = model.group.filter((g) => length(sub(mat3Vec(g, u), u)) < 1e-6).length;
    for (const g of model.grips) if (!g.jumbles && Math.abs(dot(g.normal, u)) > 1 - 1e-6) fold = lcm(fold, g.order);
    return fold;
  }

  private placed(piece: number, orientation: number, m: Mat3): StickerFrame[] {
    const memo = this.known[piece];
    let out = memo.get(orientation);
    if (!out) {
      const moved = this.ofPiece[piece].some((h) => this.home[h].fold) ? this.model.pieces[piece].points.map((p) => mat3Vec(m, p)) : [];
      out = this.ofPiece[piece].map((h): StickerFrame => {
        const s = this.home[h];
        const centre = mat3Vec(m, s.centre);
        const normal = s.normal ? mat3Vec(m, s.normal) : normalize(centre);
        const tangent = s.fold ? momentDirection(moved, normalize(centre), s.fold) : null;
        return { key: s.key, colour: s.colour, centre, normal, ...(tangent ? { tangent } : {}) };
      });
      memo.set(orientation, out);
    }
    return out;
  }

  solved(): TetraState {
    return TetraState.solved(this.model);
  }

  apply(state: TetraState, token: string): TetraState | null {
    const turn = this.moves.get(token)?.(state);
    if (!turn) return null;
    const next = state.clone();
    return next.apply(turn).ok ? next : null;
  }

  stickers(state: TetraState): StickerFrame[] {
    const out: StickerFrame[] = [];
    for (let i = 0; i < this.model.surface; i++) for (const s of this.placed(i, state.orients[i], state.matrix(i))) out.push(s);
    return out;
  }
}

const built = new Map<string, Puzzle>();
/** The puzzle behind an adapter, made on first use. */
export function puzzleOf(id: TetraId): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id)));
  return p;
}

function adapterOf(id: TetraId): EngineAdapter<TetraState> {
  return {
    id,
    title: id,
    app: 'tetra',
    get colours() {
      return puzzleOf(id).colours;
    },
    get tokens() {
      return puzzleOf(id).tokens;
    },
    get inverse() {
      return puzzleOf(id).inverse;
    },
    get notes() {
      return puzzleOf(id).notes;
    },
    solved: () => puzzleOf(id).solved(),
    apply: (state, token) => puzzleOf(id).apply(state, token),
    stickers: (state) => puzzleOf(id).stickers(state),
  };
}

export const adapters: EngineAdapter<TetraState>[] = TETRA_IDS.map(adapterOf);
