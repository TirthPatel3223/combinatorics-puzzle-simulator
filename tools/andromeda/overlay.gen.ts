/** Piece id per pixel of the fitted video camera, solved state, for overlaying cut lines. */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { hitPiece } from '../../src/andromeda/pick';
import { AndromedaState } from '../../src/andromeda/state';
import type { Vec3 } from '../../src/puzzle/vec';

const DIR = 'fit-out/andromeda/verify';

it('overlay', { timeout: 600_000 }, () => {
  const cam = JSON.parse(readFileSync(`${DIR}/camera.json`, 'utf8')) as { R: number[][]; eye: Vec3; f: number; c: [number, number] };
  const state = AndromedaState.solved();
  const ids: number[][] = [];
  for (let v = 0; v < 398; v++) {
    const row: number[] = [];
    for (let u = 0; u < 482; u++) {
      const d = [(u - cam.c[0]) / cam.f, (v - cam.c[1]) / cam.f, 1];
      const n = Math.hypot(d[0], d[1], d[2]);
      const dir = [0, 1, 2].map((j) => (cam.R[0][j] * d[0] + cam.R[1][j] * d[1] + cam.R[2][j] * d[2]) / n) as unknown as Vec3;
      row.push(hitPiece(state, cam.eye, dir)?.piece ?? -1);
    }
    ids.push(row);
  }
  writeFileSync(`${DIR}/ids.json`, JSON.stringify(ids));
});
