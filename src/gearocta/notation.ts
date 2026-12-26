import { CORNERS, type CornerId } from './geometry';

/** `amount`: quarter turns, clockwise positive, 1 to 4 either way. */
export interface Move {
  readonly corner: CornerId;
  readonly amount: number;
}

export const invertMove = (m: Move): Move => ({ corner: m.corner, amount: -m.amount });
/** U, U', U2, U2', U3, U3', U4, U4'. */
export const formatMove = (m: Move): string => `${m.corner}${Math.abs(m.amount) === 1 ? '' : Math.abs(m.amount)}${m.amount < 0 ? "'" : ''}`;

/** Reads "U R' F2 D'3 (R F')2 [U, R]"; the prime may stand before or after the number, as on Jaap's page. */
export function parseAlgorithm(text: string): Move[] | { error: string } {
  const src = text.replace(/[’‘`]/g, "'");
  let i = 0;
  const skip = () => {
    while (i < src.length && /[\s.]/.test(src[i])) i++;
  };
  const suffix = (): number => {
    const m = /^(?:(\d+)('?)|('?)(\d*))/.exec(src.slice(i))!;
    i += m[0].length;
    const n = Number(m[1] || m[4] || 1);
    return m[2] || m[3] ? -n : n;
  };
  const repeat = (ms: Move[], n: number): Move[] => {
    const once = n < 0 ? ms.map(invertMove).reverse() : ms;
    return Array.from({ length: Math.min(Math.abs(n), 200) }, () => once).flat();
  };
  const sequence = (until: string): Move[] => {
    const out: Move[] = [];
    for (;;) {
      skip();
      if (i >= src.length) {
        if (until) throw new Error(`Missing "${until[0]}".`);
        return out;
      }
      const c = src[i];
      if (until.includes(c)) return out;
      if (c === '(') {
        i++;
        const inner = sequence(')');
        i++;
        out.push(...repeat(inner, suffix()));
      } else if (c === '[') {
        i++;
        const a = sequence(',');
        i++;
        const b = sequence(']');
        i++;
        out.push(...repeat([...a, ...b, ...repeat(a, -1), ...repeat(b, -1)], suffix()));
      } else if (CORNERS.includes(c.toUpperCase() as CornerId)) {
        i++;
        const n = suffix() % 8;
        if (n === 0) continue;
        const amount = n > 4 ? n - 8 : n < -4 ? n + 8 : n;
        out.push({ corner: c.toUpperCase() as CornerId, amount });
      } else throw new Error(`"${/^\S+/.exec(src.slice(i))![0]}" is not a move of this puzzle.`);
    }
  };
  try {
    return sequence('');
  } catch (e) {
    return { error: (e as Error).message };
  }
}
