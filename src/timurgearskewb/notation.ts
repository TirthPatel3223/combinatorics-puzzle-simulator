import { CORNERS } from './geometry';

/**
 * A move turns the half of the cube around a corner by a third (clockwise seen from the corner for dir 1), or, without a
 * corner, runs all gears by one tooth while no half turns.
 */
export interface Move {
  /** Index of the corner, or SPIN. */
  readonly corner: number;
  readonly dir: 1 | -1;
}
export const SPIN = -1;
export const invertMove = (m: Move): Move => ({ corner: m.corner, dir: m.dir === 1 ? -1 : 1 });
export const formatMove = (m: Move): string => (m.corner === SPIN ? 'G' : CORNERS[m.corner].name) + (m.dir < 0 ? "'" : '');

const cornerNamed = (name: string): number => {
  const key = [...name.toUpperCase()].sort().join('');
  return CORNERS.findIndex((c) => [...c.name].sort().join('') === key);
};

/** Reads "UFR UFL' G2 (UFL UBR')3 [UFL, UBR]". */
export function parseAlgorithm(text: string): Move[] | { error: string } {
  const src = text.replace(/[’‘`′]/g, "'");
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
      if (until.includes(src[i])) return out;
      if (src[i] === '(') {
        i++;
        const inner = sequence(')');
        i++;
        out.push(...repeat(inner, suffix()));
        continue;
      }
      if (src[i] === '[') {
        i++;
        const a = sequence(',');
        i++;
        const b = sequence(']');
        i++;
        out.push(...repeat([...a, ...b, ...repeat(a, -1), ...repeat(b, -1)], suffix()));
        continue;
      }
      const word = /^[A-Za-z]+/.exec(src.slice(i))?.[0] ?? '';
      const corner = word.toUpperCase() === 'G' ? SPIN : word.length === 3 ? cornerNamed(word) : -2;
      if (corner === -2 || (corner === -1 && word.length === 3)) throw new Error(`"${/^\S+/.exec(src.slice(i))![0]}" is not a move of this puzzle.`);
      i += word.length;
      // Every move is played as written: six thirds turn the gear home, three do not.
      const n = suffix() % 6;
      const k = n > 3 ? n - 6 : n < -3 ? n + 6 : n;
      for (let t = 0; t < Math.abs(k); t++) out.push({ corner, dir: k > 0 ? 1 : -1 });
    }
  };
  try {
    return sequence('');
  } catch (e) {
    return { error: (e as Error).message };
  }
}
