import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { parseMoves } from '../../src/mixup/notation';
import { MixupState } from '../../src/mixup/state';

function summary(s: MixupState): string {
  const moved = s.pieces.map((p, i) => ({ p, o: s.getOrientationIndex(i) })).filter(({ o }) => o !== 0);
  const byKind = new Map<string, number>();
  for (const { p } of moved) byKind.set(p.kind, (byKind.get(p.kind) ?? 0) + 1);
  const off = s.pieces.filter((_, i) => !s.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)).length;
  return `moved ${moved.length} [${[...byKind.entries()].map(([k, v]) => k + ':' + v).join(' ')}] shape-shifted ${off}`;
}

it('video algorithms', () => {
  for (const tol of [1e-4, 0.05, 0.06]) {
    const spec = { ...getMixupSpec('son-mum-v2'), straddleTol: tol };
    for (const alg of ["M' R2 M R2 M' R2 M R2", "M' R2 M R2", "E R2 E' R2", "M R2 M' R2 M R2 M' R2", "M2 R2 M2 R2", "M' L2 M L2 M' L2 M L2"]) {
      const s = MixupState.solved(spec);
      const moves = parseMoves(alg, s.sliceMap);
      let ok = true; let at = -1;
      for (let i = 0; i < moves.length; i++) {
        if (!s.tryTurn(moves[i].slice, moves[i].steps)) { ok = false; at = i; break; }
      }
      console.log(`tol ${tol} "${alg}": ${ok ? 'legal ' + summary(s) : 'blocked at ' + (at + 1)}`);
    }
  }
});
