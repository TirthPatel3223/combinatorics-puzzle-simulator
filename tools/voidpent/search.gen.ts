/**
 * Short algorithms that disturb few pieces, for the panel's examples.
 *
 *   npx vitest run -c tools/voidpent/vitest.config.ts search
 */
import { it } from 'vitest';
import { FACE_COUNT, type Move, axisOf } from '../../src/voidpent/geometry';
import { formatMove, invertSequence } from '../../src/voidpent/notation';
import { PIECES } from '../../src/voidpent/pieces';
import { VoidState } from '../../src/voidpent/state';


it('searches commutators', () => {
  const singles: Move[] = [];
  for (let face = 0; face < FACE_COUNT; face++) for (const k of [1, -1, 2, -2]) singles.push({ face, k });
  const comm = (x: Move[], y: Move[]) => [...x, ...y, ...invertSequence(x), ...invertSequence(y)];
  const found = new Map<string, string>();
  const report = (moves: Move[], label: string) => {
    const s = VoidState.solved();
    for (const m of moves) s.apply(m);
    const fit = s.bestFit(true);
    const off = PIECES.map((p, i) => ({ p, i })).filter(({ i }) => s.poseIndex(i) !== fit.rotation);
    if (!off.length || off.length > 9) return;
    const c = off.filter((o) => o.p.kind === 'centre').length;
    const key = `${c} centres + ${off.length - c} corners`;
    if (!found.has(key) || found.get(key)!.length > label.length) found.set(key, label);
  };
  const text = (ms: Move[]) => ms.map(formatMove).join(' ');
  for (const a of singles) {
    for (const b of singles) {
      if (axisOf(a.face) === axisOf(b.face)) continue;
      const ab = comm([a], [b]);
      report(ab, `[${text([a])}, ${text([b])}]`);
      for (const n of [2, 3, 5]) report(Array.from({ length: n }, () => [a, b]).flat(), `(${text([a, b])})${n}`);
      report([...ab, ...ab], `[${text([a])}, ${text([b])}]2`);
      report([...ab, ...ab, ...ab], `[${text([a])}, ${text([b])}]3`);
      for (const c of singles) {
        report(comm(ab, [c]), `[[${text([a])}, ${text([b])}], ${text([c])}]`);
      }
    }
  }
  console.log([...found].sort().map(([k, v]) => `${k}: ${v}`).join('\n'));
});
