/** Scratch probes for the assorted adapter (PROBE=info|near IDS=a,b). Not part of the export. */
import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { AssortedId } from '../../../../src/assorted/ids';
import { mat3Mul, mat3Transpose, mat3Vec } from '../../../../src/puzzle/vec';
import { puzzleOf } from './assorted-family';

const OUT = process.env.PROBE_OUT ?? 'C:/Users/tirth/AppData/Local/Temp/claude/s/553692626674/scratchpad/work/assorted/probe.txt';
const ids = (process.env.IDS ?? '').split(',').filter(Boolean);

it.skipIf(process.env.PROBE !== 'info')('info', () => {
  writeFileSync(OUT, '');
  for (const id of ids) {
    const t0 = Date.now();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pz = puzzleOf(id as AssortedId) as any;
      const { spec, model } = pz;
      const st = pz.solved();
      const fr = pz.stickers(st);
      const free = pz.tokens.filter((t: string) => pz.apply(st, t)).length;
      const flags = ['jumbles', 'bandaged', 'shifts', 'slice', 'wheels', 'halving', 'carry', 'bars', 'bonds', 'under', 'shell', 'hidden', 'yields', 'swaps', 'dye', 'ink', 'marks', 'opening', 'slots'].filter((k) => spec[k]);
      const perPiece = pz.prep.map((p: { stickers: unknown[] }) => p.stickers.length);
      const hist: Record<number, number> = {};
      for (const n of perPiece) hist[n] = (hist[n] ?? 0) + 1;
      const tang = fr.filter((f: { tangent?: unknown }) => f.tangent).length;
      appendFileSync(OUT, `${id}: pieces ${model.pieces.length} stickers ${fr.length} (with tangent ${tang}) per-piece ${JSON.stringify(hist)} colours ${pz.colours.length} tokens ${pz.tokens.length} free@home ${free} counts ${JSON.stringify(pz.counts)} glued ${pz.glued} flags ${flags.join(',')} ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
    } catch (e) {
      appendFileSync(OUT, `${id}: ERROR ${(e as Error).stack}\n`);
    }
  }
});

/** Why does a sticker not take the frame of one that is nearly in the same place? A random walk, then near pairs are explained. */
it.skipIf(process.env.PROBE !== 'near')('near', () => {
  writeFileSync(OUT, '');
  for (const id of ids) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pz = puzzleOf(id as AssortedId) as any;
    let st = pz.solved();
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const seen = new Map<string, { piece: number; o: number; k: number; v: number[] }>();
    const log: string[] = [];
    const t0 = Date.now();
    const steps = Number(process.env.STEPS ?? 400);
    let blocked = 0;
    for (let step = 0; step < steps; step++) {
      pz.stickers(st);
      const n = pz.model.pieces.length;
      for (let i = 0; i < n; i++) {
        const o = st.orientation(i);
        const list = pz.known[i].get(o) ?? [];
        list.forEach((f: { centre: number[]; normal: number[]; tangent?: number[] }, k: number) => {
          const v = [...f.centre, ...f.normal, ...(f.tangent ?? [0, 0, 0])];
          const fine = v.map((x) => Math.round(x * 1e4)).join(',');
          if (!seen.has(fine)) seen.set(fine, { piece: i, o, k, v });
        });
      }
      const nexts = pz.tokens.map((t: string) => pz.apply(st, t)).filter((x: unknown) => x);
      blocked += pz.tokens.length - nexts.length;
      if (!nexts.length) break;
      st = nexts[Math.floor(rnd() * nexts.length)];
    }
    const all = [...seen.values()];
    let near = 0;
    const TOL = Number(process.env.TOL ?? 0.03);
    for (let x = 0; x < all.length; x++) {
      for (let y = x + 1; y < all.length; y++) {
        const [a, b] = [all[x], all[y]];
        if (a.v.some((q, j) => Math.abs(q - b.v[j]) > TOL)) continue;
        if (near++ >= 4 || pz.prep[a.piece].pseudo || pz.prep[b.piece].pseudo) continue;
        const m = pz.model.table.get(a.o);
        const m2 = pz.model.table.get(b.o);
        const g = mat3Mul(mat3Transpose(m2), m);
        const A = pz.prep[a.piece];
        const B = pz.prep[b.piece];
        const why: string[] = [];
        A.stickers.forEach((s: { test: { p: [number, number, number]; depth: number }[] }, ks: number) => {
          for (const { p, depth } of s.test) {
            const q = mat3Vec(g, p);
            const sides = pz.model.sidesOf(q);
            if (!sides) { why.push('null'); continue; }
            if (sides.join() !== B.sides) { why.push('sides'); continue; }
            const at = pz.labelAt(pz.model.pieces[b.piece], q);
            if (Math.abs(at.depth - depth) > 2.5e-3) { why.push(`depth ${at.depth.toFixed(4)}/${depth.toFixed(4)}`); continue; }
            const kk = B.stickers.findIndex((z: { label: string }) => z.label === at.label);
            why.push(kk < 0 ? `nolabel ${at.label}` : `s${ks}>${kk}`);
          }
        });
        const inside = A.inside.map((p: [number, number, number]) => { const s = pz.model.sidesOf(mat3Vec(g, p)); return !s ? 'null' : s.join() === B.sides ? 'ok' : 'X'; });
        const r4 = (v: number[]) => v.map((q) => q.toFixed(4)).join(',');
        log.push(`  piece ${a.piece} o${a.o} sticker ${a.k} [${r4(a.v)}] vs piece ${b.piece} o${b.o} sticker ${b.k} [${r4(b.v)}]; fits ${pz.fits(a.piece, b.piece, g)} into ${pz.into(a.piece, b.piece, g)}/${pz.into(b.piece, a.piece, mat3Transpose(g))} same ${pz.same(a.piece, a.k, b.piece, b.k, g)}\n    labels ${A.stickers.map((z: { label: string }) => z.label).join(' ')} / ${B.stickers.map((z: { label: string }) => z.label).join(' ')}\n    surface: ${why.join(' ')}\n    inside: ${inside.join(' ')}\n    middles ${mat3Vec(m, pz.model.pieces[a.piece].center).map((q: number) => q.toFixed(3))} / ${mat3Vec(m2, pz.model.pieces[b.piece].center).map((q: number) => q.toFixed(3))}`);
      }
    }
    appendFileSync(OUT, `${id}: ${steps} steps ${((Date.now() - t0) / 1000).toFixed(1)}s, ${JSON.stringify(pz.counts)}, ${seen.size} frames, blocked tries ${blocked}, ${near} near pairs (within ${TOL})\n${log.join('\n')}${log.length ? '\n' : ''}`);
  }
});
