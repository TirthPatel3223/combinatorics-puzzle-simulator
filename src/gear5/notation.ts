/**
 * Move notation for Geared 5×5×5.
 *
 * Outer faces turn ONLY in 180° increments (`U2`, `U2'`, `D2`, `D2'`, `F2`, `F2'`, `B2`, `B2'`,
 * `L2`, `L2'`, `R2`, `R2'`), driving the adjacent inner wing layer at half speed (90° CW or CCW)
 * and flipping its 4 geared wing edges 180° (900° total spin).
 *
 * Order of each face move `X2` is 4 (`X2` ≠ `X2'`, `X4` rotates the inner layer 180° while
 * returning the outer face to home, `X8 = I`).
 */

import type { Face } from './geometry';

export interface Move {
  readonly face: Face;
  /** Number of 180° outer half-turns (nonzero mod 4: -1 = X2', +1 = X2, +2 = X4). */
  readonly steps: number;
}

const FACE_SET = new Set<string>(['U', 'D', 'F', 'B', 'L', 'R']);

export function normalizeSteps(s: number): number {
  const m = ((Math.trunc(s) % 4) + 4) % 4;
  return m === 3 ? -1 : m;
}

export function invertMove(m: Move): Move {
  const s = normalizeSteps(-m.steps);
  return { face: m.face, steps: s === 0 ? 2 : s };
}

export function formatMove(m: Move): string {
  const s = normalizeSteps(m.steps);
  if (s === 1) return `${m.face}2`;
  if (s === -1) return `${m.face}2'`;
  return `${m.face}4`;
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
      if (!FACE_SET.has(ch)) {
        return { ok: false, error: `Unknown move near “${s.slice(pos, pos + 6)}”. Use U2 D2 F2 B2 L2 R2 (or ').` };
      }
      pos++;
      let count = 1;
      let explicitNum = false;
      const numMatch = /^\d+/.exec(s.slice(pos));
      if (numMatch) {
        explicitNum = true;
        count = Number.parseInt(numMatch[0], 10);
        pos += numMatch[0].length;
      }
      let prime = false;
      if (s[pos] === "'") {
        prime = true;
        pos++;
      }
      // Require even quarter-turn count (2, 4, 6...) since 90° outer turns jam the 4:40 gears!
      if (!explicitNum || count % 2 !== 0) {
        return {
          ok: false,
          error: `90° outer turns lock the 4:40 gears — use 180° turns like ${ch}2, ${ch}2' or ${ch}4.`,
        };
      }
      const halfSteps = normalizeSteps((prime ? -1 : 1) * (count / 2));
      if (halfSteps !== 0) out.push({ face: ch as Face, steps: halfSteps });
    }
  };

  return parseSeq(false);
}
