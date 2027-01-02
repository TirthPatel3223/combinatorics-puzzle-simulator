/** Scratch driver while the adapter is being written (replaced by the self-test at the end). */
import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Mat3, type Vec3, mat3Mul, mat3Transpose, mat3Vec } from '../../../../src/puzzle/vec';
import { gap } from '../../../../src/remold/surface';
import { adapters, remold } from './remold-family';

const OUT = 'C:/Users/tirth/AppData/Local/Temp/claude/s/553692626674/scratchpad/work/remold';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

it('debugs', () => {
  const want = (process.env.IDS ?? 'qiyi-skewb').split(',').filter(Boolean);
  const steps = Number(process.env.STEPS ?? 3000);
  for (const a of adapters) {
    if (!want.includes(a.id)) continue;
    const line = (s: string) => {
      console.log(s);
      appendFileSync(`${OUT}/debug.log`, s + '\n');
    };
    const b = remold(a.id);
    const { stickers, lies } = b.inside;
    const model = b.model;
    line(`== ${a.id}: ${stickers.length} stickers`);
    line(stickers.map((s) => `${s.key} f${s.face} c${s.colour} n=${s.probes.length} at ${s.centre.map((x) => x.toFixed(3))} nor ${s.normal.map((x) => x.toFixed(3))} ${s.onAxis ? 'axis' : ''} ${s.tangent ? 'T' : ''}`).join('\n'));
    const rng = mulberry32(11);
    let state = a.solved();
    const key = (v: readonly number[]) => v.map((x) => Math.round(x * 1e4) || 0).join();
    const per = stickers.map(() => new Set<string>());
    const seen = new Map<string, { st: number; m: Mat3; c: Vec3 }>();
    let reported = 0;
    for (let i = 0; i < steps; i++) {
      const tok = a.tokens[Math.floor(rng() * a.tokens.length)];
      let next;
      try {
        next = a.apply(state, tok);
        if (next) a.stickers(next);
      } catch (e) {
        line(`step ${i} ${tok}: ${(e as Error).message}`);
        // explain: find the two stickers
        const m = /sticker (\S+) comes to a place with the frame of (\S+)'s/.exec((e as Error).message);
        if (m && next) {
          const sa = stickers.find((s) => s.key === m[1])!;
          const ma = next.matrix(sa.piece);
          const ca = mat3Vec(ma, sa.centre);
          for (const [, v] of seen) {
            const sb = stickers[v.st];
            if (sb.key !== m[2] || Math.hypot(v.c[0] - ca[0], v.c[1] - ca[1], v.c[2] - ca[2]) > 0.01) continue;
            const g = mat3Mul(mat3Transpose(v.m), ma);
            const res = sa.probes.map((p) => lies(sb, mat3Vec(g, p)));
            const hs = sa.probes.map((p) => model.under(mat3Vec(g, p)).h);
            line(`  ${sa.key} -> ${sb.key}: forward pass ${res.filter((r) => r > 0).length} undecided ${res.filter((r) => r === 0).length} fail ${res.filter((r) => r < 0).length}; max|h| ${Math.max(...hs.map(Math.abs)).toExponential(2)}`);
            const bad = sa.probes.map((p) => mat3Vec(g, p)).filter((q) => lies(sb, q) < 0).slice(0, 3);
            for (const q of bad) {
              const cell = model.cellOf(q);
              line(`    q ${q.map((x) => x.toFixed(4))} h ${model.under(q).h.toExponential(2)} cell ${cell ? (cell.sides.join() === sb.cell ? 'same' : 'other') : 'null'} face ${model.faceAt(q)} (want ${sb.face}); nearest cut gap ${Math.min(...model.spec.cuts.map((c) => Math.abs(gap(c, q)))).toExponential(2)}`);
            }
            const gt = mat3Transpose(g);
            const res2 = sb.probes.map((p) => lies(sa, mat3Vec(gt, p)));
            line(`  back: pass ${res2.filter((r) => r > 0).length} undecided ${res2.filter((r) => r === 0).length} fail ${res2.filter((r) => r < 0).length}`);
            break;
          }
        }
        if (++reported > 3) break;
        continue;
      }
      if (!next) continue;
      state = next;
      a.stickers(state).forEach((f, j) => {
        const k = key([...f.centre, ...f.normal, ...(f.tangent ?? [0, 0, 0])]);
        per[j].add(k);
        if (!seen.has(k)) seen.set(k, { st: j, m: state.matrix(stickers[j].piece), c: f.centre });
      });
    }
    line(`positions per sticker: ${stickers.map((s, j) => `${s.key}=${per[j].size}`).join(' ')}`);
    line(`stats ${JSON.stringify(b.stats)}`);
  }
});
