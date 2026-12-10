/**
 * Which turn explains a frame of the real puzzle? Needs fit-out/andromeda/verify/fit.py to have
 * written the camera and the frame's samples. Every legal turn after the known ones competes.
 * `PHOTO=f827 KNOWN="Bul2 Fdl'" npx vitest run -c tools/andromeda/vitest.config.ts real`
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUT_RADIUS } from '../../src/andromeda/config';
import { AXES, FACE_NORMAL, sphereCenter } from '../../src/andromeda/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/andromeda/notation';
import { hitPiece } from '../../src/andromeda/pick';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import { type Vec3, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

const DIR = 'fit-out/andromeda/verify';
/** Which photo, the turns known to come before, and how many more to search for. */
const NAME = process.env.PHOTO ?? 'f827';
const KNOWN = process.env.KNOWN ?? "Bul2 Fdl'";
const HOLD = Number(process.env.HOLD ?? 22);
/** The colours the fit gives the faces: white up, red front, blue right, and their opposites. */
const COLOUR: Record<string, string> = { R: 'B', L: 'G', U: 'W', D: 'Y', F: 'R', B: 'O' };

function camera() {
  const cam = JSON.parse(readFileSync(`${DIR}/${NAME}.camera.json`, 'utf8')) as { R: number[][]; eye: Vec3; f: number; c: [number, number] };
  const centres = AXES.map((_, i) => sphereCenter(i));
  const ray = (u: number, v: number): Vec3 => {
    const d = [(u - cam.c[0]) / cam.f, (v - cam.c[1]) / cam.f, 1];
    const n = Math.hypot(...d);
    return [0, 1, 2].map((j) => (cam.R[0][j] * d[0] + cam.R[1][j] * d[1] + cam.R[2][j] * d[2]) / n) as unknown as Vec3;
  };
  /** The colour seen at a pixel; 'K' for grooves and for anything that is not a sticker. */
  const predict = (state: AndromedaState, u: number, v: number): string => {
    const hit = hitPiece(state, cam.eye, ray(u, v));
    if (!hit) return 'K';
    const local = mat3Vec(mat3Transpose(state.matrix(hit.piece)), hit.point);
    const piece = PIECES[hit.piece];
    const faces = SHAPES[piece.shape].faces;
    for (let k = 0; k < faces.length; k++) {
      const n = FACE_NORMAL[faces[k]];
      if (local[0] * n[0] + local[1] * n[1] + local[2] * n[2] <= 1 - 1e-6) continue;
      const groove =
        local.map(Math.abs).sort()[1] > 0.955 ||
        centres.some((c) => Math.abs(Math.hypot(local[0] - c[0], local[1] - c[1], local[2] - c[2]) - CUT_RADIUS) < 0.05);
      return groove ? 'K' : COLOUR[piece.stickers[k].color];
    }
    return 'K';
  };
  return { eye: cam.eye, ray, predict };
}

/** The 24 rotations of the cube, as relabellings of the axes. */
const HOLDS = (() => {
  const HOLDS: number[][] = [];
  const unit = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const x of unit) {
    for (const y of unit) {
      if (x.some((v, i) => v && y[i])) continue;
      const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      HOLDS.push(
        AXES.map((a) => {
          const r = [0, 1, 2].map((i) => x[i] * a[0] + y[i] * a[1] + z[i] * a[2]);
          return AXES.findIndex((b) => Math.hypot(r[0] - b[0], r[1] - b[1], r[2] - b[2]) < 1e-6);
        }),
      );
    }
  }
  return HOLDS;
})();

it('real photo', { timeout: 3_600_000 }, () => {
  const cam = camera();
  const samples = JSON.parse(readFileSync(`${DIR}/${NAME}.json`, 'utf8')) as [number, number, string][];
  const predict = (state: AndromedaState, i: number) => cam.predict(state, samples[i][0], samples[i][1]);

  /** Grooves and colours weigh the same. */
  const score = (state: AndromedaState, step: number) => {
    const wrong = [0, 0];
    const n = [0, 0];
    for (let i = 0; i < samples.length; i += step) {
      const k = samples[i][2] === 'K' ? 0 : 1;
      n[k]++;
      if (predict(state, i) !== samples[i][2]) wrong[k]++;
    }
    return (wrong[0] / n[0] + wrong[1] / n[1]) / 2;
  };

  const model = new AndromedaModel();
  interface Found {
    state: AndromedaState;
    hold: number;
    text: string[];
    s: number;
  }
  const grow = (from: Found): Found[] =>
    from.state.legalTurns().map((turn) => {
      const state = from.state.clone();
      state.apply(turn, false);
      // Name the turn the way the holder would.
      const move = nameTurn(from.state, turn);
      const text = [...from.text, formatMove({ ...move, axis: HOLDS[from.hold].indexOf(move.axis) })];
      return { state, hold: from.hold, text, s: 1 };
    });

  const roots = [HOLD].map((h): Found => {
    const hold = HOLDS[h];
    const state = AndromedaState.solved(model);
    for (const m of parseSequence(KNOWN)) state.apply(resolveMove(state, { ...m, axis: hold[m.axis] })!, false);
    return { state, hold: h, text: KNOWN.split(' '), s: 1 };
  });
  const rank = (list: Found[], step: number, keep: number) => {
    for (const f of list) f.s = score(f.state, step);
    return list.sort((a, b) => a.s - b.s).slice(0, keep);
  };
  const show = (title: string, list: Found[]) =>
    console.log(`${title}\n${list.map((f) => `  ${f.text.join(' ')} (hold ${f.hold}) ${(100 * score(f.state, 1)).toFixed(1)}`).join('\n')}`);

  const [root] = roots;
  const next = grow(root);
  for (const f of next) f.s = score(f.state, 4);
  const top = next.sort((a, b) => a.s - b.s).slice(0, 12);
  for (const f of top) f.s = score(f.state, 1);
  console.log(`${NAME}: nothing more turned ${(100 * score(root.state, 1)).toFixed(1)}; of ${next.length} legal turns, best:`);
  for (const f of top.sort((a, b) => a.s - b.s).slice(0, 8)) {
    console.log(`  ${f.text.at(-1)}  ${(100 * f.s).toFixed(1)}`);
  }
});


/** Draws what the camera of the frame would see after `KNOWN` and each of `DRAW` (comma separated). */
it('render', { timeout: 600_000 }, () => {
  const cam = camera();
  const model = new AndromedaModel();
  const out: Record<string, string[]> = {};
  const pixels: [number, number][] = [];
  for (let v = 150; v < 720; v += 2) for (let u = 250; u < 830; u += 2) pixels.push([u, v]);
  for (const extra of (process.env.DRAW ?? "Luf3,Luf3'").split(',')) {
    const state = AndromedaState.solved(model);
    for (const m of parseSequence(`${KNOWN} ${extra}`)) state.apply(resolveMove(state, { ...m, axis: HOLDS[HOLD][m.axis] })!, false);
    out[`${KNOWN} ${extra}`] = pixels.map(([u, v]) => (hitPiece(state, cam.eye, cam.ray(u, v)) ? cam.predict(state, u, v) : '.'));
  }
  writeFileSync(`${DIR}/${NAME}.render.json`, JSON.stringify(out));
});

/** How far has the cap of `AXIS` turned? Every angle, not only the stops. Clockwise from outside. */
it('sweep', { timeout: 600_000 }, () => {
  const cam = camera();
  const samples = JSON.parse(readFileSync(`${DIR}/${NAME}.json`, 'utf8')) as [number, number, string][];
  const model = new AndromedaModel();
  const state = AndromedaState.solved(model);
  for (const m of parseSequence(KNOWN)) state.apply(resolveMove(state, { ...m, axis: HOLDS[HOLD][m.axis] })!, false);
  const axis = HOLDS[HOLD][parseSequence(process.env.AXIS ?? 'Luf')[0].axis];
  const some = state.legalTurns().find((t) => t.axis === axis)!;
  const found: [number, number][] = [];
  for (let deg = 0; deg < 360; deg += 2) {
    const next = state.clone();
    const angle = (-deg * Math.PI) / 180;
    next.apply({ ...some, angle, c: Math.cos(angle), s: Math.sin(angle) }, false);
    const wrong = [0, 0];
    const n = [0, 0];
    for (const [u, v, colour] of samples) {
      const k = colour === 'K' ? 0 : 1;
      n[k]++;
      if (cam.predict(next, u, v) !== colour) wrong[k]++;
    }
    found.push([deg, 50 * (wrong[0] / n[0] + wrong[1] / n[1])]);
  }
  found.sort((a, b) => a[1] - b[1]);
  console.log(`${NAME} ${process.env.AXIS ?? 'Luf'} best angles: ${found.slice(0, 5).map(([d, s]) => `${d}° (${s.toFixed(1)})`).join(', ')}`);
});
