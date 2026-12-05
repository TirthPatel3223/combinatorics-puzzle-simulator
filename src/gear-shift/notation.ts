/**
 * Move notation for Gear Shift.
 *
 * Targets:
 *   - `U, D, F, B, L, R`: pull apart along the face's axis, spin that face's 4 corners by `amount`
 *     tooth steps (+45° per large corner, −72° per small corner), then push back together.
 *   - `G`: coupled spin of all 8 corners simultaneously while closed (equivalent to `U D`, `F B`, or `R L`).
 *
 * Every move has order lcm(8, 5) = 40, so amounts reduce modulo 40 into [-19, 20].
 * Useful classic macros: `U5` shifts only the 2 large corners (small gears complete 1 full turn);
 * `U8` shifts only the 2 small corners (large gears complete 1 full turn).
 */

import type { Face } from './geometry';

export type MoveTarget = Face | 'G';

export interface Move {
  readonly target: MoveTarget;
  /** Non-zero tooth steps in [-19, 20] (mod 40). */
  readonly amount: number;
}

export const ORDER = 40;

const VALID_TARGETS = new Set<string>(['U', 'D', 'F', 'B', 'L', 'R', 'G']);

/** Reduce integer tooth steps mod 40 into [-19, 20]. Returns 0 if identity. */
export function normalizeAmount(n: number): number {
  const m = ((Math.trunc(n) % ORDER) + ORDER) % ORDER;
  return m > 20 ? m - ORDER : m;
}

export function invertMove(m: Move): Move {
  const amt = normalizeAmount(-m.amount);
  return { target: m.target, amount: amt === 0 ? 20 : amt };
}

export function formatMove(m: Move): string {
  const a = normalizeAmount(m.amount);
  if (a === 1) return m.target;
  if (a === -1) return `${m.target}'`;
  if (a > 0) return `${m.target}${a}`;
  return `${m.target}${-a}'`;
}

export function formatSequence(moves: readonly Move[]): string {
  return moves.map(formatMove).join(' ');
}

export type ParseResult = { ok: true; moves: Move[] } | { ok: false; error: string };

export function parseAlgorithm(input: string): ParseResult {
  const s = input.replace(/[’′`]/g, "'").trim();
  if (!s) return { ok: true, moves: [] };

  let pos = 0;
  const skipWs = () => {
    while (pos < s.length && /[\s,;]/.test(s[pos]!)) pos++;
  };

  const parseSeq = (inGroup: boolean): ParseResult => {
    const out: Move[] = [];
    for (;;) {
      skipWs();
      if (pos >= s.length) {
        if (inGroup) return { ok: false, error: 'Unclosed "(" in algorithm.' };
        return { ok: true, moves: out };
      }
      if (s[pos] === ')') {
        if (!inGroup) return { ok: false, error: 'Unexpected ")".' };
        pos++;
        return { ok: true, moves: out };
      }
      if (s[pos] === '(') {
        pos++;
        const inner = parseSeq(true);
        if (!inner.ok) return inner;
        let reps = 1;
        const m = /^\d+/.exec(s.slice(pos));
        if (m) {
          reps = Number.parseInt(m[0], 10);
          pos += m[0].length;
        }
        if (reps > 64) return { ok: false, error: `Repeat count ${reps} is too large (max 64).` };
        for (let i = 0; i < reps; i++) out.push(...inner.moves);
        continue;
      }
      const ch = s[pos]!.toUpperCase();
      if (!VALID_TARGETS.has(ch)) {
        return { ok: false, error: `Unknown move near “${s.slice(pos, pos + 6)}”. Use U D F B L R or G.` };
      }
      pos++;
      let count = 1;
      const numMatch = /^\d+/.exec(s.slice(pos));
      if (numMatch) {
        count = Number.parseInt(numMatch[0], 10);
        pos += numMatch[0].length;
        if (!Number.isFinite(count) || count === 0) {
          return { ok: false, error: `Invalid turn count after ${ch}.` };
        }
      }
      let prime = false;
      if (s[pos] === "'") {
        prime = true;
        pos++;
      }
      const amount = normalizeAmount(prime ? -count : count);
      if (amount !== 0) out.push({ target: ch as MoveTarget, amount });
    }
  };

  return parseSeq(false);
}
