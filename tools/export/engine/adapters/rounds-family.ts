/**
 * The puzzles of src/rounds: flat circle puzzles (2-Circle, Geraniums, Arecibos, printed rings, Eliac, Hex Shaper,
 * Bauhinium, Curvystar, Hungarian Rings), the Screw-Enigma on its thread, and the three that are not flat (Seven Star UFO,
 * Snow Mystery, Super Star). One engine: every piece has a pose (a rotation with a shift), a grip turns the pieces whose
 * middles it holds, and on a puzzle that `blocks` a circle is stuck while a piece lies across its rim.
 *
 * Tokens, as a click makes them (app.ts `stepsFor`):
 *   `L` / `L'`   one plain turn of the grip clockwise / anticlockwise, on a puzzle that never blocks; on one that blocks and
 *                has `strides`, the first of its strides (so many plain turns at once, the panel's usual click).
 *   `L+` / `L-`  on a puzzle that blocks: on to where another circle that shares pieces comes free (`stops(...)[0]`, one
 *                plain turn if there is no such place). The number of turns depends on the state.
 *   A turn is refused when a piece lies across the rim (`canTurn`) or it would run off the thread (`inThread`).
 *
 * Stickers: one per piece (the housings, which are no pieces, are left out): its middle, and two directions that it
 * carries, so that a piece turned in place shows. A piece whose middle lies on the axis of a grip is only ever turned in
 * place by that grip; how many of those turns the puzzle's own solved test cannot tell apart is tried on the solved puzzle
 * (that piece alone turned, `spec.solved`), and its tangent is folded by that number.
 *
 * Colours: the piece's kind with its `color` and printed `marks`, where the engine's pieces have them. Where a piece is
 * painted in another way (UFO, Snow Mystery, Super Star, Screw-Enigma) every piece gets a colour of its own: pieces that
 * look alike then make the count of visible states an upper bound.
 *
 * The directions are fixed in space for the solved puzzle, so turning the whole puzzle over does not take the solved frames
 * into themselves: the census finds one goal, which is right for a puzzle that lies in a frame and a lower bound on the
 * number of goals for the three that are not flat.
 */
import { ROUNDS } from '../../../../src/rounds/ids';
import type { Part, Spec } from '../../../../src/rounds/spec';
import { specOf } from '../../../../src/rounds/specs';
import { Model, State, cycleOf, place } from '../../../../src/rounds/state';
import { type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

interface Home {
  readonly part: number;
  readonly colour: number;
  readonly normal: Vec3;
  readonly tangent: Vec3;
  /** The tangent's angle is taken this many times (1: as it is). */
  readonly fold: number;
}

type Play = { readonly grip: number; readonly cw: boolean; readonly kind: 'plain' | 'stride' | 'stop' };

/** A function of the normal alone: two unit vectors that span the sticker's plane. */
function planeOf(n: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
}
function foldTangent(n: Vec3, t: Vec3, m: number): Vec3 {
  if (m === 1) return t;
  const [u, w] = planeOf(n);
  const phi = m * Math.atan2(dot(t, w), dot(t, u));
  return add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi)));
}
const across = (n: Vec3, v: Vec3): Vec3 | null => {
  const t = sub(v, scale(n, dot(v, n)));
  return length(t) < 1e-6 ? null : normalize(t);
};

class Puzzle {
  readonly spec: Spec;
  readonly model: Model;
  readonly colours: string[] = [];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  private readonly plays = new Map<string, Play>();
  private readonly homes: Home[] = [];
  private readonly known = new Map<number, StickerFrame>();

  constructor(readonly id: string) {
    const spec = (this.spec = specOf(id as never));
    const model = (this.model = new Model(spec));
    const token = (name: string, inverse: string, play: Play) => {
      if (this.plays.has(name)) throw new Error(`${id}: two tokens are called ${name}`);
      this.plays.set(name, play);
      this.tokens.push(name);
      this.inverse[name] = inverse;
    };
    spec.grips.forEach((g, grip) => {
      const both = cycleOf(g) > 2 || !!g.rise || !!spec.blocks;
      if (!spec.blocks || spec.strides) {
        const kind = spec.blocks ? 'stride' : 'plain';
        if (both) {
          token(g.name, `${g.name}'`, { grip, cw: true, kind });
          token(`${g.name}'`, g.name, { grip, cw: false, kind });
        } else token(g.name, g.name, { grip, cw: true, kind });
      }
      if (spec.blocks) {
        token(`${g.name}+`, `${g.name}-`, { grip, cw: true, kind: 'stop' });
        token(`${g.name}-`, `${g.name}+`, { grip, cw: false, kind: 'stop' });
      }
    });

    const flat = spec.grips.every((g) => Math.abs(g.axis[1]) > 1 - 1e-9);
    const colour = (name: string): number => {
      let i = this.colours.indexOf(name);
      if (i < 0) i = this.colours.push(name) - 1;
      return i;
    };
    const home = State.solved(model);
    let [own, folded] = [0, 0];
    spec.parts.forEach((part, index) => {
      if (part.housing) return;
      const painted = part as Part & { readonly color?: number; readonly marks?: unknown };
      const name = typeof painted.color === 'number' ? `${part.kind}:${painted.color}${painted.marks ? `:${JSON.stringify(painted.marks)}` : ''}` : `piece ${index}`;
      if (typeof painted.color !== 'number') own++;
      // on the axis of a grip that holds it: it only ever turns in place there
      const hub = spec.grips.findIndex((g) => g.holds(part.center) && length(cross(sub(part.center, g.at), g.axis)) < 1e-6);
      let normal: Vec3 = flat || length(part.center) < 1e-6 ? [0, 1, 0] : normalize(part.center);
      let fold = 1;
      if (hub >= 0) {
        const g = spec.grips[hub];
        normal = normalize(g.axis);
        if (!g.rise) {
          const cycle = cycleOf(g);
          let same = cycle;
          for (let k = 1; k < cycle; k++) {
            if (cycle % k) continue;
            const tried = home.clone();
            (tried as unknown as { at: Int32Array }).at[index] = model.poses.mul(home.step(hub, k).pose, home.poseId(index));
            if (spec.solved(tried)) {
              same = k;
              break;
            }
          }
          fold = cycle / same;
          if (fold > 1) folded++;
        }
      }
      const tangent = across(normal, [1, 0, 0]) ?? across(normal, [0, 0, 1])!;
      this.homes.push({ part: index, colour: colour(name), normal, tangent, fold });
    });

    this.notes.push(
      `${spec.name} (${spec.kind}): ${this.homes.length} pieces, ${spec.grips.length} grips (${spec.grips.map((g) => `${g.name} ${g.degrees} deg`).join(', ')})`,
      spec.blocks
        ? `blocks: a circle is stuck while a piece lies across its rim; + / - go on to where another circle comes free${spec.strides ? `, the plain tokens make ${spec.strides[0]} plain turns` : ''}`
        : spec.grips.some((g) => g.rise) ? 'on a thread: a turn that would run a piece off its thread is refused' : 'never blocked',
      `one sticker per piece with two directions it carries${folded ? `; ${folded} pieces on the axis of a grip have their tangent folded by what the solved test cannot tell apart` : ''}`,
      ...(own ? [`${own} pieces carry no plain colour in the engine and get a colour of their own: look-alike pieces make the visible count an upper bound`] : []),
      flat ? 'a flat puzzle in a frame: one goal' : 'not flat: the frames are not laid out for turning the whole puzzle over, so the goals found are a lower bound',
    );
  }

  solved(): State {
    return State.solved(this.model);
  }

  apply(state: State, token: string): State | null {
    const play = this.plays.get(token)!;
    const { spec } = this;
    if (spec.blocks && !state.canTurn(play.grip)) return null;
    const steps = play.kind === 'stride' ? spec.strides![0] : play.kind === 'stop' ? (state.stops(play.grip, play.cw)[0] ?? 1) : 1;
    const signed = (play.cw ? 1 : -1) * steps;
    if (!state.inThread(play.grip, signed)) return null;
    const next = state.clone();
    if (play.kind === 'stride' && spec.blocks) {
      // a stride is so many plain turns: none of them may be stuck on the way
      const one = next.step(play.grip, play.cw ? 1 : -1);
      for (let k = 0; k < steps; k++) next.apply(one);
      return next;
    }
    next.apply(next.step(play.grip, signed));
    return next;
  }

  stickers(state: State): StickerFrame[] {
    const parts = this.spec.parts.length;
    return this.homes.map((h) => {
      const pose = state.poseId(h.part);
      const key = pose * parts + h.part;
      let frame = this.known.get(key);
      if (!frame) {
        const q = this.model.poses.get(pose);
        const normal = mat3Vec(q.m, h.normal);
        frame = { key: `${h.part}`, colour: h.colour, centre: place(q, this.spec.parts[h.part].center), normal, tangent: foldTangent(normal, mat3Vec(q.m, h.tangent), h.fold), part: this.spec.parts[h.part].kind };
        this.known.set(key, frame);
      }
      return frame;
    });
  }
}

const built = new Map<string, Puzzle>();
function puzzleOf(id: string): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id)));
  return p;
}

function adapterOf(id: string, title: string): EngineAdapter<State> {
  return {
    id,
    title,
    app: 'rounds',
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

export const adapters: EngineAdapter<State>[] = ROUNDS.map((e) => adapterOf(e.id, e.title));
