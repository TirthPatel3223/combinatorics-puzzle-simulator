/**
 * Finds the shortest turn sequences that give the sticker colours read off TheCubicle's photo of a real
 * puzzle (read_state.py). A match on all 75 visible stickers checks the cuts and the turns against the
 * real mechanism, independently of the outline fit.
 *
 *   npx vitest run -c tools/elite-skewb/vitest.config.ts match
 */

import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { CORNERS, DEPTHS, type Move, type TurnDir } from '../../src/eliteskewb/geometry';
import { formatMove, parseSequence } from '../../src/eliteskewb/notation';
import { PIECES } from '../../src/eliteskewb/pieces';
import { EliteSkewbState } from '../../src/eliteskewb/state';
import { FACE_NORMALS, type FaceId } from '../../src/puzzle/pieces';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

/** Green top, white front, orange right, and their usual opposites. */
const COLOURS: Readonly<Record<FaceId, string>> = {
  '+y': 'green',
  '-y': 'blue',
  '+z': 'white',
  '-z': 'yellow',
  '+x': 'orange',
  '-x': 'red',
};

interface Seen {
  readonly face: FaceId;
  readonly at: Vec3;
  readonly colour: string;
}

/** Is the surface point inside this piece, on the given face, in the piece's current pose? */
function colourAt(state: EliteSkewbState, face: FaceId, at: Vec3): string {
  const normal = FACE_NORMALS[face];
  const just: Vec3 = [at[0] - normal[0] * 1e-3, at[1] - normal[1] * 1e-3, at[2] - normal[2] * 1e-3];
  for (let i = 0; i < PIECES.length; i++) {
    if (!PIECES[i].stickers.length) continue;
    const m = state.pose(i);
    // the inverse of a rotation is its transpose
    const home: Vec3 = [
      m[0] * just[0] + m[3] * just[1] + m[6] * just[2],
      m[1] * just[0] + m[4] * just[1] + m[7] * just[2],
      m[2] * just[0] + m[5] * just[1] + m[8] * just[2],
    ];
    if (!PIECES[i].poly.faces.every((f) => dot(f.plane.n, home) <= f.plane.d + 1e-9)) continue;
    const sticker = PIECES[i].stickers.find((s) => dot(mat3Vec(m, FACE_NORMALS[s.face]), normal) > 0.5);
    return sticker ? COLOURS[sticker.face] : 'none';
  }
  return 'none';
}

it('finds the turns that give the photographed state', () => {
  const seen = JSON.parse(readFileSync('fit-out/elite-skewb/state.json', 'utf-8')) as Seen[];
  const moves: Move[] = CORNERS.flatMap((_, corner) =>
    DEPTHS.flatMap((depth) => ([1, -1] as TurnDir[]).map((dir) => ({ corner, depth, dir }))),
  );
  let best = { wrong: Infinity, text: '' };
  const matches: string[] = [];
  const search = (state: EliteSkewbState, done: Move[], more: number) => {
    if (more === 0) {
      let wrong = 0;
      for (const s of seen) {
        if (colourAt(state, s.face, s.at) !== s.colour) wrong++;
        if (wrong > Math.max(best.wrong, 0)) return;
      }
      const text = done.map(formatMove).join(' ') || '(solved)';
      if (wrong < best.wrong) best = { wrong, text };
      if (wrong === 0) matches.push(text);
      return;
    }
    for (const move of moves) {
      if (done.length && done[done.length - 1].corner === move.corner && done[done.length - 1].depth === move.depth) continue;
      const next = state.clone();
      next.apply(move);
      search(next, [...done, move], more - 1);
    }
  };
  console.log(`${seen.length} stickers read from the photo`);
  for (let length = 0; length <= 3 && !matches.length; length++) {
    search(EliteSkewbState.solved(), [], length);
    console.log(`${length} turns: best leaves ${best.wrong} stickers wrong (${best.text}); ${matches.length} exact`);
  }
  if (matches.length) console.log(`exact: ${matches.slice(0, 12).join(' | ')}`);
  const state = EliteSkewbState.solved();
  for (const move of parseSequence(best.text === '(solved)' ? '' : best.text)) state.apply(move);
  for (const s of seen) {
    const model = colourAt(state, s.face, s.at);
    if (model !== s.colour) console.log(`differs on ${s.face} at ${s.at.map((v) => v.toFixed(2))}: photo ${s.colour}, model ${model}`);
  }
});
