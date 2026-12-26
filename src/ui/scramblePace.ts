/**
 * Every scramble is played within the same time, however long it is and however quick a puzzle's own turns are.
 *
 * The scramble box tells how many of the listed moves are still to be played, and the animation loop of a
 * puzzle calls `pace.run(animator, now)` instead of `animator.update(now)`. A scramble that is short enough
 * plays at its own speed. For a longer one the animator's clock runs faster, just enough to be done in time;
 * when a turn is shorter than a frame, the animator is updated several times in one frame. No move is left out.
 */

/** From the first move of a scramble to its last one, ms. With the time to find the scramble this stays under 6 s. */
export const SCRAMBLE_PLAY_MS = 4800;
/** Until a turn has been seen, it is taken to last this long on the animator's own clock, ms. */
const FIRST_GUESS_MS = 160;
/** How many times an animator may be updated in one frame, and how long that may take, before the frame is drawn, ms. */
const MAX_UPDATES = 4000;
const MAX_WORK_MS = 60;

export interface Paced {
  update(now: number): unknown;
  readonly busy?: boolean;
}

export class ScramblePace {
  private total = 0;
  private played = 0;
  /** When the scramble has to be done; null until its first turn starts. */
  private due: number | null = null;
  /** How far the animator's clock is ahead of the real one, ms. */
  private ahead = 0;
  /** What the clock has run since the scramble started, ms. */
  private ran = 0;
  private last: number | null = null;

  constructor(private readonly clock: () => number = () => performance.now()) {}

  /** A scramble of `total` moves is listed, `played` of them played. None: total 0. */
  begin(total: number, played = 0): void {
    this.total = total;
    this.played = played;
    this.due = null;
    this.ran = 0;
  }

  /** So many of the listed moves have been played. */
  at(played: number): void {
    this.played = played;
  }

  private get left(): number {
    return this.total - this.played;
  }

  /** Moves `animator` on to the time of this frame. Returns its clock, which a loop needs if it asks the animator for more. */
  run(animator: Paced, now: number): number {
    const passed = this.last === null ? 0 : Math.max(0, now - this.last);
    this.last = now;
    if (this.left <= 0 || animator.busy === false) {
      this.due = null;
      animator.update(now + this.ahead);
      return now + this.ahead;
    }
    this.due ??= now + SCRAMBLE_PLAY_MS;
    const turn = this.played ? this.ran / this.played : FIRST_GUESS_MS;
    // This frame's share of what is left. After the due time that is all of it.
    const rest = this.due - now;
    const run = rest <= 0 ? Infinity : Math.max(passed, this.left * turn * Math.min(1, passed / rest));
    const step = Math.max(8, Math.min(turn, FIRST_GUESS_MS) / 2);
    const from = this.clock();
    let done = 0;
    for (let i = 0; i < MAX_UPDATES && this.left > 0 && (animator.busy ?? true); i++) {
      const part = Math.min(step, run - done);
      done += part;
      this.ran += part;
      this.ahead += part - (i ? 0 : passed);
      animator.update(now + this.ahead);
      if (done >= run || (i % 8 === 7 && this.clock() - from > MAX_WORK_MS)) break;
    }
    return now + this.ahead;
  }
}

/** The one of this page: there is one scramble box and one puzzle. */
export const pace = new ScramblePace();
