import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

function wingSep(s: MixupState): number {
  const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
  let n = 0;
  s.pieces.forEach((p, i) => { if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) n++; });
  return n;
}
function sonSep(s: MixupState): number {
  let n = 0;
  for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) {
    const set = new Set(s.pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.label.startsWith(`Center-${f}`) || p.label.startsWith(`SonEdge-${f}`) || p.label.startsWith(`SonCorner-${f}`)).map(({ i }) => s.getOrientationIndex(i)));
    if (set.size > 1) n++;
  }
  return n;
}

it('search with D = 2 - sqrt2, d = D/2', () => {
  const D = 2 - Math.SQRT2;
  for (const tol of [1e-4, 0.02, 0.05]) {
    const spec = { ...getMixupSpec('son-mum-v2'), tCut: D / 2, tOut: D, straddleTol: tol };
    const legalAfter = (ids: string[]) => { const s = MixupState.solved(spec); for (const [i, st] of ids.map((x) => [x.slice(0, 1), Number(x.slice(1))] as const)) s.tryTurn(i as never, st); return s.slices.filter((x) => s.checkTurn(x.id, 1).ok).map((x) => x.id).sort().join(''); };
    const rng = mulberry32(31);
    let bestW: string | null = null, hitsW = 0, hitsS = 0, bestS: string | null = null;
    const N = 4000;
    for (let w = 0; w < N; w++) {
      const s = MixupState.solved(spec);
      const seq: string[] = [];
      for (let k = 0; k < 14; k++) {
        const lg = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
        const pick = lg[Math.floor(rng() * lg.length)];
        const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
        if (!s.tryTurn(pick.id, step)) continue;
        seq.push(pick.id + step);
        if (wingSep(s) > 0 && !bestW) { bestW = seq.join(' '); }
        if (wingSep(s) > 0) { hitsW++; break; }
        if (sonSep(s) > 0 && !bestS) bestS = seq.join(' ');
      }
      if (sonSep(s) > 0) hitsS++;
    }
    console.log(`tol ${tol}: after E1 ${legalAfter(['E1'])} | after E1 M1 ${legalAfter(['E1', 'M1'])} | wing-sep walks ${hitsW}/${N} first ${bestW} | son-sep walks ${hitsS}/${N} first ${bestS}`);
  }
});
