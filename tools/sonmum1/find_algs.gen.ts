/**
 * Research tool: enumerate cube-form-preserving conjugates on the Son-Mum and rank them by how many
 * same-block son pairs they separate.  Output: dev-assets/son-mum-v1/algs.txt
 * Run: npx vitest run --config tools/sonmum1/vitest.config.ts tools/sonmum1/find_algs.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { type MixupMove, formatMoves } from '../../src/mixup/notation';
import { MixupState } from '../../src/mixup/state';
import { fusedPairFraction, isCubic, movedCount } from '../../src/mixup/sonmumMetrics';

const spec = getMixupSpec('3x3-son-mum-v1');
const OUT = join(__dirname, '../../dev-assets/son-mum-v1');

const SLABS = ['E', 'M', 'S'] as const;
const SLAB_STEPS = [1, -1, 3, -3];
const OUTERS = ['U', 'D', 'L', 'R', 'F', 'B'] as const;
const OUTER_STEPS = [1, -1, 2];

function run(moves: readonly MixupMove[]): MixupState | null {
  const st = MixupState.solved(spec);
  for (const m of moves) if (!st.tryTurn(m.slice, m.steps)) return null;
  return st;
}

function inv(ms: readonly MixupMove[]): MixupMove[] {
  return ms.map((m) => ({ slice: m.slice, steps: -m.steps })).reverse();
}

interface Found {
  alg: MixupMove[];
  text: string;
  broken: number; // 1 - fused fraction, in pairs out of 216
  moved: number;
  sonMoved: number;
}

const found: Found[] = [];
const seen = new Set<string>();

function consider(alg: MixupMove[]): void {
  const st = run(alg);
  if (!st || !isCubic(st)) return;
  const key = Array.from({ length: st.pieces.length }, (_, i) => st.getOrientationIndex(i)).join(',');
  if (seen.has(key)) return;
  seen.add(key);
  const moved = movedCount(st);
  if (moved === 0) return;
  let sonMoved = 0;
  st.pieces.forEach((p, i) => {
    if (p.kind === 'son' && st.getOrientationIndex(i) !== 0) sonMoved++;
  });
  found.push({ alg, text: formatMoves(alg, st.sliceMap), broken: Math.round((1 - fusedPairFraction(st)) * 216), moved, sonMoved });
}

const slabMoves: MixupMove[] = [];
for (const s of SLABS) for (const k of SLAB_STEPS) slabMoves.push({ slice: s, steps: k });
const outerMoves: MixupMove[] = [];
for (const o of OUTERS) for (const k of OUTER_STEPS) outerMoves.push({ slice: o, steps: k });

it('finds separating conjugates', () => {
  mkdirSync(OUT, { recursive: true });
  // X Y X'
  for (const x of slabMoves) for (const y of outerMoves) consider([x, y, ...inv([x])]);
  // X Y1 Y2 X'
  for (const x of slabMoves) for (const y1 of outerMoves) for (const y2 of outerMoves) if (y1.slice !== y2.slice) consider([x, y1, y2, ...inv([x])]);
  // X1 X2 Y X2' X1'
  for (const x1 of slabMoves) for (const x2 of slabMoves) if (x1.slice !== x2.slice) for (const y of outerMoves) consider([x1, x2, y, ...inv([x1, x2])]);
  found.sort((a, b) => b.broken - a.broken || a.alg.length - b.alg.length);
  const lines = [`candidates returning to cube form: ${found.length}`];
  for (const f of found.slice(0, 80)) lines.push(`${String(f.broken).padStart(3)} pairs broken  moved ${f.moved} (son ${f.sonMoved})  len ${f.alg.length}  ${f.text}`);
  const hist = new Map<number, number>();
  for (const f of found) hist.set(f.broken, (hist.get(f.broken) ?? 0) + 1);
  lines.push('histogram broken-pairs -> count: ' + [...hist.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(' '));
  writeFileSync(join(OUT, 'algs.txt'), lines.join('\n'));
}, 600_000);
