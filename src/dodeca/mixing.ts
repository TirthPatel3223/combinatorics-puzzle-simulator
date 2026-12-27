import { ChunkMeter, chunkSizes } from '../puzzle/jumble';
import { type Vec3, length, mat3Vec, sub } from '../puzzle/vec';
import { faceDistance } from './cells';
import { type DodecaModel, zoneAt } from './model';
import { type DodecaState, spotsOf } from './state';

/** Two pieces side by side on the outside when solved, and the kinds they are of. */
export interface Pair {
  readonly a: number;
  readonly b: number;
  readonly kind: string;
}
const PAIRS = new WeakMap<DodecaModel, readonly Pair[]>();
export function neighbours(model: DodecaModel): readonly Pair[] {
  let out = PAIRS.get(model);
  if (out) return out;
  const skin = model.pieces.slice(0, model.surface).map((p) => (model.kinds[p.kind].pit ? [] : p.points).filter((q) => (p.solid.ball ? length(q) > p.solid.ball - 0.05 : p.faces.some((f) => faceDistance(p.solid.faces[f], q) > -0.05))));
  const cell = 0.07;
  const at = new Map<string, Map<number, Vec3[]>>();
  const key = (p: Vec3, d: readonly number[]) => p.map((x, i) => Math.floor(x / cell) + d[i]).join();
  skin.forEach((pts, i) => pts.forEach((p) => {
    const k = key(p, [0, 0, 0]);
    const box = at.get(k) ?? at.set(k, new Map()).get(k)!;
    (box.get(i) ?? box.set(i, []).get(i)!).push(p);
  }));
  const touch = new Map<number, number>();
  const n = model.surface;
  skin.forEach((pts, i) => pts.forEach((p) => {
    const near = new Set<number>();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) at.get(key(p, [x, y, z]))?.forEach((qs, j) => {
      if (j > i && !near.has(j) && model.pieces[i].solid === model.pieces[j].solid && qs.some((q) => length(sub(p, q)) < 0.05)) near.add(j);
    });
    near.forEach((j) => touch.set(i * n + j, (touch.get(i * n + j) ?? 0) + 1));
  }));
  // A common side, not only a corner.
  out = [...touch].filter(([k, c]) => c > 0.05 * Math.min(skin[Math.floor(k / n)].length, skin[k % n].length)).map(([k]) => {
    const [a, b] = [Math.floor(k / n), k % n];
    return { a, b, kind: [model.pieces[a].kind, model.pieces[b].kind].sort((x, y) => x - y).map((x) => String.fromCharCode(65 + x)).join('') };
  });
  PAIRS.set(model, out);
  return out;
}

export interface Mixing {
  /** Largest group of pieces still in one frame, as a share of all that move. */
  readonly chunk: number;
  /** Share of solved neighbours still side by side: overall, and for the kind of pair that is worst off. */
  readonly together: number;
  readonly worst: { readonly kind: string; readonly share: number; readonly of: number };
  /** On the calmest side: the share of the commonest colour. */
  readonly calmest: number;
  readonly byKind: ReadonlyMap<string, readonly [number, number]>;
}
const METERS = new WeakMap<DodecaModel, ChunkMeter>();
export function measure(state: DodecaState): Mixing {
  const { model } = state;
  let meter = METERS.get(model);
  if (!meter) METERS.set(model, (meter = new ChunkMeter(model.spec.group)));
  const fixed = (i: number) => model.kinds[model.pieces[i].kind].inside.length === 0 || !!model.kinds[model.pieces[i].kind].pit;
  const moving = Array.from({ length: model.surface }, (_, i) => i).filter((i) => !fixed(i));
  const labels = moving.map((i) => meter.label(state.matrix(i)));
  const byKind = new Map<string, [number, number]>();
  let kept = 0;
  let all = 0;
  for (const p of neighbours(model)) {
    // The fixed centres show the same colour on their own; what counts is what lies beside them.
    const row = byKind.get(p.kind) ?? byKind.set(p.kind, [0, 0]).get(p.kind)!;
    const together = state.orients[p.a] === state.orients[p.b];
    row[1]++;
    all++;
    if (together) {
      row[0]++;
      kept++;
    }
  }
  let worst = { kind: '', share: 0, of: 0 };
  for (const [kind, [k, n]] of byKind) if (k / n > worst.share) worst = { kind, share: k / n, of: n };
  const seen = model.spec.zones.map(() => new Map<number, number>());
  const spots = spotsOf(model);
  for (let i = 0; i < model.surface; i++) for (const s of spots[i]) {
    const p = mat3Vec(state.matrix(i), s.at);
    const zone = zoneAt(model.spec, p);
    seen[zone].set(model.spec.colours[s.zone], (seen[zone].get(model.spec.colours[s.zone]) ?? 0) + 1);
  }
  return {
    chunk: chunkSizes(labels)[0] / labels.length,
    together: kept / all,
    worst,
    calmest: Math.max(...seen.map((m) => (m.size ? Math.max(...m.values()) / [...m.values()].reduce((a, b) => a + b, 0) : 0))),
    byKind,
  };
}
