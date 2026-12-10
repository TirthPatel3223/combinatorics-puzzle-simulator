/** The corner and parity sequences of the notes (pages 5 and 6), which diagnose.gen.ts does not cover. */
import { it } from 'vitest';
import { CUT_RADIUS, MM } from '../../src/andromeda/config';
import { AXES, sphereCenter } from '../../src/andromeda/geometry';
import { formatMove, parseSequence, resolveMove } from '../../src/andromeda/notation';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { shapeSamples } from '../../src/andromeda/samples';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import { rotation } from '../../src/curvy/orient';
import { mat3Vec } from '../../src/puzzle/vec';

const SEQUENCES: Record<string, string> = {
  'corners left cw': "(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'",
  'corners left ccw': "Ufr (Ufl' Ful Ufl Ful') Ufr' (Ful Ufl' Ful' Ufl)",
  'corners right cw': "(Ufr Fur' Ufr' Fur) Ful (Fur' Ufr Fur Ufr') Ful'",
  'corners right ccw': "Ful (Ufr Fur' Ufr' Fur) Ful' (Fur' Ufr Fur Ufr')",
  'twist 1': "[Ufl' Ful Ufl Ful'] X 2 Ufr [Ful Ufl' Ful' Ufl] X 2 Ufr'",
  'twist 2': "Ufr [Ufl' Ful Ufl Ful'] X 2 Ufr' [Ful Ufl' Ful' Ufl] X 2",
  'parity 1': "Ful2 Ufr3' Ful2' Ufr3 Ful' Ufl Ful2 Ufl' Ufl2.5' Ful' Ufl2.5",
  'parity 2': "Ufl Ful2' Ufl' Ful Ufl2.5' Ful2 Ufl2.5 Ufr Ful3 Ufr' Ful2.5' Ufr2' Ful3 Fur3",
};

const model = new AndromedaModel();

/** How far the deepest-reaching of the blocking pieces is past the cut, in millimetres. */
function depth(state: AndromedaState, axis: number): string {
  const c = sphereCenter(axis);
  return state
    .blockers(axis)
    .map((p) => {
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
    })
    .join(', ');
}

/** A turn by any angle, clockwise from outside the axis. */
function turnBy(state: AndromedaState, axis: number, deg: number) {
  const angle = (-deg * Math.PI) / 180;
  state.apply({ axis, angle, c: Math.cos(angle), s: Math.sin(angle) }, false);
}

/**
 * Plays a sequence. A move written "2.5" turns by `half` degrees in its direction. Returns where it
 * stopped, or the final state.
 */
function play(text: string, half: number) {
  const state = AndromedaState.solved(model);
  const flat = text
    .replace(/\[([^\]]*)\] X 2/g, '$1 $1')
    .replace(/[()]/g, ' ')
    .trim()
    .split(/\s+/);
  for (let i = 0; i < flat.length; i++) {
    const half25 = /^([A-Za-z]{3})2\.5('?)$/.exec(flat[i]);
    const move = parseSequence(half25 ? half25[1] + half25[2] : flat[i])[0];
    if (half25) {
      if (!state.canTurn(move.axis)) return { state, failed: i, move: flat[i], why: depth(state, move.axis) };
      turnBy(state, move.axis, move.dir * half);
      continue;
    }
    const turn = resolveMove(state, move);
    if (!turn) {
      const why = state.canTurn(move.axis) ? 'free, but has no such stop' : depth(state, move.axis);
      return { state, failed: i, move: formatMove(move), why };
    }
    state.apply(turn, false);
  }
  return { state, failed: -1, move: '', why: '' };
}

const petalsOff = (state: AndromedaState) => {
  const solved = AndromedaState.solved(model);
  const count: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    const kind = SHAPES[p.shape].kind;
    if (state.pose[i] !== solved.pose[i]) count[kind] = (count[kind] ?? 0) + 1;
  });
  return JSON.stringify(count);
};

it('the rest', { timeout: 600_000 }, () => {
  for (const [name, text] of Object.entries(SEQUENCES)) {
    if (!text.includes('2.5')) {
      const r = play(text, 0);
      console.log(
        r.failed < 0
          ? `${name}: plays, cube ${r.state.isCubeShape()}, free ${r.state.freeAxes().length}, displaced ${petalsOff(r.state)}`
          : `${name}: move ${r.failed + 1} ${r.move} stops: ${r.why}`,
      );
      continue;
    }
    // Which angle can "2.5" be?
    const results: [number, ReturnType<typeof play>][] = [];
    for (let half = 100; half <= 200; half += 0.5) results.push([half, play(text, half)]);
    const whole = results.filter(([, r]) => r.failed < 0);
    const cube = whole.filter(([, r]) => r.state.isCubeShape());
    const furthest = results.reduce((a, b) => ((b[1].failed < 0 ? 99 : b[1].failed) > (a[1].failed < 0 ? 99 : a[1].failed) ? b : a));
    console.log(`${name}: plays through at ${whole.length ? whole.map(([h]) => h).join(' ') : 'no angle'}; cube shape at ${cube.map(([h]) => h).join(' ') || 'none'}`);
    if (!whole.length) console.log(`  gets furthest at ${furthest[0]} deg: move ${furthest[1].failed + 1} ${furthest[1].move} stops: ${furthest[1].why}`);
    for (const [h, r] of cube.slice(0, 3)) console.log(`  at ${h}: free ${r.state.freeAxes().length}, displaced ${petalsOff(r.state)}`);
  }
});

/** Do the parity fixes play with some primes the other way round, and which angle is "2.5"? */
it('parity', { timeout: 600_000 }, () => {
  for (const name of ['parity 1', 'parity 2']) {
    const words = SEQUENCES[name].split(' ');
    const found: { flips: number; half: number; text: string; cube: boolean; displaced: string }[] = [];
    let deepest = 0;
    for (let half = 100; half <= 200; half += 1) {
      const walk = (i: number, state: AndromedaState, flips: number, used: string[]) => {
        deepest = Math.max(deepest, i);
        if (i === words.length) {
          found.push({ flips, half, text: used.join(' '), cube: state.isCubeShape(), displaced: petalsOff(state) });
          return;
        }
        const half25 = /^([A-Za-z]{3})2\.5('?)$/.exec(words[i]);
        const move = parseSequence(half25 ? half25[1] + half25[2] : words[i])[0];
        for (const flip of [false, true]) {
          const dir = (flip ? -move.dir : move.dir) as 1 | -1;
          const next = state.clone();
          if (half25) {
            if (!next.canTurn(move.axis)) continue;
            turnBy(next, move.axis, dir * half);
          } else {
            const turn = resolveMove(next, { ...move, dir });
            if (!turn) continue;
            next.apply(turn, false);
          }
          const word = flip ? (words[i].endsWith("'") ? words[i].slice(0, -1) : `${words[i]}'`) : words[i];
          if (flips + +flip <= 4) walk(i + 1, next, flips + +flip, [...used, word]);
        }
      };
      walk(0, AndromedaState.solved(model), 0, []);
    }
    const cube = found.filter((f) => f.cube).sort((a, b) => a.flips - b.flips);
    console.log(`${name}: ${words.length} moves, got to move ${deepest}; ${found.length} playable variants, ${cube.length} end in cube shape`);
    const seen = new Set<string>();
    for (const f of (cube.length ? cube : found.sort((a, b) => a.flips - b.flips))) {
      if (seen.has(f.text)) continue;
      seen.add(f.text);
      console.log(`  ${f.flips} flips, 2.5 = ${f.half}: ${f.text}  ${f.displaced}`);
      if (seen.size === 5) break;
    }
  }
});

/**
 * The same with blocked turns forced: a blocking piece either stays or rides along ("pushing past").
 * What does the sequence do then, and how deep are the blocks forced through?
 */
it('forced', { timeout: 600_000 }, () => {
  const usual = [0, 65.19, 130.38, 164.44];
  for (const name of ['parity 1', 'parity 2']) {
    const words = SEQUENCES[name].split(' ');
    for (const ride of [false, true]) {
      let best = { score: Infinity, line: '' };
      for (let half = 100; half <= 200; half += 1) {
        const state = AndromedaState.solved(model);
        const forced: string[] = [];
        for (let i = 0; i < words.length; i++) {
          const half25 = /^([A-Za-z]{3})2\.5('?)$/.exec(words[i]);
          const move = parseSequence(half25 ? half25[1] + half25[2] : words[i])[0];
          const turn = half25 ? null : resolveMove(state, move);
          if (turn) {
            state.apply(turn, false);
            continue;
          }
          const deg = move.dir * (half25 ? half : usual[move.stop]);
          const blockers = state.blockers(move.axis);
          if (blockers.length) forced.push(`${i + 1} ${words[i]} (${depth(state, move.axis)})`);
          const angle = (-deg * Math.PI) / 180;
          const poses = blockers.map((p) => state.pose[p]);
          state.apply({ axis: move.axis, angle, c: Math.cos(angle), s: Math.sin(angle) }, false);
          if (ride) {
            const q = model.table.intern(rotation(AXES[move.axis], Math.cos(angle), Math.sin(angle)));
            blockers.forEach((p, k) => (state.pose[p] = model.table.mul(q, poses[k])));
          }
        }
        const solved = AndromedaState.solved(model);
        const off = PIECES.filter((_, i) => state.pose[i] !== solved.pose[i]).length;
        const out = PIECES.filter((_, i) => state.pose[i] >= 24).length;
        const score = out * 1000 + off;
        if (score < best.score) {
          best = { score, line: `2.5 = ${half}: out of cube shape ${out}, displaced ${petalsOff(state)}; forced ${forced.join(' | ')}` };
        }
      }
      console.log(`${name}, blockers ${ride ? 'ride along' : 'stay'}: ${best.line}`);
    }
  }
});

/**
 * Parity fix 1 with every angle open: A B A' B'  C D E D'  F G F', where a primed letter undoes its
 * partner exactly. Is there any strict-legal choice that ends in cube shape with petals moved?
 */
it('open angles', { timeout: 600_000 }, () => {
  const pattern = ['A:Ful', 'B:Ufr', "A'", "B'", 'C:Ful', 'D:Ufl', 'E:Ful', "D'", 'F:Ufl', 'G:Ful', "F'"];
  const solved = AndromedaState.solved(model);
  const found = new Map<string, number>();
  const chosen = new Map<string, { axis: number; angle: number }>();
  let tried = 0;
  const walk = (i: number, state: AndromedaState) => {
    tried++;
    if (i === pattern.length) {
      if (!state.isCubeShape()) return;
      if (!PIECES.some((p, k) => SHAPES[p.shape].kind === 'petal' && state.pose[k] !== solved.pose[k])) return;
      const key = petalsOff(state);
      found.set(key, (found.get(key) ?? 0) + 1);
      return;
    }
    const [letter, name] = pattern[i].split(':');
    if (!name) {
      const t = chosen.get(letter[0])!;
      if (!state.canTurn(t.axis)) return;
      const next = state.clone();
      next.apply({ axis: t.axis, angle: -t.angle, c: Math.cos(t.angle), s: -Math.sin(t.angle) }, false);
      walk(i + 1, next);
      return;
    }
    const axis = parseSequence(name)[0].axis;
    for (const turn of state.legalTurns()) {
      if (turn.axis !== axis) continue;
      chosen.set(letter, turn);
      const next = state.clone();
      next.apply(turn, false);
      walk(i + 1, next);
    }
  };
  walk(0, AndromedaState.solved(model));
  console.log(`open angles: ${tried} positions tried; cube-shape results with petals moved:`);
  for (const [key, n] of [...found].sort((a, b) => a[0].length - b[0].length).slice(0, 8)) console.log(`  ${key} x${n}`);
});
