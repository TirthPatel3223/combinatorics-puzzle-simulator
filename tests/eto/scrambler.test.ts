import { describe, expect, it } from 'vitest';
import { EtoScrambler, type ScrambleRequest, type ScrambleWorkerLike } from '../../src/eto/scrambler';

describe('Edge Turning Octahedron: scrambler', () => {
  class Stand implements ScrambleWorkerLike {
    onmessage: ScrambleWorkerLike['onmessage'] = null;
    onerror: ScrambleWorkerLike['onerror'] = null;
    onmessageerror: ScrambleWorkerLike['onmessageerror'] = null;
    asked: ScrambleRequest[] = [];
    ended = false;
    postMessage(m: ScrambleRequest) { this.asked.push(m); }
    terminate() { this.ended = true; }
    answer(label: string) {
      this.onmessage!({ data: { id: this.asked.at(-1)!.id, turns: [{ grip: 0, angle: 1, label }] } } as MessageEvent);
    }
  }

  it('prepares one ahead and hands it out at once', () => {
    const w = new Stand();
    const s = new EtoScrambler(() => w);
    const got: string[] = [];
    expect(w.asked).toHaveLength(1);
    w.answer('a');
    s.request((t) => got.push(t[0].label));
    expect(got).toEqual(['a']);
    expect(w.asked).toHaveLength(2);
    // Nothing ready yet: the next one is handed over when it comes, unless it was called off.
    s.request((t) => got.push(t[0].label));
    w.answer('b');
    expect(got).toEqual(['a', 'b']);
    s.request((t) => got.push(t[0].label));
    s.cancel();
    w.answer('c');
    expect(got).toEqual(['a', 'b']);
  });

  it('builds the scramble itself when the worker fails or there is none', () => {
    const w = new Stand();
    const lengths: number[] = [];
    const s = new EtoScrambler(() => w, () => [{ grip: 0, angle: 1, label: 'own' }]);
    s.request((t) => lengths.push(t.length));
    w.onerror!({} as ErrorEvent);
    expect([w.ended, lengths]).toEqual([true, [1]]);
    s.request((t) => lengths.push(t.length));
    expect(lengths).toEqual([1, 1]);
    // And what it builds by itself is a real scramble.
    new EtoScrambler(() => null).request((t) => lengths.push(t.length));
    expect(lengths).toHaveLength(3);
    expect(lengths[2]).toBeGreaterThan(100);
  }, 120_000);
});
