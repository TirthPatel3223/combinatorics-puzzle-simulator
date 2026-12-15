import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { isCubeShaped } from '../../src/mixup/sonmum4Scramble';

type Mv = [SliceId, number];
/** "E R U' R' E' F E" -> E1 R1 U-1 R-1 E-1 F1 E1  (a bare letter is one step, ' is -1, 2 is 2; M4/S4 style kept) */
function parseNotation(s: string): Mv[] {
  return s.trim().split(/\s+/).map((t) => {
    const m = /^([A-Za-z]+)(\d*)('?)$/.exec(t)!;
    const n = m[2] === '' ? 1 : Number(m[2]);
    return [m[1] as SliceId, m[3] ? -n : n] as Mv;
  });
}
const spec = getMixupSpec('4x4-son-mum-v2');
const proto = MixupState.solved(spec);
const idx = new Map<string, number>();
proto.pieces.forEach((p, i) => idx.set(p.label, i));
const pairs: [number, number, string][] = [];
for (const p of proto.pieces) if (p.kind === 'wedge') pairs.push([idx.get(p.label)!, idx.get(p.label.replace('Wedge', 'Wing'))!, p.label]);
const splitOf = (s: MixupState) => pairs.filter(([a, b]) => s.getOrientationIndex(a) !== s.getOrientationIndex(b)).map((x) => x[2]);

it('3x3 V2 video sequence and wing swaps on the 4x4 V2', () => {
  // the video: E R U' R' E' F E, then each single turn
  const pre = parseNotation("E R U' R' E' F E");
  const base = MixupState.solved(spec);
  let played = 0;
  for (const [a, b] of pre) { if (!base.tryTurn(a, b)) break; played++; }
  console.log(`video prefix: ${played}/${pre.length} legal; wedges off after prefix: ${splitOf(base).join(',') || 'none'}`);
  const out: string[] = [];
  for (const sl of base.slices) for (const st of [1, -1, 2]) {
    const t = base.clone();
    if (!t.tryTurn(sl.id, st)) continue;
    const sp = splitOf(t);
    if (sp.length) out.push(`${sl.id}${st}: ${sp.join(',')}`);
  }
  console.log('single turns after the prefix that split a wedge:', out.join(' | ') || 'none');

  // the 3x3 V2 two-edge wing swaps (parsed from the source)
  const src = readFileSync('src/mixup/sonmumScramble.ts', 'utf-8');
  const block = src.slice(src.indexOf('const WING_SWAPS'), src.indexOf('];', src.indexOf('const WING_SWAPS')));
  const algs = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  console.log('wing swaps found in source:', algs.length);
  let ok = 0, cubic = 0, withSplit = 0;
  for (const a of algs) {
    const s = MixupState.solved(spec);
    const seq = parseNotation(a);
    if (!seq.every(([x, y]) => s.tryTurn(x, y))) continue;
    ok++;
    if (isCubeShaped(s)) cubic++;
    const sp = splitOf(s);
    if (sp.length) withSplit++;
    console.log(`  legal, cube-shaped=${isCubeShaped(s)}, wedges off=${sp.length} ${sp.join(',')}`);
  }
  console.log(`legal ${ok}/${algs.length}, cube-shaped ${cubic}, with a split wedge ${withSplit}`);
});
