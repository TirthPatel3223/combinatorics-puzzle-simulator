import { FACES, type Face } from './geometry';

export interface Move {
  readonly face: Face;
  /** Signed quarter turns in {-3, -2, -1, 1, 2, 3, 4} (order 8 per face!). */
  readonly amount: number;
}

const FACE_SET = new Set<string>(FACES);

export function invertMove(m: Move): Move {
  return { face: m.face, amount: m.amount === 4 ? 4 : -m.amount };
}

export function formatMove(m: Move): string {
  const abs = Math.abs(m.amount);
  const prime = m.amount < 0 ? "'" : '';
  return abs === 1 ? `${m.face}${prime}` : `${m.face}${abs}${prime}`;
}

export function formatSequence(moves: readonly Move[]): string {
  return moves.map(formatMove).join(' ');
}

export type ParseResult =
  | { readonly ok: true; readonly moves: readonly Move[] }
  | { readonly ok: false; readonly error: string };

function norm8(n: number): number {
  let r = ((n % 8) + 8) % 8;
  if (r === 0) return 0;
  if (r > 4) r -= 8;
  return r;
}

export function parseAlgorithm(text: string): ParseResult {
  const s = text.replace(/[′’`]/g, "'").replace(/×/g, 'x').trim();
  if (!s) return { ok: true, moves: [] };

  let pos = 0;
  const skipWs = () => {
    while (pos < s.length && /[\s,;]/.test(s[pos])) pos++;
  };

  const parseSeq = (inGroup: boolean): { ok: true; moves: Move[] } | { ok: false; error: string } => {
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
        skipWs();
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
        if (rep > 200) return { ok: false, error: `Repeat count ${rep} is too large.` };
        const block = inv ? inner.moves.slice().reverse().map(invertMove) : inner.moves;
        for (let r = 0; r < rep; r++) out.push(...block);
        continue;
      }

      const upper = s[pos].toUpperCase();
      if (!FACE_SET.has(upper)) {
        return { ok: false, error: `Unknown move "${s.slice(pos).split(/\s+/)[0]}". Use U, D, F, B, L, R.` };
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
      const n = norm8(prime ? -count : count);
      if (n === 0) return { ok: false, error: `${face}${count}${prime ? "'" : ''} is a full cycle (order 8).` };
      out.push({ face, amount: n });
    }
  };
  return parseSeq(false);
}
