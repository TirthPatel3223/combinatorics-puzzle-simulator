/** npx vite-node tools/ghosts/slivers.gen.ts <id> [border]  Stickers that come out in several parts or not at all, and how much room each has at its widest. */
import type { RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { buildPieces } from '../../src/remold/render/csg';
import { specOf } from '../../src/remold/specs';
import { loadManifoldKernel } from '../../src/render/manifold';

const [, , id, border] = process.argv;
const own = specOf(id as RemoldId);
const model = new Model(border ? { ...own, look: { ...own.look, border: Number(border) } } : own);
const odd = buildPieces(await loadManifoldKernel(), model, model.outside, false).flatMap((b, k) => b.parts.flatMap((n, s) => (n === 1 ? [] : [`${n} piece ${k} side ${model.outside[k].sites[s].face} of ${b.parts.length} at ${model.outside[k].sites[s].at.map((x) => x.toFixed(2))}`])));
console.log(id, border ?? own.look.border, `missing ${odd.filter((x) => x[0] === '0').length}, split ${odd.filter((x) => x[0] !== '0').length}\n  ${odd.join('\n  ')}`);
