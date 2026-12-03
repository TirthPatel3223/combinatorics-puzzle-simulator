/**
 * Differential test of the exporter's memoised resolver (curvy.ts) against the unmodified engine.
 *
 * Random free-jumbling walks are played from solved with the app's own `resolveTurn` (each step proposes
 * one of the 36 tokens uniformly and makes it if it is legal). At random points along each walk, every
 * token is resolved both ways, and the exact reverse of the last turn is checked with `turnCheck` both
 * ways. Legality, the exact angle and the set of moving pieces must agree everywhere; any difference is
 * a bug in the exporter.
 *
 * Run (one variant, or both when VARIANT is unset):
 *   DIFFERENTIAL=1 STATES=10000 VARIANT=curvy-copter npx vitest run --config tools/export/partial/vitest.config.ts differential
 * Writes tools/export/out/partial/differential-<variant>.json (or to EXPORT_DIR).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EDGES } from '../../../src/curvy/geometry';
import { type AppliedTurn, resolveTurn } from '../../../src/curvy/notation';
import { CurvyState } from '../../../src/curvy/state';
import { mulberry32 } from '../../../src/puzzle/moves';
import { ALL_TOKENS, CurvyTables, type CurvyVariant, VARIANTS, tokenName } from './curvy';

const STATES = Number(process.env.STATES ?? 10_000);
const SEED = Number(process.env.SEED ?? 20261120);
const OUT = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial');
const variants = (process.env.VARIANT ? [process.env.VARIANT] : Object.keys(VARIANTS)) as CurvyVariant[];

it.skipIf(process.env.DIFFERENTIAL !== '1')('the memoised resolver equals resolveTurn and turnCheck on random states', () => {
  mkdirSync(OUT, { recursive: true });
  for (const variant of variants) {
    if (!(variant in VARIANTS)) throw new Error(`unknown VARIANT ${variant}`);
    const t0 = performance.now();
    const tables = new CurvyTables(variant);
    const model = tables.model; // the app's model: the engine below plays on it, unmodified
    const rng = mulberry32(SEED + (variant === 'curvy-copter' ? 0 : 1));
    let states = 0;
    let tokens = 0;
    let legal = 0;
    let reverses = 0;
    let walks = 0;
    let engineMs = 0;
    let memoMs = 0;
    const mismatches: unknown[] = [];
    let mismatchCount = 0;
    const depthSeen = new Map<number, number>();

    const compare = (st: CurvyState, last: AppliedTurn, step: number) => {
      const s = tables.fromEngine(st);
      for (let ti = 0; ti < ALL_TOKENS.length; ti++) {
        const n = ALL_TOKENS[ti];
        const axis = EDGES.indexOf(n.edge);
        const e0 = performance.now();
        const want = resolveTurn(st, n);
        const e1 = performance.now();
        const got = tables.resolve(s, axis, Math.floor(ti % 3));
        memoMs += performance.now() - e1;
        engineMs += e1 - e0;
        tokens++;
        let bad = '';
        if (want.ok !== (got !== null)) bad = `engine ${want.ok ? 'allows' : 'blocks'} it, the resolver ${got ? 'allows' : 'blocks'} it`;
        else if (want.ok && got) {
          legal++;
          const wm = [...want.moving].sort((a, b) => a - b).join(',');
          const gm = [...got.moving].sort((a, b) => a - b).join(',');
          if (Math.abs(want.turn.angle - got.angle) > 1e-9) bad = `angle ${want.turn.angle} vs ${got.angle}`;
          else if (wm !== gm) bad = `moving pieces ${wm} vs ${gm}`;
          else if (tables.findTurn(axis, want.turn.c, want.turn.s) !== got.turn) bad = 'different exact turn';
        }
        if (bad) {
          mismatchCount++;
          if (mismatches.length < 30) mismatches.push({ walk: walks, step, token: tokenName(n), problem: bad });
        }
      }
      // the exact reverse of the last turn, as the app's undo makes it
      const axis = EDGES.indexOf(last.edge);
      const want = st.turnCheck(last.edge, -last.angle).ok;
      const got = tables.turnCheck(s, axis, -last.angle);
      reverses++;
      if (want !== got) {
        mismatchCount++;
        if (mismatches.length < 30) mismatches.push({ walk: walks, step, reverse: `${last.edge} by ${(-last.angle * 180) / Math.PI}°`, engine: want, resolver: got });
      }
      states++;
    };

    while (states < STATES) {
      const st = CurvyState.solved(model);
      const depth = 1 + Math.floor(rng() * 60);
      let last: AppliedTurn | null = null;
      let made = 0;
      for (let k = 0; k < 4 * depth && made < depth && states < STATES; k++) {
        const n = ALL_TOKENS[Math.floor(rng() * ALL_TOKENS.length)];
        const r = resolveTurn(st, n);
        if (!r.ok) continue;
        st.apply(r.turn, false);
        last = r.turn;
        made++;
        if (rng() < 0.2 || made === depth) {
          compare(st, last, made);
          depthSeen.set(made, (depthSeen.get(made) ?? 0) + 1);
        }
      }
      walks++;
    }
    const report = {
      variant,
      states,
      walks,
      tokens_compared: tokens,
      legal_tokens: legal,
      reverse_checks: reverses,
      mismatches: mismatchCount,
      examples: mismatches,
      engine_ms_per_token: engineMs / tokens,
      resolver_ms_per_token: memoMs / tokens,
      seconds: (performance.now() - t0) / 1000,
      r2_findings: tables.r2,
      memo: tables.memoSizes(),
      depth_histogram: Object.fromEntries([...depthSeen.entries()].sort((a, b) => a[0] - b[0])),
    };
    writeFileSync(join(OUT, `differential-${variant}.json`), JSON.stringify(report, null, 1) + '\n');
    console.log(
      `${variant}: ${states} states (${walks} walks), ${tokens} tokens (${legal} legal), ${reverses} reverse checks: ` +
        `${mismatchCount} mismatches; engine ${report.engine_ms_per_token.toFixed(2)} ms/token, resolver ${report.resolver_ms_per_token.toFixed(3)} ms/token; ` +
        `R2 findings ${JSON.stringify(Object.fromEntries(Object.entries(tables.r2).map(([k, f]) => [k, f.count])))}`,
    );
    expect(mismatchCount, JSON.stringify(mismatches.slice(0, 5))).toBe(0);
  }
});
