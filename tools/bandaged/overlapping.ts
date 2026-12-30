/**
 * Meshes of the Overlapping Cube family for layover.py, in the poses of the photos and with other radii of the ball.
 *   npx vite-node tools/bandaged/overlapping.ts [radius...]      no radius: the app's own
 * Also prints how well every solid closes up.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { volumeOf } from '../../src/bandaged/ball';
import type { BandagedId } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { parseTurns } from '../../src/bandaged/notation';
import { buildPieces } from '../../src/bandaged/render/build';
import { specOf } from '../../src/bandaged/specs';
import { State, move } from '../../src/bandaged/state';

/** Name of the pose, and the turns from the solved puzzle to it. */
const POSES: readonly (readonly [BandagedId, string, string])[] = [
  ['tony-ball-in-cube', '', ''], ['tony-ball-in-cube', '@chequer', 'M2 E2 S2'],
  ['tony-v-dome-cube', '', ''], ['tony-v-dome-cube', '@base', 'D2'],
  ['tony-v-robot-cube', '', ''], ['tony-v-robot-cube', '@head', 'U'], ['tony-v-robot-cube', '@plain', "E'"], ['tony-v-robot-cube', '@other', 'U2 E2'], ['tony-v-robot-cube', '@half', 'E'],
  ['tony-trophy-infinity-cube', '', ''],
];
const out = 'fit-out/bandaged/mesh/';
mkdirSync(out, { recursive: true });
const sizes: (string | null)[] = argv.slice(2).filter((x) => Number(x) > 0);
for (const size of sizes.length ? sizes : [null]) for (const id of new Set(POSES.map((p) => p[0]))) {
  const spec = specOf(id, size);
  const model = new Model(spec);
  const built = buildPieces(model);
  let least = Infinity;
  let open = 0;
  built.forEach((b, i) => {
    if (model.pieces[i].hidden) return;
    least = Math.min(least, volumeOf(b.positions, b.indices));
    if (!model.pieces[i].kind.startsWith('ball')) return;
    // Every edge of a closed solid is walked once each way, by place.
    const edges = new Map<string, number>();
    const at = (v: number) => [0, 1, 2].map((a) => Math.round(b.positions[3 * v + a] * 1e4)).join();
    for (let t = 0; t < b.indices.length; t += 3) for (let k = 0; k < 3; k++) {
      const [p, q] = [at(b.indices[t + k]), at(b.indices[t + ((k + 1) % 3)])];
      if (p === q) continue;
      const [key, way] = p < q ? [`${p}|${q}`, 1] : [`${q}|${p}`, -1];
      edges.set(key, (edges.get(key) ?? 0) + way);
    }
    if ([...edges.values()].some((x) => x !== 0)) open++;
  });
  console.log(id, size ?? 'own', 'pieces', model.visible, 'triangles', built.reduce((n, b) => n + b.indices.length / 3, 0), 'least volume', least.toFixed(4), 'ball parts that do not close', open);
  for (const [, pose, alg] of POSES.filter((p) => p[0] === id)) {
    const s = State.solved(model);
    for (const t of parseTurns(model, alg)) if (!s.apply(t)) throw new Error('blocked');
    const p: number[] = [];
    const c: number[] = [];
    const piece: number[] = [];
    built.forEach((b, i) => {
      const m = s.motion(i);
      for (let k = 0; k < b.indices.length; k++) {
        const v = b.indices[k];
        p.push(...move(m, [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]]).map((x) => +x.toFixed(4)));
        if (k % 3 === 0) (c.push(b.paint[v]), piece.push(i));
      }
    });
    writeFileSync(`${out}${id}${pose}${size ? `~${size}` : ''}.json`, JSON.stringify({ p, c, piece, colors: spec.colors, plastic: spec.look.plastic, middle: [0, 0, 0], radius: model.radius, paint: true }));
  }
}
