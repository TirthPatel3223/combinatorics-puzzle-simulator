import { type Machine, type Move, invertMove } from './machine';

/** Reads "R2 U' (F2 R2)3 [UFR, UBL]" with the turns of a machine; every move is kept as it is written. */
export function parseAlgorithm(k: Machine, text: string): Move[] | { error: string } {
  const src = text.replace(/[’‘`′]/g, "'");
  let i = 0;
  const skip = () => {
    while (i < src.length && /[\s.;]/.test(src[i])) i++;
  };
  /** The count and the prime behind a move, a bracket or a group. */
  const suffix = (): number => {
    const m = /^(?:(\d+)('?)|('?)(\d*))/.exec(src.slice(i))!;
    i += m[0].length;
    const n = Number(m[1] || m[4] || 1);
    return m[2] || m[3] ? -n : n;
  };
  const repeat = (ms: Move[], n: number): Move[] => {
    const once = n < 0 ? ms.map(invertMove).reverse() : ms;
    if (Math.abs(n) > 200) throw new Error('A group can be repeated 200 times at most.');
    return Array.from({ length: Math.abs(n) }, () => once).flat();
  };
  const sequence = (until: string): Move[] => {
    const out: Move[] = [];
    for (;;) {
      skip();
      if (i >= src.length) {
        if (until) throw new Error(`Missing "${until}".`);
        return out;
      }
      if (until && src[i] === until) return out;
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
      const at = i;
      i += word.length;
      const n = word ? suffix() : 1;
      const m = word ? k.read(word.toUpperCase(), n) : null;
      if (m === null) throw new Error(`"${/^\S+/.exec(src.slice(at))![0]}" is not a move of this puzzle.`);
      if (typeof m === 'string') throw new Error(m);
      if (m.n) out.push(m);
    }
  };
  try {
    return sequence('');
  } catch (e) {
    return { error: (e as Error).message };
  }
}
