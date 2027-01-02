/**
 * Every puzzle of the bandaged engine (src/bandaged, 93 ids): bandaged and constrained cubes, latch and road-sign cubes,
 * camouflage cuboids with hidden layers, cubes grown into each other, and joined (Siamese) cubes, pyraminxes and megaminxes.
 * One adapter each, all built the same way from the engine's own Spec / Model / State; nothing of a puzzle is written here.
 *
 * STATE AND LEGALITY. The engine's state is one interned rigid motion per piece (State.at), hidden pieces and the cores of
 * joined puzzles included. A token is one grip of the spec turned by one step:
 *   `X`, `X'`   one step clockwise / anticlockwise of grip X (State.canStep, then State.apply). A grip of 180° has only `X`.
 *   `X+`, `X-`  for a grip with uneven (jumbling) stops: on to the next stop clockwise / anticlockwise (State.nextStop, which is
 *               what a click in the app's "Next stop" mode does). How far that is depends on the shape.
 * Blocking (a piece across the cut), the rules (stops of a constrained face, latch arrows, no-entry signs, arms, caps, the ring,
 * collisions between joined puzzles) are all the engine's: State.canStep / State.nextStop decide, never this file.
 * Left out as tokens: a grip that only ever turns one piece onto itself (the six centre spins of the Slip cube).
 *
 * JOINED PUZZLES (spec.bodies). The engine keeps absolute motions, and two joined cubes carry each other round, so the whole
 * thing wanders through space without end. Every grip of such a puzzle is defined relative to the core of its own body, so the
 * engine does not change under a rigid motion of everything (tested in bandaged-family.test.ts). After each turn the state is
 * therefore moved back so that the core of the first body is at home: frames are in the frame of body 0, and the number of
 * motions stays finite. The core of every other body is a hidden piece that its layers turn about; it is exposed as a
 * pseudo-sticker with a full frame (centre, normal, tangent), each body's a little differently placed so that two bodies can
 * never be taken for one another.
 *
 * STICKERS. One per tile of a piece (Piece.tiles); on stickerless puzzles whose pieces have no tiles, one per coloured outer
 * face of the piece's cells; on a piece that shows only print (the Quarter-Turn Cube's centres), one per printed side.
 * Centre = area centroid of the tile at home, moved by the piece's interned motion (so the same place always gives the same
 * numbers); normal likewise. Glued blocks are one piece in the engine, so their stickers share the piece index of the key.
 * Colours go by what can be seen: the hex colour of the tile plus what is printed on it (Piece.arts: arrows, signs, grooves,
 * circles), so the six equal greys of the Tricky Cube are one colour and a tile with a no-entry sign is not a plain one.
 *
 * WHAT NO STICKER SHOWS (rule 4 of adapter.ts), each found from the model, not listed by hand:
 *   - A piece whose stickers all lie on one line along their normals (a centre; a bar that shows one tile) can turn in place
 *     about that line without any frame changing. Its in-place turns are found by playing the piece alone on the engine
 *     (every grip that holds it, blocking by others ignored: a superset). If one of them changes the piece itself (its hull, cells,
 *     tiles, print, marks, or the directions the rule goes by: Spec.trace) the first sticker gets a tangent, folded by the order
 *     of the piece's own symmetry about the line, so that turns that change nothing give the same tangent. This is what shows
 *     the counter of a constrained face: the engine's counter IS the centre's turn from home (0..3 quarters, never a whole
 *     turn round), so a tangent on the centre sticker is exact.
 *   - A piece without any sticker (inner cubies, the shared hidden block of two joined cubes): exposed by pseudo-stickers at
 *     the corner points of its hull, unless playing it alone shows that it never moves, never changes the space it fills, or
 *     (on puzzles without a rule that reads hulls) never lies across a cut. Corner points as a set are the same for two
 *     motions that differ by a symmetry of the hull, so nothing is told apart that the engine treats alike.
 *   - A piece that a grip's planes move with (Grip.frame: cores, the shared corners of the Muscle Man): a full-frame
 *     pseudo-sticker, as above.
 */
import { type Mat3, type Vec3, add, cross, dot, mat3Mul, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import { type P2, frameOf, to3 } from '../../../../src/bandaged/geom';
import { BANDAGED, type BandagedId } from '../../../../src/bandaged/ids';
import { Model } from '../../../../src/bandaged/model';
import type { Grip, Piece, Spec } from '../../../../src/bandaged/spec';
import { specOf } from '../../../../src/bandaged/specs';
import { type Motion, State, angleOf, move, stepsOf, turnMatrix } from '../../../../src/bandaged/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

// ------------------------------------------------------------------------------------------------ small geometry

const clean = (x: number): number => {
  const r = Math.round(x * 1e9) / 1e9;
  return r === 0 ? 0 : r;
};
const cleanV = (v: Vec3): Vec3 => [clean(v[0]), clean(v[1]), clean(v[2])];
const near = (a: Vec3, b: Vec3, tol: number): boolean => Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol && Math.abs(a[2] - b[2]) < tol;
const mean = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce(add, [0, 0, 0] as Vec3), 1 / pts.length);
const IDENTITY: Motion = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
const isIdentity = (m: Motion): boolean => m.r.every((x, i) => Math.abs(x - IDENTITY.r[i]) < 1e-6) && m.t.every((x) => Math.abs(x) < 1e-6);

function signFree(v: Vec3): Vec3 {
  const k = v.findIndex((x) => Math.abs(x) > 1e-6);
  return k >= 0 && v[k] < 0 ? [-v[0], -v[1], -v[2]] : v;
}

/** A direction in the plane square to n, its angle about n taken `fold` times: the same for turns of 360°/fold about n. */
function folded(t: Vec3, n: Vec3, fold: number): Vec3 {
  const [e, f] = frameOf(n);
  const phi = Math.atan2(dot(t, f), dot(t, e)) * fold;
  return add(scale(e, Math.cos(phi)), scale(f, Math.sin(phi)));
}

const area2 = (o: readonly P2[]): number => {
  let a = 0;
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length];
    a += p[0] * q[1] - q[0] * p[1];
  });
  return a / 2;
};
function centroid2(o: readonly P2[]): P2 {
  const a = area2(o);
  if (Math.abs(a) < 1e-12) return [o.reduce((s, p) => s + p[0], 0) / o.length, o.reduce((s, p) => s + p[1], 0) / o.length];
  let [x, y] = [0, 0];
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length];
    const w = p[0] * q[1] - q[0] * p[1];
    x += (p[0] + q[0]) * w;
    y += (p[1] + q[1]) * w;
  });
  return [x / (6 * a), y / (6 * a)];
}
const isRect = (o: readonly P2[]): boolean => o.length === 4 && o.every((p, i) => {
  const q = o[(i + 1) % 4];
  return Math.abs(p[0] - q[0]) < 1e-9 || Math.abs(p[1] - q[1]) < 1e-9;
});

/** Area and centroid of a tile made of several outlines that may overlap (Tile.more): exact for upright rectangles. */
function unionOf(outlines: readonly (readonly P2[])[]): { area: number; centre: P2 } {
  if (outlines.length === 1) return { area: Math.abs(area2(outlines[0])), centre: centroid2(outlines[0]) };
  if (outlines.every(isRect)) {
    const uniq = (list: number[]) => [...new Set(list.map((x) => Math.round(x * 1e9) / 1e9))].sort((a, b) => a - b);
    const xs = uniq(outlines.flatMap((o) => o.map((p) => p[0])));
    const ys = uniq(outlines.flatMap((o) => o.map((p) => p[1])));
    const boxes = outlines.map((o) => [Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1]))]);
    let [a, x, y] = [0, 0, 0];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const [cx, cy] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
      if (!boxes.some((b) => cx > b[0] && cx < b[1] && cy > b[2] && cy < b[3])) continue;
      const w = (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
      a += w;
      x += w * cx;
      y += w * cy;
    }
    return { area: a, centre: [x / a, y / a] };
  }
  let [a, x, y] = [0, 0, 0];
  for (const o of outlines) {
    const w = Math.abs(area2(o));
    const c = centroid2(o);
    a += w;
    x += w * c[0];
    y += w * c[1];
  }
  return { area: a, centre: [x / a, y / a] };
}

function polyArea(pts: readonly Vec3[]): number {
  let s: Vec3 = [0, 0, 0];
  for (let i = 1; i + 1 < pts.length; i++) s = add(s, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
  return Math.hypot(...s) / 2;
}

function distinct(pts: readonly Vec3[], tol = 1e-6): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) if (!out.some((q) => near(p, q, tol))) out.push(p);
  return out;
}

// ------------------------------------------------------------------------------------------------ what a piece is

/** Points of a piece that go together, for the test whether a motion maps the piece onto itself. */
interface Group {
  readonly label: string;
  readonly pts: readonly Vec3[];
  /** Directions: turned, not moved. */
  readonly dir?: boolean;
}

interface Print {
  readonly colour: string;
  readonly layer: number;
  readonly area: number;
  readonly dist: number;
}

/** A sticker at home. */
interface Source {
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** A direction in its plane. */
  readonly ref: Vec3;
  readonly base: string;
  readonly prints: readonly Print[];
}

const TOL = 1e-4;
const sameSet = (a: readonly Vec3[], b: readonly Vec3[]): boolean => a.length === b.length && a.every((p) => b.some((q) => near(p, q, TOL)));

function mapsOnto(groups: readonly Group[], m: Motion): boolean {
  const used = new Set<number>();
  for (const g of groups) {
    const pts = g.pts.map((p) => (g.dir ? mat3Vec(m.r, p) : move(m, p)));
    const k = groups.findIndex((h, i) => !used.has(i) && h.label === g.label && sameSet(pts, h.pts));
    if (k < 0) return false;
    used.add(k);
  }
  return true;
}

const inkOf = (spec: Spec, c: number): string => (c >= 0 ? (spec.colors[c] ?? `colour ${c}`) : `ink ${c}`);

/** Stickers of a piece at home, and everything that makes the piece what it is. */
function anatomy(model: Model, i: number): { sources: Source[]; groups: Group[] } {
  const { spec } = model;
  const p = model.pieces[i];
  const groups: Group[] = [];
  const hull = distinct(model.hulls[i]);
  if (hull.length) groups.push({ label: 'hull', pts: hull });
  for (const q of p.parts ?? []) groups.push({ label: `part ${q.body}`, pts: distinct(q.hull) });
  for (const c of p.cells) groups.push({ label: 'cell', pts: distinct(c.flatMap((f) => f.pts)) });
  for (const m of p.marks ?? []) groups.push({ label: 'mark', pts: [m] });
  const trace = spec.trace?.(i) ?? [];
  for (const d of trace) groups.push({ label: 'trace', pts: [d], dir: true });
  const arts = (p.arts ?? []).map((a) => {
    const pts = a.outline.map((q) => to3(a.plane, q));
    groups.push({ label: `art ${a.color} ${a.layer ?? 0}`, pts: distinct([...pts, ...(a.holes ?? []).flat().map((q) => to3(a.plane, q))]) });
    const n = normalize(cross(a.plane.u, a.plane.v));
    const holes = (a.holes ?? []).reduce((s, h) => s + Math.abs(area2(h)), 0);
    return { n, d: dot(n, a.plane.o), centre: to3(a.plane, centroid2(a.outline)), colour: inkOf(spec, a.color), layer: a.layer ?? 0, area: Math.abs(area2(a.outline)) - holes };
  });
  const printsOn = (centre: Vec3, normal: Vec3, within: (q: Vec3) => boolean): Print[] =>
    arts.filter((a) => dot(a.n, normal) > 0.999 && Math.abs(a.d - dot(normal, centre)) < 0.05 && within(a.centre))
      .map((a) => ({ colour: a.colour, layer: a.layer, area: a.area, dist: Math.hypot(...sub(a.centre, centre)) }))
      .sort((a, b) => a.colour.localeCompare(b.colour) || a.layer - b.layer || a.area - b.area || a.dist - b.dist);

  const sources: Source[] = [];
  if (p.tiles.length) {
    for (const t of p.tiles) {
      const outlines = [t.outline, ...(t.more ?? [])];
      const normal = normalize(cross(t.plane.u, t.plane.v));
      const centre = to3(t.plane, unionOf(outlines).centre);
      const all = outlines.flat();
      const [x0, x1, y0, y1] = [Math.min(...all.map((q) => q[0])), Math.max(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))];
      const within = (q: Vec3) => {
        const [x, y] = [dot(sub(q, t.plane.o), t.plane.u), dot(sub(q, t.plane.o), t.plane.v)];
        return x > x0 - 0.02 && x < x1 + 0.02 && y > y0 - 0.02 && y < y1 + 0.02;
      };
      groups.push({ label: `tile ${spec.colors[t.color]}`, pts: distinct(all.map((q) => to3(t.plane, q))) });
      sources.push({ centre, normal, ref: normalize(t.plane.u), base: inkOf(spec, t.color), prints: printsOn(centre, normal, within) });
    }
  } else if (spec.look.paint) {
    // The coloured outer faces of its cells, each plane and colour once.
    const sides = new Map<string, { n: Vec3; tag: number; faces: (readonly Vec3[])[] }>();
    for (const c of p.cells) for (const f of c) if (f.tag >= 0) {
      const key = [...f.n, f.d].map((x) => Math.round(x * 1e4) + 0).join() + `/${f.tag}`;
      const side = sides.get(key) ?? { n: f.n, tag: f.tag, faces: [] };
      side.faces.push(f.pts);
      sides.set(key, side);
    }
    for (const { n, tag, faces } of sides.values()) {
      const total = faces.reduce((s, f) => s + polyArea(f), 0);
      const centre = scale(faces.map((f) => scale(polygonCentroid(f), polyArea(f))).reduce(add), 1 / total);
      groups.push({ label: `face ${spec.colors[tag]}`, pts: distinct(faces.flat()) });
      sources.push({ centre, normal: n, ref: frameOf(n)[0], base: inkOf(spec, tag), prints: printsOn(centre, n, () => true) });
    }
  } else if (arts.length && !p.hidden) {
    // Nothing but print: one sticker for each side that is printed.
    const sides = new Map<string, typeof arts>();
    for (const a of arts) {
      const key = [...a.n, a.d].map((x) => Math.round(x * 1e4) + 0).join();
      sides.set(key, [...(sides.get(key) ?? []), a]);
    }
    for (const own of sides.values()) {
      const total = own.reduce((s, a) => s + a.area, 0);
      const centre = scale(own.map((a) => scale(a.centre, a.area)).reduce(add), 1 / total);
      sources.push({ centre, normal: own[0].n, ref: frameOf(own[0].n)[0], base: 'print only', prints: printsOn(centre, own[0].n, () => true) });
    }
  }
  return { sources, groups };
}

/** All stickers on one line along their normals: the piece can turn about that line and show nothing. */
const axial = (s: readonly Source[]): boolean =>
  s.length > 0 && s.every((x) => Math.abs(dot(x.normal, s[0].normal)) > 1 - 1e-6 && Math.hypot(...cross(sub(x.centre, s[0].centre), s[0].normal)) < 1e-6);

// ------------------------------------------------------------------------------------------------ a piece played alone

/** The steps of a grip that are tried. */
const stepsList = (g: Grip): number[] => (g.angles ? Array.from({ length: stepsOf(g) - 1 }, (_, k) => k + 1) : stepsOf(g) === 2 ? [1] : [1, -1]);

interface Orbit {
  /** Every place was found (not stopped at the limit). */
  readonly complete: boolean;
  /** The motions the piece was seen in, home first. */
  readonly motions: readonly Motion[];
  /** It lay across a cut somewhere. */
  readonly straddles: boolean;
}

const ORBIT_LIMIT = 1500;

/**
 * Where a piece can get to when it is alone in the puzzle: the engine's own Model and State on a spec that holds only the
 * piece (and the pieces that the planes of its grips move with), so every turn that is not stopped by ANOTHER piece or a
 * rule is made. More than the puzzle can really do, never less.
 */
function playAlone(spec: Spec, pieces: readonly Piece[], probe: number, grips: readonly Grip[]): Orbit {
  const model = new Model({ ...spec, pieces, grips, bodies: undefined, rule: undefined, trace: undefined, oneWay: undefined });
  const home = State.solved(model);
  const seen = new Map<string, State>([[home.key(), home]]);
  const queue = [home];
  const motions = new Map<number, Motion>([[0, home.motion(probe)]]);
  let straddles = false;
  let complete = true;
  for (let q = 0; q < queue.length; q++) {
    const s = queue[q];
    for (let g = 0; g < grips.length; g++) {
      const m = s.members(g);
      if (!m) {
        if (s.blockers(g).includes(probe)) straddles = true;
        continue;
      }
      if (!m.length) continue;
      for (const steps of stepsList(grips[g])) {
        const t = s.clone();
        t.apply({ grip: g, steps }, false);
        motions.set(t.at[probe], t.motion(probe));
        const key = t.key();
        if (seen.has(key)) continue;
        if (seen.size >= ORBIT_LIMIT) {
          complete = false;
          continue;
        }
        seen.set(key, t);
        queue.push(t);
      }
    }
  }
  return { complete, motions: [...motions.values()], straddles };
}

// ------------------------------------------------------------------------------------------------ the adapter

interface Def {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
  /** 1: the tangent as it is; 2: up to its sign; more: its angle folded. */
  readonly fold: number;
  readonly part?: string;
}

interface Token {
  readonly grip: number;
  readonly steps: number;
  /** Next stop that way round, instead of a number of steps. */
  readonly next?: 1 | -1;
}

/** Most motions a model may intern: the engine's own memo keys hold a motion in six decimal places. */
const MOTION_LIMIT = 990_000;

class Build {
  readonly model: Model;
  readonly spec: Spec;
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly colours: string[] = [];
  readonly notes: string[] = [];
  private readonly byToken = new Map<string, Token>();
  /** Per piece: its stickers at home. */
  private readonly defs: Def[][];
  private readonly frames: Map<number, StickerFrame[]>[];
  /** The piece everything is measured from (joined puzzles), or -1. */
  private readonly anchor: number;

  constructor(id: BandagedId) {
    const spec = specOf(id);
    const model = new Model(spec);
    this.spec = spec;
    this.model = model;
    const { pieces, grips } = spec;
    const joined = !!spec.bodies?.length;
    if (joined && !grips.every((g) => g.body !== undefined && g.frame === spec.bodies![g.body].core)) throw new Error(`${id}: a joined puzzle with a grip that is not held by its body's core`);
    this.anchor = joined ? spec.bodies![0].core : -1;

    const parts = pieces.map((_, i) => anatomy(model, i));
    const frameOfGrips = new Set(grips.flatMap((g) => (g.frame === undefined ? [] : [g.frame])));

    /** Each piece alone: once for a single puzzle, once in each body it is a part of for joined ones. */
    const orbits = new Map<number, Orbit[]>();
    const alone = (i: number): Orbit[] => {
      let out = orbits.get(i);
      if (out) return out;
      if (joined) {
        out = (pieces[i].parts ?? []).map((q) => playAlone(spec, [{ ...pieces[i], hull: q.hull, parts: undefined }], 0,
          grips.filter((g) => g.body === q.body).map((g) => ({ ...g, frame: undefined, body: undefined }))));
      } else {
        const counts = (g: Grip) => g.frame !== i && (g.only === undefined || pieces[i].kind === g.only);
        const held = [...new Set(grips.flatMap((g) => (g.frame !== undefined && counts(g) ? [g.frame] : [])))];
        const index = new Map(held.map((f, k) => [f, k]));
        out = [playAlone(spec, [...held.map((f) => pieces[f]), pieces[i]], held.length,
          grips.filter((g) => g.frame === undefined || index.has(g.frame)).map((g) => ({ ...g, frame: g.frame === undefined ? undefined : index.get(g.frame) })))];
      }
      orbits.set(i, out);
      return out;
    };
    const moves = (i: number) => alone(i).some((o) => o.motions.length > 1);
    /** Joined puzzles: can a turn of one body carry another? Only through a piece of both that a layer can hold. */
    const carrying = joined && pieces.some((p, i) => (p.parts?.length ?? 0) > 1 && moves(i));

    /** The rotations all turns can make together, or null when there is no end of them. */
    let group: Mat3[] | null | undefined;
    const rotations = (): Mat3[] | null => {
      if (group !== undefined) return group;
      const key = (r: Mat3) => r.map((x) => Math.round(x * 1e5) + 0).join();
      const gens = grips.flatMap((g) => stepsList(g).map((s) => turnMatrix(g.axis, angleOf(g, s))));
      const seen = new Map<string, Mat3>([[key(IDENTITY.r), IDENTITY.r]]);
      const queue = [IDENTITY.r];
      for (let q = 0; q < queue.length && seen.size <= 240; q++) for (const g of gens) {
        const r = mat3Mul(g, queue[q]);
        if (seen.has(key(r))) continue;
        seen.set(key(r), r);
        queue.push(r);
      }
      group = seen.size > 240 ? null : [...seen.values()];
      return group;
    };

    /**
     * How many turns of a piece about the line of its stickers leave it as it is, when some turn about that line that it
     * can make does not: the fold of its tangent. Null when every such turn leaves it as it is.
     */
    const foldOf = (i: number): number | null => {
      const { sources, groups } = parts[i];
      const [c, n] = [sources[0].centre, sources[0].normal];
      const inPlace = (m: Motion) => sources.every((s) => near(move(m, s.centre), s.centre, TOL) && near(mat3Vec(m.r, s.normal), s.normal, TOL));
      const own = joined ? (carrying || alone(i).length !== 1 ? null : alone(i)[0]) : alone(i)[0];
      if (own?.complete) {
        const turned = own.motions.filter((m) => !isIdentity(m) && inPlace(m));
        const same = turned.filter((m) => mapsOnto(groups, m));
        return same.length === turned.length ? null : 1 + same.length;
      }
      const about = (r: Mat3): Motion => ({ r, t: sub(c, mat3Vec(r, c)) });
      const all = rotations();
      if (all) {
        const turned = all.filter((r) => !isIdentity({ r, t: [0, 0, 0] }) && near(mat3Vec(r, n), n, 1e-6));
        const same = turned.filter((r) => mapsOnto(groups, about(r)));
        return same.length === turned.length ? null : 1 + same.length;
      }
      for (let k = 12; k > 1; k--) if (mapsOnto(groups, about(turnMatrix(n, (2 * Math.PI) / k)))) return k;
      return 1;
    };

    // -- colours: what can be seen
    const looks: { base: string; prints: readonly Print[]; index: number }[] = [];
    const pseudo = (name: string): number => this.colours.push(name) - 1;
    const lookOf = (base: string, prints: readonly Print[]): number => {
      const same = (a: Print, b: Print) => a.colour === b.colour && a.layer === b.layer && Math.abs(a.area - b.area) < 2e-3 && Math.abs(a.dist - b.dist) < 2e-3;
      const known = looks.find((l) => l.base === base && l.prints.length === prints.length && l.prints.every((x, j) => same(x, prints[j])));
      if (known) return known.index;
      const printed = 1 + looks.filter((l) => l.base === base && l.prints.length).length;
      const index = pseudo(prints.length ? `${base} print ${printed}` : base);
      looks.push({ base, prints, index });
      return index;
    };
    let hiddenColour = -1;

    // -- stickers
    const hullRule = !!spec.rule && !spec.trace;
    const named = (kind: string) => (/^\d+$/.test(kind) ? undefined : kind);
    let [tangents, frames, corners, inert] = [0, 0, 0, 0];
    this.defs = pieces.map((p, i): Def[] => {
      const { sources } = parts[i];
      const part = named(p.kind);
      if (i === this.anchor) return [];
      const core = spec.bodies?.findIndex((b) => b.core === i) ?? -1;
      // A piece that planes move with, and that shows too little to say how it stands.
      if ((core >= 0 && carrying) || (core < 0 && frameOfGrips.has(i) && (!sources.length || axial(sources)) && moves(i))) {
        const k = frames++;
        const c = mean(model.hulls[i]);
        return [{
          key: `${i}:frame`, colour: pseudo(core >= 0 ? `core of the ${spec.bodies![core].title.toLowerCase()}` : `hidden ${p.kind} piece ${i} that turns carry their planes on`),
          centre: add(c, [0, 0, 0.25 * (k + 1)]), normal: [1, 0, 0], tangent: [0, 1, 0], fold: 1, part,
        }, ...sources.map((s, j): Def => ({ key: `${i}:${j}`, colour: lookOf(s.base, s.prints), centre: s.centre, normal: s.normal, fold: 1, part }))];
      }
      if (core >= 0) return [];
      if (sources.length) {
        const fold = axial(sources) ? foldOf(i) : null;
        if (fold !== null) tangents++;
        return sources.map((s, j): Def => ({
          key: `${i}:${j}`, colour: lookOf(s.base, s.prints), centre: s.centre, normal: s.normal, part,
          ...(fold !== null && j === 0 ? { tangent: s.ref, fold } : { fold: 1 }),
        }));
      }
      // Nothing to see. Does it matter where it is?
      const own = alone(i);
      const hulls = joined ? (p.parts ?? []).map((q) => distinct(q.hull)) : [distinct(model.hulls[i])];
      if (!own.some((o) => o.motions.length > 1)) return [];
      const still = own.every((o, k) => o.complete && o.motions.every((m) => sameSet(hulls[k].map((q) => move(m, q)), hulls[k])));
      const clear = own.every((o) => o.complete && !o.straddles) && !hullRule && own.length === 1;
      if (still || clear) {
        inert++;
        return [];
      }
      if (hiddenColour < 0) hiddenColour = pseudo('corner point of a piece that shows nothing');
      const out: Def[] = [];
      // Two hulls of one piece can share a corner point seen from the same side (the block two joined cubes share has the
      // same hull in both): the piece carries both, so the second says nothing new and would sit on the first.
      const laid = new Set<string>();
      hulls.forEach((hull, k) => {
        const c = mean(hull);
        hull.forEach((q, j) => {
          const d = sub(q, c);
          if (Math.hypot(...d) < 1e-6) return;
          const normal = normalize(d);
          const at = [...q, ...normal].map((x) => Math.round(x * 1e4) + 0).join();
          if (laid.has(at)) return;
          laid.add(at);
          out.push({ key: `${i}:hull${k}.${j}`, colour: hiddenColour, centre: q, normal, fold: 1, part });
        });
      });
      corners += out.length;
      return out;
    });
    this.frames = pieces.map(() => new Map());

    // -- tokens
    const onto = (i: number): boolean => {
      // The grip holds this one piece for good and turns it onto itself.
      const { sources } = parts[i];
      if (joined || !sources.length || !axial(sources) || this.defs[i].some((d) => d.tangent)) return false;
      const [o] = alone(i);
      const inPlace = (m: Motion) => sources.every((s) => near(move(m, s.centre), s.centre, TOL) && near(mat3Vec(m.r, s.normal), s.normal, TOL));
      return o.complete && o.motions.every(inPlace);
    };
    const home = State.solved(model);
    const dropped: string[] = [];
    grips.forEach((g, grip) => {
      const held = home.members(grip);
      if (held?.length === 1 && onto(held[0])) {
        dropped.push(g.name);
        return;
      }
      const put = (name: string, t: Token, back: string) => {
        this.tokens.push(name);
        this.byToken.set(name, t);
        this.inverse[name] = back;
      };
      if (g.angles) {
        put(`${g.name}+`, { grip, steps: 0, next: 1 }, `${g.name}-`);
        put(`${g.name}-`, { grip, steps: 0, next: -1 }, `${g.name}+`);
      } else if (stepsOf(g) === 2) put(g.name, { grip, steps: 1 }, g.name);
      else {
        put(g.name, { grip, steps: 1 }, `${g.name}'`);
        put(`${g.name}'`, { grip, steps: -1 }, g.name);
      }
    });

    const real = this.defs.flat().filter((d) => /:\d+$/.test(d.key)).length;
    this.notes.push(
      `${spec.name}: ${spec.kind}, ${spec.meta}; ${pieces.length} pieces in the engine (${model.visible} visible), ${grips.length} grips, ${real} stickers` +
        (model.stickerCount ? ` (the app counts ${model.stickerCount})` : ' (the app counts none: coloured plastic)'),
      `tokens: one step of each grip each way${grips.some((g) => g.angles) ? '; X+ / X- = on to the next stop of a grip with uneven stops' : ''}` +
        (dropped.length ? `; left out, each only turns one piece onto itself: ${dropped.join(' ')}` : ''),
    );
    if (spec.rule) this.notes.push(`the spec has a rule beyond blocking${spec.oneWay ? ' (some turns go one way only: the inverse token can be blocked)' : ''}; it is played by the engine`);
    if (joined) this.notes.push(`joined puzzle of ${spec.bodies!.length} bodies: frames are in the frame of the first body's core (the state is moved back after every turn)` + (carrying ? '' : '; no layer can hold a shared piece, so the bodies never move each other'));
    if (tangents) this.notes.push(`${tangents} pieces show their turn in place by a tangent (their stickers lie on one line, and a turn about it changes the piece)`);
    if (frames) this.notes.push(`${frames} pseudo-stickers with a full frame for pieces that the planes of turns move with`);
    if (corners) this.notes.push(`${corners} pseudo-stickers at the corner points of pieces that show nothing but can lie across a cut`);
    if (inert) this.notes.push(`${inert} pieces that show nothing are left out: alone on the engine they never change the space they fill or never lie across a cut`);
  }

  solved(): State {
    return State.solved(this.model);
  }

  apply(state: State, token: string): State | null {
    const t = this.byToken.get(token)!;
    let { steps } = t;
    if (t.next) {
      const to = state.nextStop(t.grip, t.next);
      if (to === null) return null;
      steps = to;
    } else if (!state.canStep(t.grip, steps)) return null;
    const next = state.clone();
    if (!next.apply({ grip: t.grip, steps }, false)) return null;
    const { at } = next;
    if (this.anchor >= 0 && at[this.anchor] !== 0) {
      // The whole puzzle moved back so that the first body's core is at home again.
      const { motions } = this.model;
      const back = motions.inv(at[this.anchor]);
      for (let i = 0; i < at.length; i++) at[i] = motions.mul(back, at[i]);
    }
    for (let i = 0; i < at.length; i++) if (at[i] > MOTION_LIMIT) throw new Error(`${this.spec.id}: more than ${MOTION_LIMIT} motions: the puzzle wanders off`);
    return next;
  }

  stickers(state: State): StickerFrame[] {
    const out: StickerFrame[] = [];
    const { at } = state;
    for (let i = 0; i < at.length; i++) {
      const defs = this.defs[i];
      if (!defs.length) continue;
      let list = this.frames[i].get(at[i]);
      if (!list) {
        const m = this.model.motions.get(at[i]);
        list = defs.map((d): StickerFrame => {
          const normal = cleanV(mat3Vec(m.r, d.normal));
          const frame = { key: d.key, colour: d.colour, centre: cleanV(move(m, d.centre)), normal, ...(d.part ? { part: d.part } : {}) };
          if (!d.tangent) return frame;
          const t = mat3Vec(m.r, d.tangent);
          return { ...frame, tangent: cleanV(d.fold === 1 ? t : d.fold === 2 ? signFree(cleanV(t)) : folded(t, normal, d.fold)) };
        });
        this.frames[i].set(at[i], list);
      }
      for (const s of list) out.push(s);
    }
    return out;
  }
}

/** One puzzle, built when it is first played. */
class BandagedAdapter implements EngineAdapter<State> {
  readonly app = 'bandaged';
  private built: Build | null = null;

  constructor(readonly id: BandagedId, readonly title: string) {}

  get build(): Build {
    return (this.built ??= new Build(this.id));
  }
  get colours(): readonly string[] {
    return this.build.colours;
  }
  get tokens(): readonly string[] {
    return this.build.tokens;
  }
  get inverse(): Readonly<Record<string, string>> {
    return this.build.inverse;
  }
  get notes(): readonly string[] {
    return this.build.notes;
  }
  solved(): State {
    return this.build.solved();
  }
  apply(state: State, token: string): State | null {
    return this.build.apply(state, token);
  }
  stickers(state: State): StickerFrame[] {
    return this.build.stickers(state);
  }
}

export const adapters: EngineAdapter<State>[] = BANDAGED.map((p) => new BandagedAdapter(p.id, p.title));
