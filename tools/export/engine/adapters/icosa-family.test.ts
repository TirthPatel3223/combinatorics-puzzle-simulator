/** Scratch exploration of the icosa engine (to be replaced by the adapter's self-test). */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { ICOSA_PUZZLES } from '../../../../src/icosa/ids';
import { dot, length, normalize, sub, scale } from '../../../../src/puzzle/vec';
import { adapters, contextOf } from './icosa-family';

const OUT = 'C:/Users/tirth/AppData/Local/Temp/claude/s/553692626674/scratchpad/work/icosa';
const only = (process.env.ICOSA ?? '').split(',').filter(Boolean);
const MODE = process.env.ICOSA_MODE ?? 'shapes';

it('describes the stickers of every shape', () => {
  if (MODE !== 'shapes') return;
  mkdirSync(OUT, { recursive: true });
  const file = `${OUT}/shapes.txt`;
  writeFileSync(file, '');
  for (const { id } of ICOSA_PUZZLES) {
    if (only.length && !only.includes(id)) continue;
    const t0 = Date.now();
    const { model, spec, homes, tokens, shapeStickers, flowers, alike } = contextOf(id);
    const lines: string[] = [];
    const a = adapters.find((x) => x.id === id)!;
    const st = a.stickers(a.solved());
    lines.push(`== ${id}: ${((Date.now() - t0) / 1000).toFixed(1)} s; ${tokens.length} tokens; ${st.length} stickers (model ${model.stickerCount}, spec ${spec.stickers ?? '-'}); homes ${homes.length}, flowers ${flowers.length}; tangents ${st.filter((s) => s.tangent).length}; jumbles ${spec.jumbles}; ball ${!!spec.solid.ball}`);
    if (alike.some((j, i) => j !== i)) lines.push(`   alike: ${alike.map((j, i) => (j !== i ? `${i}=${j}` : '')).filter(Boolean).join(' ')}`);
    lines.push(`   tokens: ${tokens.slice(0, 10).join(' ')} ... ${tokens.slice(-6).join(' ')}`);
    model.shapes.forEach((shape, i) => {
      const { solid } = spec;
      const info = shape.middles.map((m, k) => {
        const n = solid.faces[shape.faces[k]].n;
        const offFace = length(sub(m, scale(n, dot(m, n))));
        // is the middle inside the piece?
        const p = solid.ball ? normalize(m) : m;
        const worstIn = Math.max(-Infinity, ...shape.inside.map((w) => model.dist(w, p)));
        const worstOut = Math.min(Infinity, ...shape.outside.map((w) => model.dist(w, p)));
        return `[off ${offFace.toFixed(4)} in ${worstIn.toFixed(3)} out ${worstOut.toFixed(3)}]`;
      });
      const ss = shapeStickers[i].map((s) => `{face ${s.face} fold ${s.fold} snapped ${s.snapped < 0 ? '-' : s.snapped.toExponential(1)}${s.ref ? ' ref' : ''}}`);
      lines.push(`   shape ${i}: ${shape.name}${shape.bare ? ' bare' : ''}${shape.absent ? ' absent' : ''} inside ${shape.inside.length} bounds ${shape.bounds.length} ${info.join(' ')} -> ${ss.join(' ')}`);
    });
    // no two stickers share a frame when solved
    const seen = new Map<string, string>();
    for (const s of st) {
      const k = [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])].map((x) => Math.round(x * 1e4) || 0).join(',');
      if (seen.has(k)) lines.push(`   !! ${s.key} and ${seen.get(k)} share a frame`);
      seen.set(k, s.key);
    }
    appendFileSync(file, lines.join('\n') + '\n');
  }
});

it('finds frames that nearly coincide', () => {
  if (MODE !== 'near') return;
  const file = `${OUT}/near.txt`;
  writeFileSync(file, '');
  for (const id of only) {
    const a = adapters.find((x) => x.id === id)!;
    const { model, homes } = contextOf(id);
    const fine = new Map<string, { key: string; depth: number; path: string }>();
    const coarse = new Map<string, string>();
    const lines: string[] = [`== ${id}`];
    let frontier: { s: ReturnType<typeof a.solved>; path: string }[] = [{ s: a.solved(), path: '' }];
    const seen = new Set<string>();
    const depthMax = Number(process.env.ICOSA_DEPTH ?? 2);
    let found = 0;
    for (let depth = 0; depth <= depthMax && found < 12; depth++) {
      const next: typeof frontier = [];
      for (const { s, path } of frontier) {
        const st = a.stickers(s);
        const shapeKey = st.map((x) => [...x.centre, ...x.normal, ...(x.tangent ?? [0, 0, 0])].map((v) => Math.round(v * 1e4) || 0).join(',')).sort().join(';');
        if (seen.has(shapeKey)) continue;
        seen.add(shapeKey);
        st.forEach((x, i) => {
          const v = [...x.centre, ...x.normal, ...(x.tangent ?? [0, 0, 0])];
          const k = v.map((y) => Math.round(y * 1e4) || 0).join(',');
          const c = v.map((y) => Math.round(y * 1e2) || 0).join(',');
          if (!fine.has(k)) {
            fine.set(k, { key: x.key, depth, path });
            const other = coarse.get(c);
            if (other !== undefined && other !== k && found < 12) {
              found++;
              const o = fine.get(other)!;
              const shapeOf = (key: string) => (Number(key.split(':')[0]) < model.pieces.length ? model.pieces[Number(key.split(':')[0])].shape : -1);
              lines.push(`   near: ${k} [${x.key} shape ${shapeOf(x.key)} via "${path}"]  ~  ${other} [${o.key} shape ${shapeOf(o.key)} via "${o.path}"]`);
            } else coarse.set(c, k);
          }
          void i;
          void homes;
        });
        if (depth < depthMax) for (const t of a.tokens) {
          const nx = a.apply(s, t);
          if (nx) next.push({ s: nx, path: `${path} ${t}`.trim() });
        }
      }
      frontier = next;
    }
    lines.push(`   ${fine.size} frames, ${seen.size} shapes seen`);
    appendFileSync(file, lines.join('\n') + '\n');
  }
});

it('looks at one near pair closely', () => {
  if (MODE !== 'pair') return;
  const id = 'mf8-radiolarian';
  const a = adapters.find((x) => x.id === id)!;
  const { model, spec } = contextOf(id);
  const lines: string[] = [];
  const show = (token: string, piece: number) => {
    const s = a.apply(a.solved(), token)!;
    const st = a.stickers(s).filter((x) => x.key.startsWith(`${piece}:`));
    lines.push(`${token} piece ${piece} (shape ${model.pieces[piece].shape}): ${st.map((x) => `${x.key} c=${x.centre.map((v) => v.toFixed(5)).join(',')} n=${x.normal.map((v) => v.toFixed(4)).join(',')}`).join(' | ')}`);
  };
  show('UF-', 104);
  show('UF+', 113);
  show('UF+', 104);
  show('UF-', 113);
  // the true centroid of each sticker of shape 3, by fine sampling of its face
  const shape = model.shapes[3];
  shape.faces.forEach((f, k) => {
    const face = spec.solid.faces[f];
    let n = 0;
    let sum = [0, 0, 0];
    const m = shape.middles[k];
    const step = 0.002;
    for (let x = -0.3; x <= 0.3; x += step) for (let y = -0.3; y <= 0.3; y += step) {
      const p: [number, number, number] = [m[0] + face.u[0] * x + face.w[0] * y, m[1] + face.u[1] * x + face.w[1] * y, m[2] + face.u[2] * x + face.w[2] * y];
      if (spec.solid.faces.some((q, j) => j !== f && dot(q.n, p) > q.d)) continue;
      if (shape.inside.some((w) => model.dist(w, p) > 0) || model.walls.some((_, w) => w < model.cutCount && !shape.inside.includes(w) && model.dist(w, p) < 0)) continue;
      n++;
      sum = [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]];
    }
    lines.push(`shape 3 face ${k}: engine middle ${m.map((v) => v.toFixed(5)).join(',')}; fine centroid ${sum.map((v) => (v / n).toFixed(5)).join(',')} from ${n} points`);
  });
  const s1 = a.solved();
  const stops = (dir: 1 | -1) => s1.stops(model.axes.findIndex((x) => x.name === 'UF'), dir).map((x) => ((x.angle * 180) / Math.PI).toFixed(3));
  lines.push(`stops of UF: cw ${stops(-1).join(' ')}; acw ${stops(1).join(' ')}`);
  writeFileSync(`${OUT}/pair.txt`, lines.join('\n') + '\n');
});

it('counts the turns that their inverse token does not undo', () => {
  if (MODE !== 'inv') return;
  const file = `${OUT}/inv.txt`;
  if (!process.env.ICOSA_APPEND) writeFileSync(file, '');
  const steps = Number(process.env.ICOSA_STEPS ?? 300);
  for (const { id } of ICOSA_PUZZLES) {
    if (only.length ? !only.includes(id) : !contextOf(id).spec.jumbles) continue;
    const a = adapters.find((x) => x.id === id)!;
    const t0 = Date.now();
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const frameKey = (s: ReturnType<typeof a.solved>) => a.stickers(s).map((x) => [...x.centre, ...x.normal, ...(x.tangent ?? [0, 0, 0])].map((v) => Math.round(v * 1e4) || 0).join(',')).join(';');
    let state = a.solved();
    const bad: Record<string, number> = {};
    const kinds = { stepLegal: 0, stopLegal: 0, blocked: 0, stepBad: 0, stopBad: 0, stopBadAfterStep: 0, stopSameAsStep: 0, stopTried: 0 };
    let lastWasStep = false;
    let lastAxis = '';
    const free: number[] = [];
    for (let i = 0; i < steps; i++) {
      const here = frameKey(state);
      const legal: { t: string; nx: ReturnType<typeof a.solved> }[] = [];
      for (const t of a.tokens) {
        const nx = a.apply(state, t);
        if (!nx) {
          kinds.blocked++;
          continue;
        }
        const isStop = /[+-]$/.test(t);
        if (isStop) kinds.stopLegal++;
        else kinds.stepLegal++;
        const back = a.apply(nx, a.inverse[t]);
        const ok = back !== null && frameKey(back) === here;
        if (!ok) {
          if (isStop) {
            kinds.stopBad++;
            if (lastWasStep && t.replace(/[+-]$/, '') === lastAxis) kinds.stopBadAfterStep++;
          } else kinds.stepBad++;
          bad[`${isStop ? 'stop' : 'step'}:${back === null ? 'blocked' : 'elsewhere'}`] = (bad[`${isStop ? 'stop' : 'step'}:${back === null ? 'blocked' : 'elsewhere'}`] ?? 0) + 1;
        }
        if (isStop) {
          kinds.stopTried++;
          const stepTok = t.replace(/[+-]$/, '');
          const viaStep = a.tokens.includes(stepTok) ? a.apply(state, t.endsWith('+') ? stepTok : a.inverse[stepTok]) : null;
          if (viaStep && frameKey(viaStep) === frameKey(nx)) kinds.stopSameAsStep++;
        }
        legal.push({ t, nx });
      }
      free.push(legal.length);
      if (!legal.length) break;
      const pick = legal[Math.floor(rnd() * legal.length)];
      lastWasStep = !/[+-]$/.test(pick.t);
      lastAxis = pick.t.replace(/['+-]+$/, '');
      state = pick.nx;
    }
    appendFileSync(file, `${id}: ${steps} steps, ${((Date.now() - t0) / 1000).toFixed(1)} s; tokens ${a.tokens.length}; mean legal ${(free.reduce((x, y) => x + y, 0) / free.length).toFixed(1)}; ${JSON.stringify(kinds)} ${JSON.stringify(bad)}\n`);
  }
});
