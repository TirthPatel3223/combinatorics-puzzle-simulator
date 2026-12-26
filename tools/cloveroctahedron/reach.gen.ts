/**
 * Where one piece can go if nothing else were in the way: its orientations under every stop angle the puzzle
 * offers, and which of them are places of the octahedron. A kind that reaches none can never change places.
 *   DEPTH=6 npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts reach
 */
import { it } from 'vitest';
import { rotation } from '../../src/curvy/orient';
import { AXES, AXIS_NAMES, OCTA_ROTATIONS } from '../../src/cloveroctahedron/geometry';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { seededRng } from '../../src/cloveroctahedron/rng';
import { CloverOctModel, CloverOctState } from '../../src/cloveroctahedron/state';
import { length, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';

const DEPTH = Number(process.env.DEPTH ?? 6);
const LIMIT = Number(process.env.LIMIT ?? 6000);
const ONLY = process.env.KIND?.split(',').map(Number);

it('reach', () => {
  const model = new CloverOctModel();
  const rng = seededRng(3);
  const angles = new Map<string, number>();
  for (let w = 0; w < 6; w++) {
    const s = CloverOctState.solved(model);
    for (let i = 0; i < 60; i++) {
      const free = s.freeAxes();
      const k = free[Math.floor(rng() * free.length)];
      const stops = s.stops(k, 1);
      stops.forEach((x) => angles.set(x.angle.toFixed(4), (angles.get(x.angle.toFixed(4)) ?? 0) + 1));
      if (stops.length) s.apply(stops[Math.floor(rng() * stops.length)].turn);
    }
  }
  const common = [...angles].sort((a, b) => b[1] - a[1]);
  console.log('stop angles', common.length, common.slice(0, 24).map(([a, n]) => `${((Number(a) * 180) / Math.PI).toFixed(1)}:${n}`).join(' '));
  const use = common.slice(0, Number(process.env.ANGLES ?? 11)).map(([a]) => Number(a));
  const base = CloverOctState.solved(model);
  const exact = [...new Map(base.stops(0, 1).map((x) => [x.angle.toFixed(4), x.angle])).values()];
  const list = use.map((a) => exact.find((e) => Math.abs(e - a) < 1e-3) ?? a);
  // Angles that are sums of the exact stops, so that orientations meet again exactly.
  const T = exact.find((e) => Math.abs((e * 180) / Math.PI - 94.5315) < 0.01)!;
  const exactOf = (a: number) => {
    for (let m = -8; m <= 8; m++) for (const h of [0, Math.PI]) {
      const v = (((m * T + h) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      if (Math.abs(v - a) < 2e-4) return v;
    }
    return null;
  };
  const turnAngles = list.map(exactOf).filter((x): x is number => x !== null);
  console.log('used', turnAngles.map((a) => ((a * 180) / Math.PI).toFixed(2)).join(' '), 'dropped', list.length - turnAngles.length);
  const rot = AXES.map((a) => turnAngles.map((t) => model.table.intern(rotation(a, Math.cos(t), Math.sin(t)))));
  SHAPES.forEach((shape, k) => {
    if (ONLY && !ONLY.includes(k)) return;
    const own = PIECES.map((p, i) => ({ p, i })).filter((x) => x.p.shape === k);
    const sym = OCTA_ROTATIONS.filter((g) => length(sub(mat3Vec(g, shape.seed), shape.seed)) < 1e-6);
    const homes = new Map<number, number>();
    own.forEach(({ p, i }) => sym.forEach((g) => homes.set(model.table.intern(mat3Mul(p.orientation, g)), i)));
    const start = model.solvedOrientIds[own[0].i];
    const seen = new Set([start]);
    let level: Array<{ id: number; path: string }> = [{ id: start, path: '' }];
    const found = new Map<number, string>();
    const sizes: number[] = [];
    let discs = 0;
    for (let d = 1; d <= DEPTH && level.length && seen.size < LIMIT; d++) {
      const next: typeof level = [];
      for (const n of level) {
        const r = model.relation(k, n.id);
        discs |= r.inside;
        if (seen.size > LIMIT) break;
        for (let a = 0; a < 24; a++) {
          if (!(r.inside & (1 << a))) continue;
          rot[a].forEach((q, ti) => {
            const id = model.table.mul(q, n.id);
            if (seen.has(id)) return;
            seen.add(id);
            const path = `${n.path} ${AXIS_NAMES[a]}@${((turnAngles[ti] * 180) / Math.PI).toFixed(0)}`;
            const h = homes.get(id);
            if (h !== undefined && !found.has(h)) found.set(h, path);
            next.push({ id, path });
          });
        }
      }
      sizes.push(next.length);
      level = next;
    }
    console.log(`${shape.name}: ${own.length} places, reaches ${found.size}; discs ever carrying it ${[...Array(24).keys()].filter((a) => discs & (1 << a)).length}; new orientations by depth ${sizes.join()}`);
    [...found].slice(0, 4).forEach(([h, p]) => console.log(`    -> ${h - own[0].i}: ${p}`));
  });
}, 600000);
