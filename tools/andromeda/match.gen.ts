/**
 * Reads the turns in a video of another simulator: for every frame, which legal turn of our engine
 * reproduces it? `VIDEO=petal npx vitest run -c tools/andromeda/vitest.config.ts match`
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { formatMove, nameTurn } from '../../src/andromeda/notation';
import { hitPiece } from '../../src/andromeda/pick';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { FACE_NORMAL } from '../../src/andromeda/geometry';
import { AndromedaModel, AndromedaState, type Turn } from '../../src/andromeda/state';
import { type Vec3, mat3Transpose, mat3Vec } from '../../src/puzzle/vec';

const DIR = 'fit-out/andromeda/verify';
/** Face letter to the video's colour (PeteTheGeek196 / zergosaur scheme). */
const COLOUR: Record<string, string> = { F: 'G', U: 'Y', L: 'P', B: 'B', R: 'R', D: 'O' };

type Sample = [number, number, string];

it.each((process.env.VIDEO ?? 'petal').split(','))('match %s', { timeout: 3_600_000 }, (name) => {
  const cam = JSON.parse(readFileSync(`${DIR}/${name}.camera.json`, 'utf8')) as { R: number[][]; eye: Vec3; f: number; c: [number, number] };
  const frames = JSON.parse(readFileSync(`${DIR}/${name}.json`, 'utf8')) as Sample[][];
  const ray = ([u, v]: Sample): Vec3 => {
    const d = [(u - cam.c[0]) / cam.f, (v - cam.c[1]) / cam.f, 1];
    const n = Math.hypot(d[0], d[1], d[2]);
    return [0, 1, 2].map((j) => (cam.R[0][j] * d[0] + cam.R[1][j] * d[1] + cam.R[2][j] * d[2]) / n) as unknown as Vec3;
  };

  const predict = (state: AndromedaState, s: Sample): string => {
    const dir = ray(s);
    const hit = hitPiece(state, cam.eye, dir);
    if (!hit) {
      // Nothing but the core, or past the cube altogether.
      const b = cam.eye[0] * dir[0] + cam.eye[1] * dir[1] + cam.eye[2] * dir[2];
      const c = cam.eye[0] ** 2 + cam.eye[1] ** 2 + cam.eye[2] ** 2 - 0.69 ** 2;
      return b * b > c ? 'x' : 'bg';
    }
    const m = state.matrix(hit.piece);
    const local = mat3Vec(mat3Transpose(m), hit.point);
    const piece = PIECES[hit.piece];
    const faces = SHAPES[piece.shape].faces;
    for (let k = 0; k < faces.length; k++) {
      const n = FACE_NORMAL[faces[k]];
      if (local[0] * n[0] + local[1] * n[1] + local[2] * n[2] > 1 - 1e-6) return COLOUR[piece.stickers[k].color];
    }
    return 'x';
  };

  /** Share of samples the state gets wrong; gives up early once past `limit`. */
  const error = (state: AndromedaState, frame: Sample[], step: number, limit = 1): number => {
    let wrong = 0;
    let n = 0;
    const allowed = limit * Math.ceil(frame.length / step);
    for (let i = 0; i < frame.length; i += step) {
      n++;
      if (predict(state, frame[i]) !== frame[i][2]) wrong++;
      if (wrong > allowed) return 1;
    }
    return wrong / n;
  };

  const model = new AndromedaModel();
  // Drop repeats: a frame that hardly differs from the one before shows no turn.
  const shown = frames.filter((frame, f) => {
    if (!f) return true;
    const before = new Map(frames[f - 1].map((s) => [`${s[0]},${s[1]}`, s[2]]));
    return frame.filter((s) => before.has(`${s[0]},${s[1]}`) && before.get(`${s[0]},${s[1]}`) !== s[2]).length > frame.length * 0.004;
  });

  interface Path {
    state: AndromedaState;
    total: number;
    lines: string[];
    drawn: string[][];
  }
  const draw = (state: AndromedaState, frame: Sample[]) => frame.map((x) => predict(state, x));
  const start = AndromedaState.solved(model);
  const solvedError = error(start, shown[0], 1);
  let beam: Path[] = [{ state: start, total: 0, lines: [`solved frame: ${(100 * solvedError).toFixed(1)}% wrong`], drawn: [draw(start, frames[0])] }];
  for (let f = 1; f < shown.length; f++) {
    const before = new Map(shown[f - 1].map((s) => [`${s[0]},${s[1]}`, s[2]]));
    const key = shown[f].filter((s, i) => before.get(`${s[0]},${s[1]}`) !== s[2] || i % 8 === 0);
    const grown: Path[] = [];
    for (const path of beam) {
      let best = 1;
      const candidates = path.state.legalTurns().map((turn) => {
        const next = path.state.clone();
        next.apply(turn, false);
        const rough = error(next, key, 3, best + 0.12);
        best = Math.min(best, rough);
        return { turn, next, rough };
      });
      for (const { turn, next } of candidates.sort((a, b) => a.rough - b.rough).slice(0, 5)) {
        const err = error(next, shown[f], 1);
        const label = formatMove(nameTurn(path.state, turn));
        const deg = ((-turn.angle * 180) / Math.PI).toFixed(1);
        grown.push({
          state: next,
          total: path.total + err,
          lines: [...path.lines, `frame ${f}: ${label} (cw ${deg}) ${(100 * err).toFixed(1)}% wrong, free axes ${next.freeAxes().length}`],
          drawn: [...path.drawn, draw(next, shown[f])],
        });
      }
    }
    const seen = new Set<string>();
    beam = grown
      .sort((a, b) => a.total - b.total)
      .filter((p) => !seen.has(p.state.pose.join()) && !!seen.add(p.state.pose.join()))
      .slice(0, 6);
  }
  const [win] = beam;
  const state = win.state;
  const report = [...win.lines];
  const closing = state.legalTurns().find((turn) => {
    const next = state.clone();
    next.apply(turn, false);
    return next.isCubeShape();
  });
  report.push(
    `end: cube ${state.isCubeShape()}, free ${state.freeAxes().length}` +
      (closing && !state.isCubeShape() ? `; one more turn (${formatMove(nameTurn(state, closing))}) restores the cube shape` : ''),
  );
  console.log(`== ${name}\n${report.join('\n')}`);
  const predicted = win.drawn;
  writeFileSync(`${DIR}/${name}.shown.json`, JSON.stringify(shown));
  writeFileSync(`${DIR}/${name}.pred.json`, JSON.stringify(predicted));
  writeFileSync(`${DIR}/${name}.txt`, report.join('\n'));
});
