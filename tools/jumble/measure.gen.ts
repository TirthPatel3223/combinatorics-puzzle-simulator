/**
 * How far out of shape each jumbling puzzle's scramble ends, and how much of it still turns.
 *   npx vitest run -c tools/jumble/vitest.config.ts measure --reporter=verbose --silent=false
 *   ONLY=skewby N=10 to pick puzzles / seeds.
 */
import { it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { ChunkMeter, chunkSizes } from '../../src/puzzle/jumble';
import { CUBE_ROTATIONS } from '../../src/skewbycopter/pieces';
import { TD_ROTATIONS } from '../../src/biyiniao/geometry';
import * as skC from '../../src/skewbycopter/pieces';
import { generateScramble as skG } from '../../src/skewbycopter/scramble';
import { SkewbyState } from '../../src/skewbycopter/state';
import * as twC from '../../src/twinsskewb/pieces';
import { generateScramble as twG } from '../../src/twinsskewb/scramble';
import { TwinsState } from '../../src/twinsskewb/state';
import * as exC from '../../src/skewbyextreme/pieces';
import { generateScramble as exG } from '../../src/skewbyextreme/scramble';
import { ExtremeState } from '../../src/skewbyextreme/state';
import { buildModel as cuB } from '../../src/curvy/pieces';
import { generateCurvyScramble } from '../../src/curvy/scramble';
import { faceOf as cuFace } from '../../src/curvy/geometry';
import { buildModel as deB } from '../../src/deceth/pieces';
import { generateScramble as deG } from '../../src/deceth/scramble';
import { faceOf as deFace } from '../../src/deceth/geometry';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import * as anP from '../../src/andromeda/pieces';
import { generateScramble as anG } from '../../src/andromeda/scramble';
import { AjMorphixModel, AjMorphixState } from '../../src/ajmorphix/state';
import * as ajP from '../../src/ajmorphix/pieces';
import { scramble as ajG } from '../../src/ajmorphix/scramble';
import { BiYiNiaoModel, BiYiNiaoState } from '../../src/biyiniao/state';
import * as biP from '../../src/biyiniao/pieces';
import { scramble as biG } from '../../src/biyiniao/scramble';
import { ButterflowerModel, ButterflowerState } from '../../src/butterflower/state';
import * as buP from '../../src/butterflower/pieces';
import { scramble as buG } from '../../src/butterflower/scramble';
import { FlowerCopterModel, FlowerCopterState } from '../../src/flowercopter/state';
import * as flP from '../../src/flowercopter/pieces';
import { scramble as flG } from '../../src/flowercopter/scramble';
import { MasterCloverModel, MasterCloverState } from '../../src/masterclover/state';
import * as mcP from '../../src/masterclover/pieces';
import { scramble as mcG } from '../../src/masterclover/scramble';
import { ShuangFeiYanModel, ShuangFeiYanState } from '../../src/shuangfeiyan/state';
import * as shP from '../../src/shuangfeiyan/pieces';
import { scramble as shG } from '../../src/shuangfeiyan/scramble';
import { SunflowerModel, SunflowerState } from '../../src/sunflower/state';
import * as suP from '../../src/sunflower/pieces';
import { scramble as suG } from '../../src/sunflower/scramble';
import { generateBaguaScramble } from '../../src/bagua/scramble';
import { generateSunScramble } from '../../src/sun/scramble';
import { generateScramble as inG } from '../../src/insanity/scramble';
import { generateQuantumScramble } from '../../src/quantum4/scramble';
import { QuantumState } from '../../src/quantum4/state';
import * as quP from '../../src/quantum4/pieces';
import { generateHexScramble } from '../../src/hexastar/scramble';
import { HexState } from '../../src/hexastar/state';
import { generatePuppetScramble } from '../../src/puppet/scramble';
import { PuppetState } from '../../src/puppet/state';
import { MIXUP_CATALOG } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { scrambleMixup } from '../../src/mixup/scramble';
import { buildModel as mxB } from '../../src/skewbmixup1/pieces';
import { generateScramble as mxG } from '../../src/skewbmixup1/scramble';
import { Mixup1State } from '../../src/skewbmixup1/state';
import { buildModel as poB } from '../../src/polaris/pieces';
import { generateScramble as poG } from '../../src/polaris/scramble';
import { PolarisState } from '../../src/polaris/state';
import { buildModel as drB } from '../../src/dreidel/pieces';
import { generateScramble as drG } from '../../src/dreidel/scramble';
import { DreidelState } from '../../src/dreidel/state';

interface Result { mats?: Mat3[]; off: number; total: number; free: number; axes: number; turns: number; }
const flat = (v: Vec3) => v.some((x) => Math.abs(Math.abs(x) - 1) < 1e-4);
const NORMAL: Record<string, Vec3> = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
const cubic = (m: Mat3) => m.every((x) => Math.abs(x) < 1e-5 || Math.abs(Math.abs(x) - 1) < 1e-5);
const all = (n: number, f: (i: number) => Mat3): Mat3[] => Array.from({ length: n }, (_, i) => f(i));
const PUZZLES: Record<string, (seed: number) => Result> = {};

for (const [name, B, G, S] of [
  ['skewbycopter', skC, skG, SkewbyState], ['twinsskewb', twC, twG, TwinsState], ['skewbyextreme', exC, exG, ExtremeState],
] as any[]) {
  let model: any;
  PUZZLES[name] = (seed) => {
    model ??= B.buildModel();
    const s = G(model, mulberry32(seed));
    const st = S.solved(model);
    for (const t of s.turns) st.apply(t);
    return { mats: all(model.pieces.length, (i) => st.matrix(i)), off: st.displaced().length, total: model.pieces.length, free: st.freeTurns().length, axes: 20, turns: s.turns.length };
  };
}
for (const v of ['cc', 'plus'] as const) {
  let model: any;
  PUZZLES['curvy-' + v] = (seed) => {
    model ??= cuB(v);
    const s = generateCurvyScramble(model, mulberry32(seed));
    const st = s.state;
    const out = new Set(st.protruding());
    model.pieces.forEach((_: unknown, i: number) => { if (st.stickerNormals(i).some((n: Vec3) => !cuFace(n))) out.add(i); });
    return { mats: all(model.pieces.length, (i) => st.matrix(i)), off: out.size, total: model.pieces.length, free: st.freeEdges?.().length ?? -1, axes: 12, turns: s.turns.length };
  };
}
let dm: any;
PUZZLES['deceth-jumble'] = (seed) => {
  dm ??= deB();
  const s = deG(dm, mulberry32(seed), 'jumble');
  const out = new Set(s.state.protruding());
  dm.pieces.forEach((_: unknown, i: number) => { if (s.state.stickerNormals(i).some((n: Vec3) => !deFace(n))) out.add(i); });
  return { mats: all(dm.pieces.length, (i) => (s.state as any).matrix(i)), off: out.size, total: dm.pieces.length, free: s.state.freeEdges().length, axes: 12, turns: s.turns.length };
};
for (const [name, M, S, P, G] of [
  ['andromeda', AndromedaModel, AndromedaState, anP, anG], ['ajmorphix', AjMorphixModel, AjMorphixState, ajP, ajG],
  ['biyiniao', BiYiNiaoModel, BiYiNiaoState, biP, biG], ['butterflower', ButterflowerModel, ButterflowerState, buP, buG],
  ['flowercopter', FlowerCopterModel, FlowerCopterState, flP, flG], ['masterclover', MasterCloverModel, MasterCloverState, mcP, mcG],
  ['shuangfeiyan', ShuangFeiYanModel, ShuangFeiYanState, shP, shG], ['sunflower', SunflowerModel, SunflowerState, suP, suG],
] as any[]) {
  let model: any;
  PUZZLES[name] = (seed) => {
    model ??= new M();
    const s = G(model, mulberry32(seed));
    const st = S.solved(model);
    for (const t of s.turns) st.apply(t, false);
    let off = 0; let total = 0;
    const pl = model.placements ?? P.PIECES;
    pl.forEach((p: any, i: number) => {
      const faces = P.SHAPES[p.shape].faces;
      if (!faces?.length) return;
      total++;
      if (name === 'ajmorphix') return;
      const m = st.matrix(i);
      if (faces.some((f: any) => !flat(mat3Vec(m, (typeof f === 'number' ? Object.values([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])[f] : NORMAL[f]) as Vec3)))) off++;
    });
    if (name === 'ajmorphix') off = st.outOfShapeCount();
    const fr = st.freeCuts?.() ?? st.freeAxes();
    const vis = pl.map((_: any, i: number) => i).filter((i: number) => P.SHAPES[pl[i].shape].faces?.length);
    return { mats: vis.map((i: number) => st.matrix(i)), off, total, free: fr.size ?? fr.length, axes: name === 'andromeda' || name === 'sunflower' || name === 'masterclover' || name === 'ajmorphix' ? 24 : name === 'biyiniao' ? 12 : name === 'shuangfeiyan' ? 16 : 20, turns: s.turns.length };
  };
}
for (const [name, g] of [['bagua', (s: number) => generateBaguaScramble(s)], ['sun', (s: number) => generateSunScramble('standard', s)], ['sun-bandaged', (s: number) => generateSunScramble('bandaged', s)]] as any[]) {
  PUZZLES[name] = (seed) => {
    const s = g(seed); const st = s.state as any;
    let off = 0;
    st.pieces.forEach((_: unknown, i: number) => { if (!cubic(st.orients.get(st.orientIdx[i]))) off++; });
    const free = ['U', 'D', 'F', 'B', 'R', 'L'].filter((f) => st.legalStepsForFace(f).length).length;
    return { mats: all(st.pieces.length, (i) => st.orients.get(st.orientIdx[i])), off, total: st.pieces.length, free, axes: 6, turns: s.moves.length };
  };
}
PUZZLES.insanity = (seed) => {
  const s = inG(undefined, seed);
  return { off: s.state.protrudingCount(), total: 38, free: s.state.freeAxes().length, axes: 6, turns: s.turns.length };
};
for (const v of ['v1', 'v2', 'v3', 'v4'] as const) PUZZLES['quantum-' + v] = (seed) => {
  const mv = generateQuantumScramble(seed, v);
  const st: any = new QuantumState(quP.getPieceSet(v).pieces);
  for (const m of mv) st.applyMut ? st.applyMut(m) : st.apply(m);
  return { mats: st.pieces.filter((p: any) => p.surface).map((p: any) => st.orientation(p.id)), off: st.protruding(), total: st.pieces.filter((p: any) => p.surface).length, free: 18 - st.blockedAxes().size, axes: 18, turns: mv.length };
};
PUZZLES.hexastar = (seed) => {
  const mv = generateHexScramble(seed); const st = new HexState();
  for (const m of mv) st.applyMut(m);
  return { mats: st.pieces.map((p) => st.orientation(p.id) as Mat3), off: st.protruding(), total: st.pieces.length, free: st.unlockedHalves().length, axes: 12, turns: mv.length };
};
for (const v of ['v1', 'v2'] as const) PUZZLES['puppet-' + v] = (seed) => {
  const s = generatePuppetScramble(v, seed); const st = PuppetState.solved(v);
  for (const m of s.moves) st.apply(m, false);
  return { off: st.protrudingCount(), total: (st as any).pieces.length, free: new Set(st.legalMoves(false, false).map((m) => m.axis)).size, axes: 6, turns: s.moves.length };
};
for (const spec of MIXUP_CATALOG) PUZZLES['mixup:' + spec.id] = (seed) => {
  const st = MixupState.solved(spec);
  const mv = scrambleMixup(st, undefined, seed);
  let off = 0;
  st.pieces.forEach((_, i) => { if (!cubic(st.getPieceMatrix(i))) off++; });
  const free = st.slices.filter((s) => [1, -1, 2, 3, 4, 6].some((k) => st.checkTurn(s.id, k).ok)).length;
  return { mats: all(st.pieces.length, (i) => st.getPieceMatrix(i)), off, total: st.pieces.length, free, axes: st.slices.length, turns: mv.length };
};
for (const v of [2, 3] as const) { let model: any; PUZZLES['skewbmixup' + v] = (seed) => {
  model ??= mxB(v); const s = mxG(model, mulberry32(seed)); const st = Mixup1State.solved(model);
  for (const t of s.turns) st.apply(t);
  return { mats: all(model.pieces.length, (i) => st.matrix(i)), off: st.protrudingSectors(), total: model.sectorIds.length, free: st.freeTurns().length, axes: 20, turns: s.turns.length };
}; }
let pm: any;
PUZZLES.polaris = (seed) => {
  pm ??= poB(); const s = poG(pm, mulberry32(seed)); const st = PolarisState.solved(pm);
  for (const t of s.turns) st.apply(t);
  let off = 0; for (const o of st.orient) if (o >= 24) off++;
  return { mats: all(pm.pieces.length, (i) => st.matrix(i)), off, total: pm.pieces.length, free: st.freeTurns().length, axes: 16, turns: s.turns.length };
};
let rm: any;
PUZZLES.dreidel = (seed) => {
  rm ??= drB(); const s = drG(rm, mulberry32(seed)); const st = DreidelState.solved(rm);
  for (const t of s.turns) st.apply(t);
  return { mats: all(rm.pieces.length, (i) => st.matrix(i)), off: st.askew().length, total: rm.pieces.length, free: st.freeTurns().length, axes: st.freeTurns().length, turns: s.turns.length };
};

const only = process.env.ONLY?.split(',');
const N = Number(process.env.N ?? 12);
const lines: string[] = [];
for (const [name, run] of Object.entries(PUZZLES)) {
  if (only && !only.some((o) => name.includes(o))) continue;
  it(name, () => {
    try {
      const rs: Result[] = []; const t0 = performance.now();
      // Slow puzzles get fewer seeds (at least two), so the whole table takes about a minute.
      for (let k = 0; k < N && (k < 2 || performance.now() - t0 < 12_000); k++) rs.push(run(1000 + k * 7919));
      const group = /ajmorphix|biyiniao|shuangfeiyan/.test(name) ? TD_ROTATIONS : CUBE_ROTATIONS;
      const meter = new ChunkMeter(group);
      const chunk = rs.filter((r) => r.mats).map((r) => { const c = chunkSizes(r.mats!.map((m) => meter.label(m))); return { a: (100 * c[0]) / r.mats!.length, n: c.length }; }).sort((a, b) => a.a - b.a);
      const ch = chunk.length ? `chunk% min ${chunk[0].a.toFixed(0)} med ${chunk[chunk.length >> 1].a.toFixed(0)} max ${chunk[chunk.length - 1].a.toFixed(0)} n ${(chunk.reduce((s, c) => s + c.n, 0) / chunk.length).toFixed(0)}  ` : '';
      const pct = rs.map((r) => (100 * r.off) / r.total).sort((a, b) => a - b);
      const avg = (f: (r: Result) => number) => rs.reduce((s, r) => s + f(r), 0) / rs.length;
      lines.push(`${name.padEnd(32)} off% min ${pct[0].toFixed(0).padStart(3)} med ${pct[pct.length >> 1].toFixed(0).padStart(3)} max ${pct[pct.length - 1].toFixed(0).padStart(3)}  ${ch}free ${avg((r) => r.free).toFixed(1)}/${rs[0].axes}  turns ${avg((r) => r.turns).toFixed(0)}  ${((performance.now() - t0) / rs.length).toFixed(0)} ms`);
    } catch (e) { lines.push(`${name.padEnd(32)} ERROR ${(e as Error).message}`); }
    console.log(lines[lines.length - 1]);
  });
}
