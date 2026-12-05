import { FACES, type Face } from './geometry';
import type { Gear3Model } from './model';
import type { Gear3Move } from './moves';

/**
 * Notation parser and formatter for the Unified 3×3×3 Gear Family.
 *
 * Uses universal quarter-turn units (consistent with WCA, RedKB, Ruwix, Cuboids, and Maltese):
 *  - Geared faces (180°-only): `U2`, `U2'`, `R4`, `R6`, `F2`, `F2'`, etc. (even integers; full cycle = 24).
 *    Note: `R2` (+180° CW) and `R2'` (-180° CCW) are distinct inverse moves because the middle slice
 *    and gears turn opposite ways!
 *  - Free faces (U, D on Extreme / Ultimate): `U`, `U'`, `U2`, `D`, `D'`, `D2` (any non-zero quarter-turn).
 *  - Grouping and repetition: `(R4 U2 R4' U2')`, `(R2 U R2' U')5`, `(R2 U) x 12` / `(R2 U)*12`.
 */

const FACE_SET = new Set<string>(FACES);

export function invertMove(m: Gear3Move): Gear3Move {
  return { face: m.face, amount: -m.amount };
}

export function formatMove(m: Gear3Move, freeFace = false): string {
  const abs = Math.abs(m.amount);
  const prime = m.amount < 0 ? "'" : '';
  if (freeFace && abs === 2) return `${m.face}2`;
  if (abs === 1) return `${m.face}${prime}`;
  return `${m.face}${abs}${prime}`;
}

export function formatSequence(moves: readonly Gear3Move[], model?: Gear3Model): string {
  return moves.map((m) => formatMove(m, model ? model.faceAllowsQuarter[m.face] : false)).join(' ');
}

export type ParseResult =
  | { readonly ok: true; readonly moves: readonly Gear3Move[] }
  | { readonly ok: false; readonly error: string };

/** Normalize any repeat count modulo the face's full cycle (24 quarter-turns on geared faces, 4 on free faces). */
function normalizeAmount(amount: number, geared: boolean): number {
  const period = geared ? 24 : 4;
  let r = ((amount % period) + period) % period;
  if (r === 0) return 0;
  if (r > period / 2) r -= period;
  return r;
}

export function parseAlgorithm(text: string, model: Gear3Model): ParseResult {
  const s = text.replace(/[′’`]/g, "'").replace(/×/g, 'x').trim();
  if (!s) return { ok: true, moves: [] };

  let pos = 0;

  const skipWs = () => {
    while (pos < s.length && /[\s,;]/.test(s[pos])) pos++;
  };

  const parseSeq = (inGroup: boolean): { ok: true; moves: Gear3Move[] } | { ok: false; error: string } => {
    const out: Gear3Move[] = [];
    for (;;) {
      skipWs();
      if (pos >= s.length) {
        if (inGroup) return { ok: false, error: 'Unclosed "(" in algorithm.' };
        return { ok: true, moves: out };
      }
      const ch = s[pos];
      if (ch === ')') {
        if (!inGroup) return { ok: false, error: 'Unexpected ")" without matching "(".' };
        pos++;
        return { ok: true, moves: out };
      }
      if (ch === '(') {
        pos++;
        const inner = parseSeq(true);
        if (!inner.ok) return inner;
        skipWs();
        // Optional repetition: `5`, `x5`, `x 5`, `*5`, or `'` (inverse of group).
        let inv = false;
        let rep = 1;
        if (pos < s.length && s[pos] === "'") {
          inv = true;
          pos++;
          skipWs();
        }
        if (pos < s.length && (s[pos] === 'x' || s[pos] === 'X' || s[pos] === '*')) {
          pos++;
          skipWs();
        }
        const mNum = /^\d+/.exec(s.slice(pos));
        if (mNum) {
          rep = parseInt(mNum[0], 10);
          pos += mNum[0].length;
        }
        if (pos < s.length && s[pos] === "'") {
          inv = !inv;
          pos++;
        }
        if (rep > 200) return { ok: false, error: `Repeat count ${rep} is too large (max 200).` };
        const block = inv ? inner.moves.slice().reverse().map(invertMove) : inner.moves;
        for (let r = 0; r < rep; r++) out.push(...block);
        continue;
      }

      const upper = ch.toUpperCase();
      if (!FACE_SET.has(upper)) {
        return { ok: false, error: `Unknown token "${s.slice(pos).split(/\s+/)[0]}". Use U, D, F, B, L, R.` };
      }
      const face = upper as Face;
      pos++;
      let count = 1;
      let prime = false;
      if (pos < s.length && s[pos] === "'") {
        prime = true;
        pos++;
      }
      const mNum = /^\d+/.exec(s.slice(pos));
      if (mNum) {
        count = parseInt(mNum[0], 10);
        pos += mNum[0].length;
      }
      if (pos < s.length && s[pos] === "'") {
        prime = !prime;
        pos++;
      }

      const free = model.faceAllowsQuarter[face];
      if (!free && count % 2 !== 0) {
        return {
          ok: false,
          error: `${face}${count === 1 ? (prime ? "'" : '') : count} (${count * 90}°) is blocked by the gears — ${face} only turns in 180° steps (${face}2, ${face}2', ${face}4…).`,
        };
      }
      const signed = prime ? -count : count;
      const norm = normalizeAmount(signed, !free);
      if (norm === 0) {
        return {
          ok: false,
          error: `${face}${count}${prime ? "'" : ''} is a full cycle (no effect).`,
        };
      }
      out.push({ face, amount: norm });
    }
  };

  return parseSeq(false);
}
