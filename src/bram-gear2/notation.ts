/**
 * Move notation for Bram & Oskar Gear 2×2 and Gear 2×2 Plus.
 *
 * Allowed moves:
 *   - Geared axis (`U`, `D`): 90° quarter turns (`U`, `U'`, `U2`, `D`, `D'`, `D2`, etc.).
 *     Each 90° CW turn of U or D drives the 8-gear equatorial belt 45° (1 slot) and spins all 8 gears!
 *   - Side axes (`R`, `L`, `F`, `B`): 180° half turns (`R2`, `L2`, `F2`, `B2`) so the equatorial gear
 *     track aligns cleanly back onto y = 0.
 *
 * Note: For convenience, plain `R`/`L`/`F`/`B` in UI or typed algorithms are normalized to `R2`/`L2`/`F2`/`B2`
 * unless explicitly rejected as an invalid 90° side turn in strict mode; here `parseAlgorithm` requires
 * even multiples on side faces (e.g. `R2`, `F2`, `L2`, `B2`) so users get clear feedback matching the real puzzle!
 */

import type { Face } from './geometry';

export interface Move {
  readonly face: Face;
  /** Signed quarter-turns: any non-zero integer for U/D; ±2 (180°) for R/L/F/B. */
  readonly amount: number;
}

export function isSideFace(face: Face): face is 'R' | 'L' | 'F' | 'B' {
  return face === 'R' || face === 'L' || face === 'F' || face === 'B';
}

export function invertMove(m: Move): Move {
  if (isSideFace(m.face)) return { face: m.face, amount: 2 };
  return { face: m.face, amount: -m.amount };
}

export function formatMove(m: Move): string {
  if (isSideFace(m.face)) return `${m.face}2`;
  const abs = Math.abs(m.amount);
  const prime = m.amount < 0 ? "'" : '';
  return abs === 1 ? `${m.face}${prime}` : `${m.face}${abs}${prime}`;
}

export function formatSequence(moves: readonly Move[]): string {
  return moves.map(formatMove).join(' ');
}

export type ParseResult = { ok: true; moves: Move[] } | { ok: false; error: string };

const FACE_SET = new Set<string>(['U', 'D', 'F', 'B', 'L', 'R']);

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
        return { ok: false, error: `Unknown move near “${s.slice(pos, pos + 6)}”. Use U D (90°) and R2 L2 F2 B2 (180°).` };
      }
      pos++;
      let count = 1;
      const numMatch = /^\d+/.exec(s.slice(pos));
      if (numMatch) {
        count = Number.parseInt(numMatch[0], 10);
        pos += numMatch[0].length;
      }
      let prime = false;
      if (s[pos] === "'") {
        prime = true;
        pos++;
      }
      const face = ch as Face;
      if (isSideFace(face)) {
        if (count % 2 !== 0) {
          return {
            ok: false,
            error: `Side face ${face} only turns in 180° steps (${face}2) so the equatorial gear track stays aligned.`,
          };
        }
        if ((count / 2) % 2 !== 0) {
          out.push({ face, amount: prime ? -2 : 2 });
        }
      } else {
        const signed = prime ? -count : count;
        if (signed !== 0) out.push({ face, amount: signed });
      }
    }
  };

  return parseSeq(false);
}
