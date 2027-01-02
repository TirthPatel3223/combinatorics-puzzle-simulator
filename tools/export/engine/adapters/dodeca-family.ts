/**
 * Every puzzle of src/dodeca (DODECA_IDS): the Pyraminx Crystal, the Starminxes, the Curvy and Constrained Megaminxes, the
 * Bauhinia, Helicopter, Petal, Clover and Andromeda dodecahedra and balls, the Hanoiminxes, the Multi Dodecahedra and the Crazy
 * Megaminxes. One engine for all of them: model.ts finds the pieces from the cuts, state.ts turns them.
 *
 * Played with that engine and nothing else. A token is the turn a click makes (app.ts `nextTurn`), and it is blocked exactly
 * when `DodecaState.apply` says so: a piece lies across the cut, or a face of a constrained puzzle is at its stop.
 *
 * Tokens:
 *   `U` / `U'`   one step of the grip clockwise / anticlockwise (`stepTurn`; a grip of two steps is one token). Offered where
 *                the app offers it: always on a puzzle that neither jumbles nor has extra stops, and on the others when the
 *                panel has the switch between steps and stops.
 *   `U+` / `U-`  where the puzzle jumbles or the grip has more stops than steps: to the next stop clockwise / anticlockwise
 *                (`stops(...)[0]`). On a jumbling puzzle the angle depends on the state, so the harness splits the token.
 *
 * Stickers: one for every colour area of every piece that shows (`spotsOf`, the engine's own list, which its solved test
 * reads), key `${piece}:${zone}`. The engine finds a piece as a cloud of points, so the middle of an area is a mean of
 * sampled points and is only near the place that the piece's symmetry asks for. Left like that, a centre turned a fifth in
 * place or an edge flipped would come to lie a hair beside its old stickers and count as a new position. So the pieces are
 * first sorted into forms by the cuts that bound them (exact, as in icosa-family.ts): a rotation that takes one piece's
 * cuts, sides and faces into another's and its areas near the other's makes them the same form. The first piece of a form
 * has its points averaged over all such rotations onto itself, and every other piece of the form takes these over. Then
 * equal-looking places give equal numbers.
 *
 * Normal: the face's, on a flat-faced solid; on a ball the direction from the centre through the sticker.
 *
 * Tangent, only where pieces can come to rest turned by something else than a symmetry (the puzzle jumbles, or a grip has
 * extra stops): a piece with one sticker whose point lies on the line of its normal gets the direction to one of the cuts
 * that bound it, at the angle times the order of the piece's own symmetry about that line, so that a turn in place nobody
 * can see gives the same frame and any other a different one.
 *
 * Hidden state: a piece of the surface that shows no colour area (the pits of a puzzle one looks into, a bare piece) can
 * still lie across a cut and block, so it gets one pseudo-sticker in the colour `hidden` at its middle. The cells that only
 * fill the inside (past `model.surface`) never block and are left out.
 */
import { DODECA_IDS, type DodecaId } from '../../../../src/dodeca/ids';
import { type DodecaModel, type Piece, dodecaModel } from '../../../../src/dodeca/model';
import { distanceTo } from '../../../../src/dodeca/region';
import { DodecaState, type Turn, spotsOf } from '../../../../src/dodeca/state';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** Two areas of two pieces this near each other (after the rotation) are the same area. */
const NEAR = 0.05;
const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** A cut that bounds a piece, and the side the piece is on. */
interface Wall {
  readonly a: Vec3;
  readonly shape: string;
  readonly isIn: boolean;
}
/** What a piece is bounded by: enough to tell whether a rotation lays it onto another. */
export interface Form {
  readonly body: number;
  readonly walls: readonly Wall[];
  readonly faces: ReadonlyArray<{ readonly n: Vec3; readonly d: number; readonly r: number }>;
  readonly centre: Vec3;
}

/** A right-handed frame on two directions that are not parallel, as the columns of a matrix. */
function frameOn(a: Vec3, b: Vec3): Mat3 {
  const u = normalize(sub(b, scale(a, dot(a, b))));
  const w = cross(a, u);
  return [a[0], u[0], w[0], a[1], u[1], w[1], a[2], u[2], w[2]];
}

/** Every rotation that lays the first form onto the second: cuts onto like cuts, side for side, faces onto like faces. */
export function congruences(from: Form, to: Form): Mat3[] {
  if (from.body !== to.body || from.walls.length !== to.walls.length || from.faces.length !== to.faces.length) return [];
  if (Math.abs(length(from.centre) - length(to.centre)) > 0.03) return [];
  const [A, B] = [from.walls, to.walls];
  const like = (p: Wall, q: Wall) => p.isIn === q.isIn && p.shape === q.shape;
  // two directions that fix a rotation: two cuts, or a cut and a face
  const dirs = (f: Form) => [...f.walls.map((w) => ({ a: w.a, wall: w, face: -1 })), ...f.faces.map((x, face) => ({ a: x.n, wall: null as Wall | null, face }))];
  const [DA, DB] = [dirs(from), dirs(to)];
  const a1 = DA[0];
  const a2 = DA.find((q) => Math.abs(dot(q.a, a1?.a ?? [0, 0, 1])) < 1 - 1e-6);
  if (!a1 || !a2) return [];
  const sameSort = (p: (typeof DA)[number], q: (typeof DA)[number]) =>
    p.wall && q.wall ? like(p.wall, q.wall) : !p.wall && !q.wall && Math.abs(from.faces[p.face].d - to.faces[q.face].d) < 1e-9 && Math.abs(from.faces[p.face].r - to.faces[q.face].r) < 1e-9;
  const back = mat3Transpose(frameOn(a1.a, a2.a));
  const out: Mat3[] = [];
  for (const b1 of DB) {
    if (!sameSort(a1, b1)) continue;
    for (const b2 of DB) {
      if (!sameSort(a2, b2) || Math.abs(dot(b1.a, b2.a) - dot(a1.a, a2.a)) > 1e-9) continue;
      const r = mat3Mul(frameOn(b1.a, b2.a), back);
      if (!A.every((q) => B.some((p) => like(p, q) && dot(mat3Vec(r, q.a), p.a) > 1 - 1e-7))) continue;
      if (!from.faces.every((f) => to.faces.some((g) => Math.abs(f.d - g.d) < 1e-9 && Math.abs(f.r - g.r) < 1e-9 && dot(mat3Vec(r, f.n), g.n) > 1 - 1e-7))) continue;
      if (length(sub(mat3Vec(r, from.centre), to.centre)) > NEAR) continue;
      if (!out.some((o) => o.every((x, i) => Math.abs(x - r[i]) < 1e-7))) out.push(r);
    }
  }
  return out;
}

/** A function of the normal alone: two unit vectors that span the sticker's plane. */
function planeOf(n: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
}
/** The tangent of a sticker whose outline repeats m times round its normal: the direction t at m times its angle. */
function foldTangent(n: Vec3, t: Vec3, m: number): Vec3 {
  const [u, w] = planeOf(n);
  const phi = m * Math.atan2(dot(t, w), dot(t, u));
  return add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi)));
}

/** A sticker in its piece's home pose. */
interface Home {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly ref?: Vec3;
  readonly fold: number;
  readonly part: string;
}
/** The stickers of a form, on its first piece: `zone` -1 is the hidden one. */
interface Pattern {
  readonly form: Form;
  readonly spots: ReadonlyArray<{ readonly at: Vec3; readonly normal: Vec3 | null; readonly ref?: Vec3; readonly fold: number }>;
  readonly symmetries: number;
  readonly shown: boolean;
}

class Puzzle {
  readonly model: DodecaModel;
  readonly colours: string[] = [];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  private readonly moves = new Map<string, (state: DodecaState) => Turn | null>();
  private readonly homes: Home[][] = [];
  private readonly known: Map<number, StickerFrame[]>[];

  constructor(readonly id: DodecaId) {
    const model = (this.model = dodecaModel(id));
    const { spec, grips, pieces, surface, caps, kinds } = model;

    // ---- tokens: what a click makes
    const stopped = (g: (typeof grips)[number]) => spec.jumbles || !!g.stops;
    const halves = (spec.jumbles && grips[0].order > 1) || grips.some((g) => g.stops);
    for (const g of grips) {
      if (g.order > 1 && (!stopped(g) || halves)) {
        if (g.order === 2) this.token(g.id, g.id, (state) => state.stepTurn(g.index, 1));
        else {
          this.token(g.id, `${g.id}'`, (state) => state.stepTurn(g.index, 1));
          this.token(`${g.id}'`, g.id, (state) => state.stepTurn(g.index, -1));
        }
      }
      if (stopped(g)) {
        this.token(`${g.id}+`, `${g.id}-`, (state) => state.stops(g.index, 1)[0] ?? null);
        this.token(`${g.id}-`, `${g.id}+`, (state) => state.stops(g.index, -1)[0] ?? null);
      }
    }

    // ---- colours
    const colourOf = new Map<string, number>();
    const colour = (name: string): number => {
      if (!colourOf.has(name)) {
        colourOf.set(name, this.colours.length);
        this.colours.push(name);
      }
      return colourOf.get(name)!;
    };
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

    // ---- forms and stickers
    const capShape = caps.map((c) => JSON.stringify({ ...c.region, n: c.body }));
    const formOf = (p: Piece): Form => ({
      body: kinds[p.kind].body,
      walls: p.cuts.filter((c) => c >= 0).map((c) => ({ a: caps[c].n, shape: capShape[c], isIn: distanceTo(caps[c].region, p.centre) < 0 })),
      faces: p.solid.ball ? [] : p.faces.filter((f) => f >= 0).map((f) => ({ n: p.solid.faces[f].n, d: p.solid.faces[f].d, r: p.solid.faces[f].r ?? 0 })),
      centre: p.centre,
    });
    const loose = spec.jumbles || grips.some((g) => g.stops);
    const spots = spotsOf(model);
    const patterns: Pattern[] = [];
    let [tangents, hidden, symmetric] = [0, 0, 0];
    const kindsLeft = new Set<number>();
    /** The places of a piece's stickers: its colour areas, or its middle if it shows none. */
    const placesOf = (p: Piece): Vec3[] => (spots[p.id].length ? spots[p.id].map((s) => s.at) : [p.centre]);
    /** For every place of `from`, the place of `to` that the rotation lays it on; null if one has none. */
    const matching = (r: Mat3, from: readonly Vec3[], to: readonly Vec3[]): number[] | null => {
      if (from.length !== to.length) return null;
      const used = new Set<number>();
      const out: number[] = [];
      for (const q of from) {
        const x = mat3Vec(r, q);
        const k = to.findIndex((t, i) => !used.has(i) && length(sub(x, t)) < NEAR);
        if (k < 0) return null;
        used.add(k);
        out.push(k);
      }
      return out;
    };

    for (let i = 0; i < surface; i++) {
      const p = pieces[i];
      const shown = spots[i].length > 0;
      if (!shown && length(p.centre) < 1e-6) {
        kindsLeft.add(p.kind);
        this.homes.push([]);
        continue;
      }
      const form = formOf(p);
      const places = placesOf(p);
      const ball = !!p.solid.ball;
      // the same form as an earlier piece?
      let pattern: Pattern | null = null;
      let lay: Mat3 = IDENTITY;
      let order: number[] = places.map((_, k) => k);
      for (const other of patterns) {
        if (other.spots.length !== places.length || other.shown !== shown) continue;
        for (const r of congruences(other.form, form)) {
          const m = matching(r, other.spots.map((s) => s.at), places);
          if (!m) continue;
          [pattern, lay, order] = [other, r, m];
          break;
        }
        if (pattern) break;
      }
      if (!pattern) {
        // a new form: its places averaged over the rotations that lay it onto itself
        const own = congruences(form, form).map((r) => ({ r, m: matching(r, places, places) })).filter((x) => x.m) as { r: Mat3; m: number[] }[];
        if (!own.length) own.push({ r: IDENTITY, m: places.map((_, k) => k) });
        const sums = places.map((): Vec3 => [0, 0, 0]);
        for (const { r, m } of own) places.forEach((q, k) => (sums[m[k]] = add(sums[m[k]], scale(mat3Vec(r, q), 1 / own.length))));
        if (own.length > 1) symmetric++;
        const made = sums.map((at, k) => {
          const normal = !shown || ball ? null : spec.zones[spots[i][k].zone].n;
          const n = normal ?? normalize(at);
          // how the piece is turned about the line of its one sticker shows only in a tangent
          const onLine = places.length === 1 && length(cross(at, n)) < 1e-6;
          const wall = form.walls.map((w) => sub(w.a, scale(n, dot(w.a, n)))).find((v) => length(v) > 0.05);
          return onLine && loose && shown && wall ? { at, normal, ref: normalize(wall), fold: own.length } : { at, normal, fold: 0 };
        });
        patterns.push((pattern = { form, spots: made, symmetries: own.length, shown }));
      }
      const part = `kind ${p.kind}${kinds[p.kind].body ? ' (inside puzzle)' : ''}${kinds[p.kind].pit ? ' (pit)' : ''}`;
      const list: Home[] = [];
      pattern.spots.forEach((s, j) => {
        const k = order[j];
        const centre = mat3Vec(lay, s.at);
        const normal = s.normal ? mat3Vec(lay, s.normal) : normalize(centre);
        if (s.ref) tangents++;
        if (!shown) hidden++;
        list[k] = {
          key: shown ? `${i}:${spots[i][k].zone}` : `${i}:h`,
          colour: shown ? colour(hex(spec.colours[spots[i][k].zone])) : colour('hidden'),
          centre, normal, fold: s.fold, part, ...(s.ref ? { ref: mat3Vec(lay, s.ref) } : {}),
        };
      });
      this.homes.push(list);
    }
    this.known = this.homes.map(() => new Map());

    const count = this.homes.reduce((n, h) => n + h.length, 0);
    this.notes.push(
      `${spec.name} (${spec.shape}): ${surface} pieces on the surface in ${patterns.length} forms, ${count} stickers; ${pieces.length - surface} cells that only fill the inside are left out (they never block)`,
      `grips: ${grips.map((g) => `${g.id}/${g.order}${g.stops ? `/stops ${g.stops}` : ''}${g.rare ? '/rare' : ''}`).join(' ')}`,
      `tokens: ${this.tokens.length}${spec.jumbles ? '; + / - = to the next stop clockwise / anticlockwise (the angle depends on the state)' : ''}${spec.limit ? `; every face stops ${spec.limit} step(s) either side of home` : ''}; legality from the engine (DodecaState.apply)`,
      `sticker points: the engine's colour areas (spotsOf), averaged over the ${symmetric} forms that a rotation lays onto themselves; normal ${spec.solid.ball ? 'radial (a ball)' : "the face's"}`,
      ...(tangents ? [`tangents: ${tangents} single-sticker pieces on the line of their normal, folded by the piece's own symmetry`] : []),
      ...(hidden ? [`hidden state: ${hidden} pseudo-stickers (colour "hidden") on surface pieces that show no colour area but can block`] : []),
      ...(kindsLeft.size ? [`not exported: pieces in the very middle that show nothing (kinds ${[...kindsLeft].join(', ')})`] : []),
      'no fixed core is assumed: pieces are reported as the engine stores them',
    );
  }

  private token(name: string, inverse: string, move: (state: DodecaState) => Turn | null): void {
    if (this.moves.has(name)) throw new Error(`${this.id}: two tokens are called ${name}`);
    this.moves.set(name, move);
    this.tokens.push(name);
    this.inverse[name] = inverse;
  }

  solved(): DodecaState {
    return DodecaState.solved(this.model);
  }

  apply(state: DodecaState, token: string): DodecaState | null {
    const turn = this.moves.get(token)?.(state);
    if (!turn) return null;
    const next = state.clone();
    return next.apply(turn).ok ? next : null;
  }

  stickers(state: DodecaState): StickerFrame[] {
    const out: StickerFrame[] = [];
    for (let i = 0; i < this.homes.length; i++) {
      if (!this.homes[i].length) continue;
      const orient = state.orients[i];
      let list = this.known[i].get(orient);
      if (!list) {
        const m = state.matrix(i);
        list = this.homes[i].map((h): StickerFrame => {
          const normal = mat3Vec(m, h.normal);
          return { key: h.key, colour: h.colour, centre: mat3Vec(m, h.centre), normal, part: h.part, ...(h.ref ? { tangent: foldTangent(normal, mat3Vec(m, h.ref), h.fold) } : {}) };
        });
        this.known[i].set(orient, list);
      }
      for (const s of list) out.push(s);
    }
    return out;
  }
}

const built = new Map<string, Puzzle>();
/** The puzzle behind an adapter, made on first use. */
export function puzzleOf(id: DodecaId): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id)));
  return p;
}

function adapterOf(id: DodecaId): EngineAdapter<DodecaState> {
  return {
    id,
    title: id,
    app: 'dodeca',
    get colours() {
      return puzzleOf(id).colours;
    },
    get tokens() {
      return puzzleOf(id).tokens;
    },
    get inverse() {
      return puzzleOf(id).inverse;
    },
    get notes() {
      return puzzleOf(id).notes;
    },
    solved: () => puzzleOf(id).solved(),
    apply: (state, token) => puzzleOf(id).apply(state, token),
    stickers: (state) => puzzleOf(id).stickers(state),
  };
}

export const adapters: EngineAdapter<DodecaState>[] = DODECA_IDS.map(adapterOf);
