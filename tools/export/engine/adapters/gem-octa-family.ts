/**
 * The ten DaYan Gems (src/gem) and the three octahedra of src/octahedra (Dual Octahedron, LanLan 4x4 Octahedron, Hexagram
 * Octahedron): two engines of one making (flat cuts, pieces found as convex cells, one interned rotation per piece).
 *
 * Played with the app's own engine: a turn is what a click makes (app.ts `nextTurn`), blocked exactly when the engine's
 * `apply` says a piece lies across the cut.
 *
 * Tokens:
 *   `U` / `U'`   one step of the grip clockwise / anticlockwise (`stepTurn`; a grip of two steps is one token).
 *   `U+` / `U-`  only on a grip that jumbles: to the next stop clockwise / anticlockwise (`stops(...)[0]`). The angle
 *                depends on the state, so the harness splits such a token into several moves.
 *
 * Stickers: the engine's own polygons, one per outer face of every piece: the middle of the polygon and the face's normal.
 * The hidden cells inside (past `model.surface`) never block and are left out.
 *
 * Tangent, only on a puzzle with a grip that jumbles: a piece with one sticker gets a direction in the sticker's plane, the
 * argument of an angular moment of the piece's corners about the line from the puzzle's middle through the sticker, in the
 * harmonic that is the order of the piece's own symmetry about that line (tetra-family.ts). A turn in place that takes the
 * piece into itself gives the same frame, any other a different one.
 */
import { GEM_IDS } from '../../../../src/gem/specs';
import { gemModel } from '../../../../src/gem/pieces';
import { GemState } from '../../../../src/gem/state';
import { octaModel } from '../../../../src/octahedra/pieces';
import { OCTA_IDS } from '../../../../src/octahedra/spec';
import { OctaState } from '../../../../src/octahedra/state';
import type { ConvexPolyhedron } from '../../../../src/puzzle/polyhedron';
import { type Mat3, type Vec3, mat3Vec, normalize } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';
import { foldOf, momentDirection } from './tetra-family';

/** What the two engines have in common, as far as an adapter reads it. */
interface Turn {
  readonly grip: number;
  readonly angle: number;
  readonly label: string;
}
interface Grip {
  readonly id: string;
  readonly index: number;
  readonly order: number;
  readonly jumbles: boolean;
}
interface Piece {
  readonly atom: ConvexPolyhedron;
  readonly stickers: ReadonlyArray<{ readonly face: number; readonly normal: Vec3; readonly verts: readonly Vec3[] }>;
}
interface Model {
  readonly spec: { readonly name: string; readonly shape: string; readonly faces: ReadonlyArray<{ readonly key: string; readonly color: number }> };
  readonly k: number;
  readonly pieces: readonly Piece[];
  readonly surface: number;
  readonly grips: readonly Grip[];
}
interface State {
  readonly orients: Int32Array;
  clone(): State;
  matrix(piece: number): Mat3;
  stops(grip: number, dir: 1 | -1): ReadonlyArray<{ readonly turn: Turn }>;
  stepTurn(grip: number, steps: number): Turn;
  apply(turn: Turn): { readonly ok: boolean };
}
interface Kit {
  readonly app: string;
  readonly ids: readonly string[];
  model(id: string): Model;
  solved(model: Model): State;
}

const KITS: readonly Kit[] = [
  { app: 'gem', ids: GEM_IDS, model: (id) => gemModel(id as never) as unknown as Model, solved: (m) => GemState.solved(m as never) as unknown as State },
  { app: 'octahedra', ids: OCTA_IDS, model: (id) => octaModel(id as never) as unknown as Model, solved: (m) => OctaState.solved(m as never) as unknown as State },
];

interface Home {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly fold: number;
}

class Puzzle {
  readonly model: Model;
  readonly colours: string[] = [];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  private readonly moves = new Map<string, (state: State) => Turn | null>();
  private readonly homes: Home[][] = [];
  private readonly known: Map<number, StickerFrame[]>[];

  constructor(readonly id: string, private readonly kit: Kit) {
    const model = (this.model = kit.model(id));
    const { spec, grips, pieces, surface } = model;
    for (const g of grips) {
      if (g.order === 2) this.token(g.id, g.id, (state) => state.stepTurn(g.index, 1));
      else if (g.order > 2) {
        this.token(g.id, `${g.id}'`, (state) => state.stepTurn(g.index, 1));
        this.token(`${g.id}'`, g.id, (state) => state.stepTurn(g.index, -1));
      }
      if (g.jumbles) {
        this.token(`${g.id}+`, `${g.id}-`, (state) => state.stops(g.index, 1)[0]?.turn ?? null);
        this.token(`${g.id}-`, `${g.id}+`, (state) => state.stops(g.index, -1)[0]?.turn ?? null);
      }
    }
    this.colours.push(...spec.faces.map((f) => `${f.key} #${f.color.toString(16).padStart(6, '0')}`));
    const jumbling = grips.some((g) => g.jumbles);
    let tangents = 0;
    for (let i = 0; i < surface; i++) {
      const piece = pieces[i];
      this.homes.push(piece.stickers.map((s, k): Home => {
        const centre = polygonCentroid(s.verts);
        const fold = jumbling && piece.stickers.length === 1 ? foldOf(piece.atom.vertices, normalize(centre), 1e-6 * model.k) : 0;
        if (fold) tangents++;
        return { key: `${i}:${k}`, colour: s.face, centre, normal: s.normal, fold };
      }));
    }
    this.known = this.homes.map(() => new Map());
    this.notes.push(
      `${spec.name} (${spec.shape}): ${surface} pieces with stickers, ${this.homes.reduce((n, h) => n + h.length, 0)} stickers; ${pieces.length - surface} hidden cells inside are left out (they never block)`,
      `grips: ${grips.map((g) => `${g.id}/${g.order}${g.jumbles ? ' (jumbles)' : ''}`).join(' ')}`,
      `tokens: one step each way${jumbling ? '; + / - on the jumbling grips = to the next stop clockwise / anticlockwise (the angle depends on the state)' : ''}; legality from the engine`,
      ...(tangents ? [`${tangents} pieces with a single sticker carry a tangent (an angular moment of the piece about its sticker, folded by the piece's symmetry)`] : []),
      'no fixed core is assumed: stickers are reported as the engine stores them',
    );
  }

  private token(name: string, inverse: string, move: (state: State) => Turn | null): void {
    if (this.moves.has(name)) throw new Error(`${this.id}: two tokens are called ${name}`);
    this.moves.set(name, move);
    this.tokens.push(name);
    this.inverse[name] = inverse;
  }

  solved(): State {
    return this.kit.solved(this.model);
  }

  apply(state: State, token: string): State | null {
    const turn = this.moves.get(token)?.(state);
    if (!turn) return null;
    const next = state.clone();
    return next.apply(turn).ok ? next : null;
  }

  stickers(state: State): StickerFrame[] {
    const out: StickerFrame[] = [];
    for (let i = 0; i < this.homes.length; i++) {
      const orient = state.orients[i];
      let list = this.known[i].get(orient);
      if (!list) {
        const m = state.matrix(i);
        const turned = this.homes[i].some((h) => h.fold) ? this.model.pieces[i].atom.vertices.map((p) => mat3Vec(m, p)) : [];
        list = this.homes[i].map((h): StickerFrame => {
          const centre = mat3Vec(m, h.centre);
          const tangent = h.fold ? momentDirection(turned, normalize(centre), h.fold) : null;
          return { key: h.key, colour: h.colour, centre, normal: mat3Vec(m, h.normal), ...(tangent ? { tangent } : {}) };
        });
        this.known[i].set(orient, list);
      }
      for (const s of list) out.push(s);
    }
    return out;
  }
}

const built = new Map<string, Puzzle>();
function puzzleOf(id: string, kit: Kit): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id, kit)));
  return p;
}

function adapterOf(id: string, kit: Kit): EngineAdapter<State> {
  return {
    id,
    title: id,
    app: kit.app,
    get colours() {
      return puzzleOf(id, kit).colours;
    },
    get tokens() {
      return puzzleOf(id, kit).tokens;
    },
    get inverse() {
      return puzzleOf(id, kit).inverse;
    },
    get notes() {
      return puzzleOf(id, kit).notes;
    },
    solved: () => puzzleOf(id, kit).solved(),
    apply: (state, token) => puzzleOf(id, kit).apply(state, token),
    stickers: (state) => puzzleOf(id, kit).stickers(state),
  };
}

export const adapters: EngineAdapter<State>[] = KITS.flatMap((kit) => kit.ids.map((id) => adapterOf(id, kit)));
