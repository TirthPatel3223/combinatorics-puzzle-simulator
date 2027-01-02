/**
 * The contract between one puzzle app and the generic engine exporter (harness.ts), format puzzle-engine/1,
 * read by the solving pipeline (Cube_Solving_Pipeline, core/engine_io.py).
 *
 * An adapter only *plays* the app's own engine: it never re-implements a rule. The harness turns what the
 * adapter reports into permutations of sticker positions and a graph of the puzzle's shapes.
 *
 * Rules every adapter must follow (the harness checks what it can):
 *   1. `solved()` returns a fresh solved state; `apply(s, token)` returns a NEW state (s unchanged), or null when the
 *      engine blocks that turn in state s. Use the engine's own turn / legality functions, never your own.
 *   2. `tokens` are the moves a person can make, each one primitive step (a quarter turn, the next jumbling stop,
 *      a 60° step ...), clockwise and anticlockwise both listed. `inverse[token]` is the token that undoes it.
 *      A half turn that is its own inverse maps to itself.
 *   3. `stickers(s)` lists EVERY visible sticker once, in world coordinates of state s:
 *        key     stable identity of the physical sticker (e.g. `${pieceId}:${stickerIndex}`), the same in every state;
 *        colour  index into `colours`;
 *        centre  a point that moves rigidly with the sticker (its centroid);
 *        normal  its outward unit normal;
 *        tangent OPTIONAL unit vector in the sticker plane that moves with the sticker. Give it only when turning the
 *                sticker about its own normal is visible (a gear's teeth, a printed arrow) or changes what moves are
 *                legal later; otherwise leave it out (a plain square centre turned 90° looks the same).
 *      Whole-puzzle rotations are NOT moves: if the app has no fixed core, report stickers as the app stores them.
 *   4. Hidden state: if the engine keeps something no sticker shows (a gear's phase, a core orientation) and it
 *      changes what happens later, expose it as an extra pseudo-sticker (a key, a colour, a frame that moves with it).
 *   5. No DOM, no three.js, no rendering imports: only the app's state / geometry / pieces / notation modules.
 */
import type { Vec3 } from '../../../src/puzzle/vec';

export interface StickerFrame {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
  /**
   * OPTIONAL, read in the solved state only: what the app itself calls the sort of piece this sticker is on ("corner", "edge",
   * "centre", "wing", "petal", "tip", "gear", "circle" ...), if its code says so. Never made up by the adapter. The export keeps
   * it beside the sticker's key, and the solving pipeline uses it to name the sets of pieces it finds.
   */
  readonly part?: string;
}

export interface EngineAdapter<S> {
  /** File-system friendly id, e.g. 'megaminx'. */
  readonly id: string;
  readonly title: string;
  /** Which app folder (src/<app>) it plays. */
  readonly app: string;
  /** Colour names, indexed by StickerFrame.colour. */
  readonly colours: readonly string[];
  readonly tokens: readonly string[];
  readonly inverse: Readonly<Record<string, string>>;
  solved(): S;
  apply(state: S, token: string): S | null;
  stickers(state: S): StickerFrame[];
  /**
   * Optional: positions are matched by rounding frames to this many decimals (default 4). Lower it if the engine's
   * floating point drifts after long walks; the harness reports a drift finding when two frames nearly coincide.
   */
  readonly decimals?: number;
  /** Optional notes for the export header (what was modelled, what was left out). */
  readonly notes?: readonly string[];
}

export type AnyAdapter = EngineAdapter<unknown>;
