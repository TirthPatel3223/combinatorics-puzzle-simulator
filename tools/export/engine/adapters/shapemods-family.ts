/**
 * Every puzzle of the shape-mods engine (src/shapemods), one adapter each: the Square-1 family in other bodies and with other
 * wedges (mirror, ghost, barrel, Square-2 to Square-8, circles, bricks), the Slim Pyraminx, the Pyramonx, the Container Cube,
 * the Golden Dodecahedron and the rest of its list (SHAPE_MODS).
 *
 * The engine samples its pieces as the assorted engine does (`Piece.spots`, `Model.sidesOf`), so the adapter is the shared
 * `ForkPuzzle` of cubemods-family.ts, given this engine's own functions. See that file for what a sticker, a place and a
 * tangent are. What is different here:
 *
 *   tokens   every grip that is not a line-up grip, one step each way, named as the engine's notation writes it
 *            (`formatTurn`: `U`, `U'`, on the Square-1 family `(1,0)`, `(-1,0)`, `(0,1)`, `(0,-1)` and `/`); a grip of two
 *            steps is one token that undoes itself. A turn is blocked exactly when the engine says so (`State.apply`: a piece
 *            lies across the grip's boundary). The app's buttons for several steps at once, or to the next place where the
 *            slice is free, are runs of these.
 *   home     Line-up grips (`Grip.odd`, small letters): on a ghost or shifted puzzle the solved shape is a position in
 *            mid-turn; the app's scrambles begin with the turns that line the layers up (`Spec.lead`) and never use them
 *            again. Such a grip may be turned any number of times, so with it the puzzle has no end of states. As for the
 *            grid mods (gridmods-family.ts): where a puzzle has such grips, home is the engine's solved state after its
 *            whole lead and the line-up grips are no tokens; the solved shape is reached from home by undoing the lead.
 *   colours  a face of several colours (`Face.parts`) gives one sticker for each colour a piece shows of it; the colour of
 *            a point is the engine's own (`parts.ts colorAt`).
 *   circles  the pieces of a sunken circle lie under their own top and bottom (`bodyOf`).
 *
 * A state keeps its rotations in a table of its own, shared by all states cloned from one solved state: the home state is
 * made once for every puzzle and handed out as clones, so a rotation has one number throughout.
 */
import { SHAPE_MODS } from '../../../../src/shapemods/ids';
import { type Model, bodyOf, modelOf } from '../../../../src/shapemods/model';
import { formatTurn, parseTurns } from '../../../../src/shapemods/notation';
import { colorAt } from '../../../../src/shapemods/parts';
import type { Spec } from '../../../../src/shapemods/spec';
import { specOf } from '../../../../src/shapemods/specs';
import { State, type Turn, stepsOf } from '../../../../src/shapemods/state';
import { gap, normalAt } from '../../../../src/shapemods/surface';
import type { EngineAdapter } from '../adapter';
import { type Kit, type KitModel, type KitSpec, type KitToken, familyOf } from './cubemods-family';

/** The engine's model behind the one the shared adapter sees, and the home state of the puzzle. */
interface Wrapped extends KitModel {
  readonly real: Model;
  readonly home: State;
  /** The lead that was played to get home (empty if none was). */
  readonly led: readonly string[];
}

const wrapped = new Map<string, Wrapped>();

function wrap(spec: Spec): Wrapped {
  let out = wrapped.get(spec.id);
  if (out) return out;
  const real = modelOf(spec);
  const home = State.solved(real);
  const led: string[] = [];
  if (spec.grips.some((g) => g.odd)) {
    for (const name of spec.lead) {
      for (const t of parseTurns(real, name)) if (!home.apply(t)) throw new Error(`${spec.id}: the lead turn ${name} is blocked`);
      led.push(name);
    }
  }
  out = {
    real,
    home,
    led,
    pieces: real.pieces.map((p) => {
      const body = bodyOf(spec, p);
      return { ...p, spots: p.spots.map((s) => ({ ...s, color: colorAt(spec.body[s.face], s.p) })), ...(body === spec.body ? {} : { body }) };
    }),
    colorAt: (p, face) => colorAt(spec.body[face], p),
    sidesOf: (p) => real.sidesOf(p),
  };
  wrapped.set(spec.id, out);
  return out;
}

const SHAPEMODS_KIT: Kit<State, Turn> = {
  app: 'shapemods',
  entries: SHAPE_MODS,
  specOf: (id) => specOf(id) as unknown as KitSpec,
  modelOf: (spec) => wrap(spec as unknown as Spec),
  solved: (model) => (model as Wrapped).home.clone(),
  tokensOf(spec, model): KitToken<Turn>[] {
    const { real } = model as Wrapped;
    const out: KitToken<Turn>[] = [];
    (spec as unknown as Spec).grips.forEach((g, grip) => {
      if (g.odd) return;
      const name = (steps: number) => formatTurn(real, { grip, steps });
      if (stepsOf(g) === 2) out.push({ name: name(1), inverse: name(1), move: { grip, steps: 1 } });
      else {
        out.push({ name: name(1), inverse: name(-1), move: { grip, steps: 1 } });
        out.push({ name: name(-1), inverse: name(1), move: { grip, steps: -1 } });
      }
    });
    return out;
  },
  move(state, turn) {
    const next = state.clone();
    return next.apply(turn) ? next : null;
  },
  pose(state, piece) {
    // The numbers of the interned rotations, in the order of the pieces (`State.key`).
    return { id: Number(state.key().split(',')[piece]), m: state.matrix(piece) };
  },
  gap,
  normalAt,
  tokenNote: 'tokens: every grip but the line-up grips, one step each way, in the notation of the engine (formatTurn); legality from the engine (State.apply)',
};

const family = familyOf(SHAPEMODS_KIT);
export const puzzleOf = family.puzzleOf;

/** What the shared adapter cannot know: how home was reached. */
function withLead(a: EngineAdapter<State>): EngineAdapter<State> {
  return {
    id: a.id,
    title: a.title,
    app: a.app,
    get colours() {
      return a.colours;
    },
    get tokens() {
      return a.tokens;
    },
    get inverse() {
      return a.inverse;
    },
    get notes() {
      const spec = specOf(a.id);
      const { led } = wrap(spec);
      const odd = spec.grips.filter((g) => g.odd);
      return [
        ...(a.notes ?? []),
        led.length
          ? `home is the engine's solved state after its lead ${led.join(' ')} (the layers lined up); the line-up grips ${odd.map((g) => `${g.name} (${Math.round(g.degrees * 100) / 100} deg)`).join(', ')} are no tokens: undo the lead to reach the solved shape`
          : "home is the engine's solved state",
      ];
    },
    solved: a.solved,
    apply: a.apply,
    stickers: a.stickers,
  };
}

export const adapters: EngineAdapter<State>[] = family.adapters.map(withLead);
