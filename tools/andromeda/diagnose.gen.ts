/** Where and why a published algorithm fails. `npx vitest run -c tools/andromeda/vitest.config.ts diagnose` */
import { it } from 'vitest';
import { CUT_RADIUS, MM } from '../../src/andromeda/config';
import { AXIS_NAMES, FACE_NORMAL, sphereCenter } from '../../src/andromeda/geometry';
import { shapeSamples } from '../../src/andromeda/samples';
import { mat3Vec } from '../../src/puzzle/vec';
import { formatMove, parseSequence, resolveMove } from '../../src/andromeda/notation';
import { PIECES, SHAPES, faceOfNormal } from '../../src/andromeda/pieces';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';

export const PUBLISHED = {
  L1: "Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl",
  L2: "Ubl Fdl' Luf3' Lub2 Luf3 Fdl Lub2' Ubl'",
  L3: "Bul2 Fdl' Luf3' Lub3' Luf3 Fdl Lub3 Bul2'",
  L4: "Bul2 Fdl' Lub3 Luf3 Lub3' Bul2' Luf3' Fdl",
  R1: "Bdr' Fur2 Rub3 Ruf3 Rub3' Bdr Ruf3 Fur2'",
  R2: "Bdr' Fur2 Ruf3 Rub3 Ruf3' Fur2' Rub3' Bdr",
  C1: "Bul' Ful' (Lub2 Ufl2 Lub2' Ufl2') Ful Bul",
  C2: "Ubl2' Fdl3' (Ufl3 Ful2 Ufl3' Ful2') Fdl3 Ubl2",
};

const deg = (a: number) => ((-a * 180) / Math.PI).toFixed(2);

it.skip('trace', () => {
  const model = new AndromedaModel();
  for (const [name, text] of Object.entries(PUBLISHED)) {
    const state = AndromedaState.solved(model);
    const moves = parseSequence(text);
    console.log(`\n${name}: ${text}`);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const list = state.stops(m.axis, m.dir).map((s) => `${deg(s.angle)}(${s.unlocks.length})`);
      const turn = resolveMove(state, m);
      const blockers = state.blockers(m.axis).map((p) => `${SHAPES[PIECES[p].shape].kind}#${p}`);
      console.log(
        `  ${i + 1}. ${formatMove(m)}: ${turn ? 'turns ' + deg(turn.angle) : 'FAILS'} | stops ${list.join(' ')}${blockers.length ? ' | blocked by ' + blockers.join(' ') : ''}`,
      );
      if (!turn) break;
      state.apply(turn, false);
    }
    console.log(`  cube ${state.isCubeShape()} free ${state.freeAxes().length}/24 e.g. ${AXIS_NAMES[state.freeAxes()[0]]}`);
  }
});

/** The eight stops of a solved cube, in degrees, exact. */
const ANGLES = AndromedaState.solved().stops(0, 1).map((s) => (Math.abs(s.angle) * 180) / Math.PI);

/** Every choice of turn angle for each axis of an algorithm (the later turns on an axis undo it). */
it.skip('search all stop angles', { timeout: 300_000 }, () => {
  const model = new AndromedaModel();
  const solved = AndromedaState.solved(model);
  for (const [name, text] of Object.entries(PUBLISHED)) {
    const moves = parseSequence(text);
    const axes = [...new Set(moves.map((m) => m.axis))];
    const found: string[] = [];
    for (let code = 0; code < 8 ** axes.length; code++) {
      const angleOf = axes.map((_, k) => (Math.floor(code / 8 ** k) % 8));
      const open = new Map<number, number>();
      const state = AndromedaState.solved(model);
      let ok = true;
      for (const m of moves) {
        // The first turn on an axis goes the written way; the next one takes it back.
        const first = open.get(m.axis);
        const sign = first === undefined ? -m.dir : -first;
        if (first === undefined) open.set(m.axis, -m.dir);
        else open.delete(m.axis);
        const a = ANGLES[angleOf[axes.indexOf(m.axis)]];
        if (!state.canTurn(m.axis)) {
          ok = false;
          break;
        }
        const rad = (sign * a * Math.PI) / 180;
        state.apply({ axis: m.axis, angle: rad, c: Math.cos(rad), s: Math.sin(rad) }, false);
      }
      if (!ok || !state.isCubeShape()) continue;
      const c: Record<string, number> = {};
      PIECES.forEach((p, i) => {
        if (state.pose[i] !== solved.pose[i]) c[SHAPES[p.shape].kind] = (c[SHAPES[p.shape].kind] ?? 0) + 1;
      });
      if (!Object.keys(c).length) continue;
      found.push(`${axes.map((x, k) => `${AXIS_NAMES[x]}=${ANGLES[angleOf[k]].toFixed(0)}`).join(' ')} ${JSON.stringify(c)}`);
    }
    console.log(`\n${name} (${found.length}): ${text}\n  ${found.join('\n  ')}`);
  }
});

/** The corrected readings, and where each one carries the stickers (face to face). */
const CORRECTED = {
  L1: "Ubl Fdl' Lub2 Luf3 Lub2' Ubl' Luf3' Fdl",
  L2: "Ubl Fdl' Luf3 Lub2 Luf3' Fdl Lub2' Ubl'",
  L3: "Bul2 Fdl' Luf3 Lub3' Luf3' Fdl Lub3 Bul2'",
  L4: "Bul2 Fdl' Lub3' Luf3 Lub3 Bul2' Luf3' Fdl",
  R1: "Bdr' Fur2 Rub3 Ruf3' Rub3' Bdr Ruf3 Fur2'",
  R2: "Bdr' Fur2 Ruf3' Rub3 Ruf3 Fur2' Rub3' Bdr",
};

it.skip('cycles', () => {
  const model = new AndromedaModel();
  const solved = AndromedaState.solved(model);
  for (const [name, text] of Object.entries(CORRECTED)) {
    const state = AndromedaState.solved(model);
    for (const m of parseSequence(text)) state.apply(resolveMove(state, m)!);
    // The piece now in slot j came from home slot i; the leaf shows which face it left and reached.
    const moves: string[] = [];
    PIECES.forEach((p, i) => {
      if (SHAPES[p.shape].kind !== 'leaf' || state.pose[i] === solved.pose[i]) return;
      const m = state.matrix(i);
      const n = FACE_NORMAL[SHAPES[p.shape].faces[0]];
      moves.push(`${p.stickers[0].color}->${faceOfNormal(mat3Vec(m, n))}`);
    });
    console.log(name, 'cube', state.isCubeShape(), 'free', state.freeAxes().length, 'leaf', moves.join(' '));
  }
});

/** How far the blocking pieces of each failing move reach across the cut, in millimetres. */
it('depths', () => {
  const model = new AndromedaModel();
  for (const [name, text] of Object.entries(PUBLISHED)) {
    const state = AndromedaState.solved(model);
    for (const m of parseSequence(text)) {
      const turn = resolveMove(state, m);
      if (turn) {
        state.apply(turn, false);
        continue;
      }
      const c = sphereCenter(m.axis);
      const depths = state.blockers(m.axis).map((p) => {
        const pts = shapeSamples()[PIECES[p].shape].pts;
        const r = state.matrix(p);
        let inside = 0;
        let outside = 0;
        for (let i = 0; i < pts.length; i += 3) {
          const w = mat3Vec(r, [pts[i], pts[i + 1], pts[i + 2]]);
          const d = Math.hypot(w[0] - c[0], w[1] - c[1], w[2] - c[2]) - CUT_RADIUS;
          inside = Math.max(inside, -d);
          outside = Math.max(outside, d);
        }
        return `${SHAPES[PIECES[p].shape].kind} ${(Math.min(inside, outside) / MM).toFixed(1)}`;
      });
      console.log(`${name} ${formatMove(m)} blocked; each piece reaches past the cut by (mm): ${depths.join(', ')}`);
      break;
    }
  }
});
