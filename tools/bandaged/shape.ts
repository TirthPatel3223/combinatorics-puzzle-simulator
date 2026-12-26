/** The shape of a state: where bars, blocks, arrows and buttons lie, without their colours. */
import { mat3Vec } from '../../src/puzzle/vec';
import type { Model } from '../../src/bandaged/model';
import { type State, move } from '../../src/bandaged/state';

const text = (p: readonly number[]) => p.map((x) => Math.round(x * 100) + 0).join();

export function shapeOf(model: Model): (s: State) => { readonly key: string; readonly list: readonly string[] } {
  const { spec, pieces, hulls, motions } = model;
  const rule = !!spec.rule;
  const memo = new Map<number, string>();
  const name = (i: number, id: number): string => {
    const k = i * 1e7 + id;
    let t = memo.get(k);
    if (t === undefined) {
      const m = motions.get(id);
      const pts = [...new Set(hulls[i].map((p) => text(move(m, p))))].sort();
      // What a rule goes by is printed on the pieces: the arrows, signs and dials move with them.
      const arts = rule && spec.trace ? spec.trace(i).map((v) => text(mat3Vec(m.r, v))) : [];
      t = `${pieces[i].kind === 'half' ? 'h' : ''}${hash(pts.join(' '))}${arts.length ? `~${arts.join(' ')}` : ''}`;
      memo.set(k, t);
    }
    return t;
  };
  return (s) => {
    const list = pieces.map((_, i) => name(i, s.at[i]));
    return { key: [...list].sort().join('|'), list };
  };
}

const hash = (s: string) => {
  let [a, b] = [5381, 52711];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a, 33) ^ c;
    b = Math.imul(b, 31) ^ c;
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
};
