/**
 * npx vite-node tools/dodeca/choose.gen.ts <id> [how many] [longest]
 * Picks a short list out of what deep.gen.ts found: always the algorithm that parts the worst served kinds of pair most
 * for its length. Prints it as it stands in src/dodeca/algorithms.ts.
 */
import { readFileSync } from 'node:fs';
import type { DodecaId } from '../../src/dodeca/ids';
import { neighbours } from '../../src/dodeca/mixing';
import { dodecaModel } from '../../src/dodeca/model';
import { notate, resolveTurn } from '../../src/dodeca/notation';
import { DodecaState } from '../../src/dodeca/state';
const [id, count = '12', longest = '40'] = process.argv.slice(2);
interface Found { readonly text: string; readonly n: number; readonly parted: Record<string, number> }
/** Written down and read again, it must still work and end in shape. */
const works = (text: string) => {
  const at = DodecaState.solved(dodecaModel(id as DodecaId));
  for (const w of text.split(' ')) {
    const r = resolveTurn(at, notate(at.model, w)!);
    if (!r.ok || !at.apply(r.turn).ok) return false;
  }
  return at.protruding() === 0;
};
const of = new Map<string, number>();
for (const p of neighbours(dodecaModel(id as DodecaId))) of.set(p.kind, (of.get(p.kind) ?? 0) + 1);
const left = (JSON.parse(readFileSync(`fit-out/dodeca/algs/${id}.json`, 'utf8')) as Found[]).filter((f) => f.n <= Number(longest));
const total = new Map([...of.keys()].map((k) => [k, 0.02]));
const share = (f: Found, k: string) => (f.parted[k] ?? 0) / of.get(k)!;
const score = (f: Found) => [...of.keys()].reduce((s, k) => s + share(f, k) / total.get(k)!, 0) / f.n;
for (let i = 0; i < Number(count) && left.length; i++) {
  left.sort((a, b) => score(b) - score(a));
  const f = left.shift()!;
  if (!works(f.text)) { i--; continue; }
  for (const k of of.keys()) total.set(k, total.get(k)! + share(f, k));
  console.log(`    '${f.text}', // ${f.n}: ${Object.entries(f.parted).map(([k, x]) => `${k} ${x}`).join(', ')}`);
}
console.log(`// ${id}: pairs ${[...of].map(([k, n]) => `${k} ${n}`).join(', ')}; parted by the list ${[...total].map(([k, x]) => `${k} ${(100 * (x - 0.02)).toFixed(0)}%`).join(', ')}`);
