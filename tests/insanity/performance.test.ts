import { describe, expect, it } from 'vitest';
import { AXIS_ORDER, OVERLAP_TOL, SWEEP_STEP_DEG } from '../../src/insanity/config';
import { AXIS_NORMALS } from '../../src/insanity/geometry';
import { rotation } from '../../src/insanity/orient';
import { INSANITY_PIECES } from '../../src/insanity/pieces';
import { generateScramble } from '../../src/insanity/scramble';
import {
  ScramblePrefetcher,
  type ScrambleRequest,
  type ScrambleResponse,
  type ScrambleWorkerLike,
} from '../../src/insanity/scrambler';
import { InsanityState, type Partition } from '../../src/insanity/state';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

const RAD = Math.PI / 180;

/** The straightforward collision sweep (every pair, every step), used as the reference. */
function bruteForceSweep(st: InsanityState, axis: keyof typeof AXIS_NORMALS, angle: number, part: Partition): number[] {
  const a = AXIS_NORMALS[axis];
  const steps = Math.max(1, Math.ceil(Math.abs(angle) / (SWEEP_STEP_DEG * RAD)));
  const hits = new Set<number>();
  for (let k = 1; k <= steps; k++) {
    const q = rotation(a, (angle * k) / steps);
    for (const m of part.moving) {
      const mc = mat3Vec(q, st.centroid(m));
      const mr = INSANITY_PIECES[m].radius;
      const mToWorld = mat3Mul(q, st.matrix(m));
      for (const s of part.stationary) {
        const sc = st.centroid(s);
        const sr = INSANITY_PIECES[s].radius;
        const d2 = (mc[0] - sc[0]) ** 2 + (mc[1] - sc[1]) ** 2 + (mc[2] - sc[2]) ** 2;
        if (d2 > (mr + sr) * (mr + sr)) continue;
        const toS: Mat3 = mat3Mul(mat3Transpose(st.matrix(s)), mToWorld);
        const planes = INSANITY_PIECES[s].poly.planes;
        const inside = INSANITY_PIECES[m].samples.some((smp) => {
          const p = mat3Vec(toS, smp);
          return planes.every((pl) => p[0] * pl.n[0] + p[1] * pl.n[1] + p[2] * pl.n[2] - pl.d < -OVERLAP_TOL);
        });
        if (inside) hits.add(m);
      }
    }
  }
  return [...hits];
}

describe('Insanity engine performance work stays exact', () => {
  it('collision sweep with the height pre-pass equals the brute-force sweep', () => {
    // Includes turns of axes that are straddled (so real collisions occur) as well as free ones.
    let withHits = 0;
    let checked = 0;
    for (const seed of [11, 23, 37]) {
      const st = generateScramble(8 + (seed % 5), seed).state;
      const internal = st as unknown as {
        sweepCollisions(axis: string, angle: number, part: Partition): number[];
      };
      for (const ax of AXIS_ORDER) {
        const part = st.partition(ax);
        for (const deg of [83, 139, 221, -83, -277]) {
          const fast = internal.sweepCollisions(ax, deg * RAD, part);
          const slow = bruteForceSweep(st, ax, deg * RAD, part);
          expect(fast, `seed ${seed} ${ax} ${deg}°`).toEqual(slow);
          checked++;
          if (slow.length > 0) withHits++;
        }
      }
    }
    expect(checked).toBe(90);
    expect(withHits).toBeGreaterThan(0); // the comparison really exercised collisions
  }, 60000);

  it('computes each stop table once per state and recomputes after a turn', () => {
    const st = InsanityState.solved();
    const first = st.stops('U', 1);
    expect(st.stops('U', 1)).toBe(first); // served from the cache
    expect(first.length).toBe(4);

    const turn = first[0];
    st.apply({ axis: 'U', angle: turn.angle }, false);
    const after = st.stops('U', 1);
    expect(after).not.toBe(first); // the cache was cleared by the turn
    expect(after.length).toBeGreaterThan(0);

    // A clone does not inherit the cache: it is its own state and must agree with the original.
    const copy = st.clone();
    expect(copy.stops('U', 1)).not.toBe(after);
    expect(copy.stops('U', 1).map((s) => s.absDeg)).toEqual(after.map((s) => s.absDeg));
  });

  it('builds a scramble well inside a second', () => {
    const t0 = performance.now();
    const scr = generateScramble(14, 2024);
    const ms = performance.now() - t0;
    expect(scr.turns.length - scr.mixed).toBeGreaterThanOrEqual(14);
    // About 0.15 s on a laptop; it was about 1.8 s before the collision sweep was made cheap.
    expect(ms).toBeLessThan(800);
  }, 15000);
});

class FakeWorker implements ScrambleWorkerLike {
  onmessage: ((e: MessageEvent<ScrambleResponse>) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessageerror: ((e: unknown) => void) | null = null;
  readonly posted: ScrambleRequest[] = [];
  terminated = false;
  postMessage(msg: ScrambleRequest): void {
    this.posted.push(msg);
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(id: number, text: string): void {
    this.onmessage?.({ data: { id, turns: [], text } } as unknown as MessageEvent<ScrambleResponse>);
  }
}

describe('ScramblePrefetcher', () => {
  it('prepares one scramble ahead, hands it over at once, then prepares the next', () => {
    const w = new FakeWorker();
    const p = new ScramblePrefetcher(22, () => w);
    expect(w.posted.length).toBe(1);
    expect(w.posted[0].length).toBe(22);
    expect(p.isReady).toBe(false);

    w.reply(w.posted[0].id, 'first');
    expect(p.isReady).toBe(true);

    const got: string[] = [];
    p.request((r) => got.push(r.text));
    expect(got).toEqual(['first']); // synchronous: no waiting for the worker
    expect(p.isReady).toBe(false);
    expect(w.posted.length).toBe(2); // the next one is already being prepared
  });

  it('answers a request made before the first scramble is ready once the worker replies', () => {
    const w = new FakeWorker();
    const p = new ScramblePrefetcher(22, () => w);
    const got: string[] = [];
    p.request((r) => got.push(r.text));
    expect(got).toEqual([]);
    w.reply(w.posted[0].id, 'late');
    expect(got).toEqual(['late']);
    expect(w.posted.length).toBe(2);
  });

  it('ignores a reply for a request it no longer expects', () => {
    const w = new FakeWorker();
    const p = new ScramblePrefetcher(22, () => w);
    w.reply(999, 'stray');
    expect(p.isReady).toBe(false);
  });

  it('builds scrambles on the calling thread when there is no worker or it fails', () => {
    const none = new ScramblePrefetcher(6, () => null);
    let got: { turns: unknown[]; mixed: number; text: string } | null = null;
    none.request((r) => (got = r));
    expect(got!.turns.length - got!.mixed).toBeGreaterThanOrEqual(6);

    const throwing = new ScramblePrefetcher(6, () => {
      throw new Error('no workers here');
    });
    got = null;
    throwing.request((r) => (got = r));
    expect(got!.turns.length - got!.mixed).toBeGreaterThanOrEqual(6);

    const w = new FakeWorker();
    const dying = new ScramblePrefetcher(6, () => w);
    got = null;
    dying.request((r) => (got = r)); // waiting on the worker...
    w.onerror?.(new Error('worker crashed')); // ...which dies
    expect(got!.turns.length - got!.mixed).toBeGreaterThanOrEqual(6);
    expect(w.terminated).toBe(true);
    got = null;
    dying.request((r) => (got = r)); // later requests also fall back
    expect(got!.turns.length - got!.mixed).toBeGreaterThanOrEqual(6);
  });
});
