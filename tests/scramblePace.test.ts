import { describe, expect, it } from 'vitest';
import { SCRAMBLE_PLAY_MS, ScramblePace } from '../src/ui/scramblePace';

/** An animator like those of the puzzles: one turn at a time, and the time left over at its end is lost. */
class Turns {
  queue: number[] = [];
  start: number | null = null;
  done = 0;
  onApplied = () => {};
  get busy() {
    return this.queue.length > 0;
  }
  update(now: number) {
    if (!this.queue.length) return;
    this.start ??= now;
    if (now - this.start < this.queue[0]) return;
    this.queue.shift();
    this.start = null;
    this.done++;
    this.onApplied();
  }
}

/** Plays a scramble at 60 frames a second and tells how long it took, and the most moves ended in one frame. */
function play(moves: number, turnMs: number, frameMs = 1000 / 60) {
  const pace = new ScramblePace(() => 0);
  const animator = new Turns();
  animator.onApplied = () => pace.at(animator.done);
  let now = 5000;
  // Some frames without a scramble, then a scramble that takes a while to be found.
  for (let i = 0; i < 10; i++) pace.run(animator, (now += frameMs));
  pace.begin(moves);
  for (let i = 0; i < 30; i++) pace.run(animator, (now += frameMs));
  animator.queue = Array.from({ length: moves }, () => turnMs);
  const start = now;
  let most = 0;
  while (animator.busy) {
    const before = animator.done;
    pace.run(animator, (now += frameMs));
    most = Math.max(most, animator.done - before);
    if (now - start > 120000) throw new Error('never done');
  }
  return { ms: now - start, most, done: animator.done, pace, animator, now };
}

describe('the pace of scrambles', () => {
  it('leaves a short scramble at its own speed', () => {
    const { ms, done } = play(11, 220);
    expect(done).toBe(11);
    expect(ms).toBeGreaterThan(11 * 220);
    expect(ms).toBeLessThan(11 * 260);
  });

  it.each([
    [25, 260], [60, 300], [100, 120], [400, 300], [1500, 90], [3000, 300],
  ])('plays %i moves of %i ms in the same time, none left out', (moves, turnMs) => {
    const { ms, done, most } = play(moves, turnMs);
    expect(done).toBe(moves);
    expect(ms).toBeLessThan(SCRAMBLE_PLAY_MS + 60);
    expect(ms).toBeGreaterThan(SCRAMBLE_PLAY_MS * 0.8);
    // Evenly, without a leap at the end.
    expect(most).toBeLessThanOrEqual(Math.ceil((moves / SCRAMBLE_PLAY_MS) * 17 * 2) + 1);
  });

  it('is in time on a slow screen too', () => {
    expect(play(300, 200, 120).ms).toBeLessThan(SCRAMBLE_PLAY_MS + 250);
  });

  it('goes back to real time after the scramble', () => {
    const { pace, animator, now } = play(200, 200);
    animator.queue = [300];
    let t = now;
    while (animator.busy) pace.run(animator, (t += 10));
    expect(t - now).toBeGreaterThanOrEqual(300);
    expect(t - now).toBeLessThan(330);
  });
});
