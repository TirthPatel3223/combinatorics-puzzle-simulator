/**
 * The remolds (src/remold): a known mechanism in another body or with other cuts. One adapter each for 75 puzzles: Skewbs of many
 * shapes, Master Skewbs, Dino, Redi, Compy, Rex and Ivy Cubes, Pyraminx, Kilominx and Megaminx mods, mirrors and ghosts, the Unicorn,
 * Pentacle, Octo-Star, Maple Leaf and 4-Corner cubes.
 *
 * The engine (state.ts) keeps one rotation about the mechanism's centre for every piece; a layer turns when no piece lies across its
 * cut (`State.apply` refuses otherwise). Everything here is played with that class; nothing is decided by this file.
 *
 * Tokens, from the engine's own grips (spec.grips, which its buttons, notation and scrambler use):
 *   `UFR` `UFR'`   one step of a grip clockwise / anticlockwise (120°, 90°, 72°, 60°, 45°, 18° ... as the grip says); a grip of 180° is
 *                  one token, its own inverse;
 *   `UFL+` `UFL-`  the next stop of a layer that has stops where cuts line up (`State.stops`), clockwise / anticlockwise: the layers
 *                  of the 4-Corner cubes (which have nothing else) and the edges of the Curvy Copters (besides their half turn);
 *   `~UFR` `~UFR'` on a ghost (a puzzle whose solved shape has layers standing at an odd angle): the turn made lined up, that is the
 *                  line-up turns (spec.lead), the turn, and the line-up turns undone. See GHOSTS below.
 *
 * Stickers are the model's own `sites`: a piece's part of each coloured face of the body (on puzzles of coloured plastic the painted
 * outsides). A piece's sticker is at home where the model found it and moves with the piece's rotation matrix (exact: the engine
 * interns its matrices).
 *
 * Frames. The engine finds its pieces by sampling, so the middle of a sticker is only known to about a hundredth, and a piece that
 * comes to lie exactly where another was would get slightly different numbers. So a frame is not computed from the sticker alone:
 * every (sticker, rotation) is looked up among the PLACES seen so far, and two of them are one place when they cover the same part of
 * the puzzle. That is tested with the model's own geometry (`under`, `cellOf`, `faceAt`): points of one sticker, carried over, must lie on
 * the body, in the other sticker's piece and on its face, and the other way round. One place has one frame (that of its first
 * sticker), so the same place always gives the same numbers, pieces of different size or form never share one (mirrors, ghosts,
 * shape-shifters), and a sticker turned in place onto itself (a square Skewb centre by 180°) is the same place.
 * A tangent is given to stickers whose middle lies on a line through the mechanism's centre along their normal, and which some
 * rotation about that line does not take onto themselves (where the engine's turns make a finite rotation group this is tested for
 * every rotation of it; on puzzles with odd or unknown angles every sticker on such a line has one). The tangent is part of the
 * place's frame, so it never splits a place.
 * A puzzle with one picture across all stickers (the Ahsoka ball) is different: there every rotation of a sticker shows, so a frame
 * is the exact image of the first sticker of its kind, tangent and all, and every sticker has its own colour.
 */
import { IDENTITY3, type Mat3, type Vec3, add, axisAngleMat3, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import { REMOLDS, type RemoldId } from '../../../../src/remold/ids';
import { Model, directions } from '../../../../src/remold/model';
import { parseTurns } from '../../../../src/remold/notation';
import { specOf } from '../../../../src/remold/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../../../src/remold/state';
import { frameOf, normalAt } from '../../../../src/remold/surface';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** In the engine's library list, but not in the list of puzzles to export (it has its own page elsewhere). */
const LEFT_OUT: readonly string[] = ['fanxin-pyraminx-v2'];

/**
 * GHOSTS. A ghost's solved shape was cut after some layers had been turned by odd angles (spec.pre), so in the solved shape most
 * layers are blocked until the `lead` turns (lower-case grips, group "Line up") have lined the cuts up; from there it is the plain
 * mechanism and never blocks. Played turn by turn it is a graph of millions of shapes (an odd layer can be turned again and again).
 * What a solver needs is the group: so by default a ghost's tokens are the plain turns conjugated by the line-up, `~X` = lead, X, lead
 * undone, all three made with the engine (null if it refuses any of them). Then the solved state is the true solved shape, no
 * token is ever blocked, and a sequence of tokens is a real sequence of turns in which the inner line-up turns cancel.
 * REMOLD_GHOSTS=raw exports them turn by turn instead (every grip, line-up turns included), for comparison.
 * The Curvy Copter Ghost jumbles besides, so it is always played turn by turn.
 */
const RAW_GHOSTS = process.env.REMOLD_GHOSTS === 'raw';

/** Rays cast at the body to find the points of each sticker (the model itself casts 9,000, or 26,000 on fine puzzles). */
const RAYS = 60_000;
/** A sticker with fewer points gets more rays round it. */
const FEW = 40;
/** Points of a sticker kept for the tests. */
const PROBES = 96;
/** As the engine's own test of a solved shape (state.ts, EPS): a point this near the body's surface is on it. */
const ON = 1e-3;
/** Places whose middles are further apart than this are not compared. */
const NEAR = 0.2;
/** A sticker whose middle is nearer than this to the line through the mechanism's centre along its normal can be turned in place. */
const AXIS = 0.15;

export interface Sticker {
  readonly index: number;
  readonly piece: number;
  readonly face: number;
  readonly key: string;
  readonly colour: number;
  /** What `cellOf` gives for a point of the piece. */
  readonly cell: string;
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** Whether its middle lies on, or near, the line through the mechanism's centre along its normal: it can be turned in place. */
  readonly onAxis: boolean;
  tangent: Vec3 | null;
  readonly probes: readonly Vec3[];
}

interface Place {
  readonly sticker: Sticker;
  /** From the world to the sticker's home. */
  readonly back: Mat3;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent: Vec3 | undefined;
}

export interface RemoldStats {
  readonly stickers: number;
  readonly fewest: number;
  readonly refined: number;
  readonly unsampled: number;
  readonly tangents: number;
  readonly group: number | null;
  places: number;
  tests: number;
  /** Places registered within 0.02 of another in every number: worth a look on puzzles that are not mirrors or ghosts. */
  close: number;
  readonly closest: string[];
}

interface Built {
  readonly colours: readonly string[];
  readonly tokens: readonly string[];
  readonly inverse: Readonly<Record<string, string>>;
  readonly notes: readonly string[];
  readonly model: Model;
  readonly stats: RemoldStats;
  /** For tests: the stickers at home and the test of one place. */
  readonly inside: { readonly stickers: readonly Sticker[]; lies(st: Sticker, q: Vec3): number; covers(a: Sticker, b: Sticker, g: Mat3): boolean };
  solved(): State;
  apply(state: State, token: string): State | null;
  stickers(state: State): StickerFrame[];
}

const mean = (list: readonly Vec3[]): Vec3 => scale(list.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / list.length);
const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));
const matKey = (m: Mat3): string => m.map((x) => Math.round(x * 1e5) || 0).join();

/** The group the rotations make, or null if it has more than `cap` elements. */
function closure(gens: readonly Mat3[], cap: number): Mat3[] | null {
  const all: Mat3[] = [IDENTITY3];
  const seen = new Set([matKey(IDENTITY3)]);
  for (let i = 0; i < all.length; i++) {
    for (const g of gens) {
      const m = mat3Mul(g, all[i]);
      const k = matKey(m);
      if (seen.has(k)) continue;
      seen.add(k);
      all.push(m);
      if (all.length > cap) return null;
    }
  }
  return all;
}

function build(id: RemoldId): Built {
  const spec = specOf(id);
  const model = new Model(spec);
  const { grips } = spec;
  const root = State.solved(model);
  const notes: string[] = [`mechanism: ${spec.kind}`];

  // ------------------------------------------------------------------------------------------------ tokens
  const plays = new Map<string, readonly Turn[]>();
  const inverse: Record<string, string> = {};
  const lead = spec.lead.flatMap((n) => parseTurns(model, n));
  const unlead = [...lead].reverse().map(invertTurn);
  const ghost = lead.length > 0 && !spec.jumbles && !RAW_GHOSTS;
  const pair = (a: string, b: string, forth: readonly Turn[], back: readonly Turn[]) => {
    plays.set(a, forth);
    inverse[a] = b;
    if (a === b) return;
    plays.set(b, back);
    inverse[b] = a;
  };
  grips.forEach((g, grip) => {
    if (g.degrees > 0) {
      if (g.odd && ghost) return;
      const wrap = (t: Turn): Turn[] => (ghost ? [...lead, t, ...unlead] : [t]);
      const name = ghost ? `~${g.name}` : g.name;
      // A half turn is the same both ways (the engine writes it without a prime).
      if (stepsOf(g) === 2) pair(name, name, wrap({ grip, steps: 1 }), wrap({ grip, steps: 1 }));
      else pair(name, `${name}'`, wrap({ grip, steps: 1 }), wrap({ grip, steps: -1 }));
    }
    // A layer with stops where cuts line up: the next of them each way. NaN is the engine's "as written": `settled` finds the angle.
    if (!g.odd && (g.degrees === 0 || spec.jumbles)) pair(`${g.name}+`, `${g.name}-`, [{ grip, steps: 1, angle: NaN }], [{ grip, steps: -1, angle: NaN }]);
  });
  if (ghost) {
    notes.push(
      `ghost: in the solved shape only ${grips.filter((_, i) => root.canTurn(i)).map((g) => g.name).join(' ')} can turn; the line-up is ${spec.lead.join(' ')}`,
      `a token ~X is ${[...spec.lead, 'X'].join(' ')} and the line-up undone, each turn made by the engine: the plain ${spec.kind} with the true solved shape as home`,
      'to bring a position that is lined up (as the app scrambles it) into this export, undo the line-up turns first; REMOLD_GHOSTS=raw exports the single turns',
    );
  } else if (lead.length) notes.push(`ghost: the solved shape needs the line-up ${spec.lead.join(' ')} before most layers turn; played turn by turn, line-up grips included`);

  const apply = (state: State, token: string): State | null => {
    const next = state.clone();
    for (const written of plays.get(token)!) {
      const turn = next.settled(written);
      if (!turn || !next.apply(turn)) return null;
    }
    return next;
  };

  // ------------------------------------------------------------------------------------------------ the points of every sticker
  const middle: Vec3 = spec.middle ?? [0, 0, 0];
  const pieceOf = new Map(model.pieces.map((p, i) => [p.sides.join(), i]));
  const found: Vec3[][][] = model.pieces.map((p) => p.sites.map(() => []));
  // As the model samples its body (model.ts, findPieces): outwards from the middle to where the body ends, or inwards on a hollow one.
  const isHollow = model.under(add(middle, [0.001, 0.002, 0.003])).h >= 0;
  const cast = (d: Vec3): void => {
    let [a, b] = [0, 0.1];
    if (isHollow) {
      for (b = 3; b > 0 && model.under(add(middle, scale(d, b - 0.02))).h >= 0; ) b -= 0.02;
      if (b <= 0) return;
      a = b - 0.02;
    } else while (model.under(add(middle, scale(d, b))).h < 0) [a, b] = [b, b + 0.1];
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (model.under(add(middle, scale(d, m))).h < 0) a = m;
      else b = m;
    }
    const p = add(middle, scale(d, a));
    const face = model.faceAt(p);
    if (face === null) return;
    const cell = model.cellOf(p);
    if (!cell) return;
    const piece = pieceOf.get(cell.sides.join());
    if (piece === undefined) return;
    const site = model.pieces[piece].sites.findIndex((s) => s.face === face);
    if (site >= 0) found[piece][site].push(p);
  };
  for (const d of directions(RAYS)) cast(d);
  let refined = 0;
  let unsampled = 0;
  const golden = Math.PI * (3 - Math.sqrt(5));
  model.pieces.forEach((p, i) => p.sites.forEach((site, k) => {
    if (found[i][k].length >= FEW) return;
    refined += 1;
    const to = sub(site.at, middle);
    if (length(to) < 1e-9) return;
    const u = normalize(to);
    const [e, f] = frameOf(u);
    for (const [spread, count] of [[0.05, 4000], [0.15, 8000], [0.4, 16000]] as const) {
      for (let j = 0; j < count; j++) {
        const r = Math.tan(spread * Math.sqrt((j + 0.5) / count));
        cast(normalize(add(u, add(scale(e, r * Math.cos(golden * j)), scale(f, r * Math.sin(golden * j))))));
      }
      if (found[i][k].length >= FEW) break;
    }
  }));

  const stickers: Sticker[] = [];
  model.pieces.forEach((p, piece) => p.sites.forEach((site, k) => {
    let points = found[piece][k];
    if (!points.length) {
      // Too thin for any ray: what the model itself has of it.
      unsampled += 1;
      points = p.spots.filter((s) => s.face === site.face).map((s) => s.p);
    }
    const centre = points.length ? mean(points) : site.at;
    const surface = model.faces[site.face].s;
    const sum = (points.length ? points : [site.at]).map((q) => normalAt(surface, q)).reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
    const normal = length(sum) > 0.05 ? normalize(sum) : normalize(sub(centre, middle));
    const onAxis = dot(centre, normal) > 0 && length(cross(centre, normal)) < AXIS;
    stickers.push({ index: stickers.length, piece, face: site.face, key: `${piece}:${k}`, colour: site.color, cell: p.sides.join(), centre, normal, onAxis, tangent: null, probes: thin(points, PROBES) });
  }));
  const W = stickers.length;

  // ------------------------------------------------------------------------------------------------ one place or two
  const stats: RemoldStats = { stickers: W, fewest: Math.min(...stickers.map((s) => s.probes.length)), refined, unsampled, tangents: 0, group: null, places: 0, tests: 0, close: 0, closest: [] };
  /** 1 if a point of the solved puzzle lies on this sticker, -1 if not, 0 if it is too near a cut or an edge to say. */
  const lies = (st: Sticker, q: Vec3): number => {
    if (Math.abs(model.under(q).h) > ON) return -1;
    const cell = model.cellOf(q);
    if (!cell) return 0;
    if (cell.sides.join() !== st.cell) return -1;
    const face = model.faceAt(q);
    return face === null ? 0 : face === st.face ? 1 : -1;
  };
  /** Whether the rotation g takes sticker a, where it is at home, exactly onto sticker b at home. */
  const covers = (a: Sticker, b: Sticker, g: Mat3): boolean => {
    stats.tests += 1;
    if (!a.probes.length || !b.probes.length) return length(sub(mat3Vec(g, a.centre), b.centre)) < 5e-3 && dot(mat3Vec(g, a.normal), b.normal) > 0.999;
    let sure = 0;
    for (const p of a.probes) {
      const r = lies(b, mat3Vec(g, p));
      if (r < 0) return false;
      sure += r;
    }
    const back = mat3Transpose(g);
    for (const p of b.probes) {
      const r = lies(a, mat3Vec(back, p));
      if (r < 0) return false;
      sure += r;
    }
    return 2 * sure >= a.probes.length + b.probes.length;
  };

  // The rotations the turns make, if they are finitely many.
  const regular = grips.every((g) => g.degrees > 0 && !g.odd) && !spec.jumbles;
  const group = regular ? closure(grips.map((g) => axisAngleMat3(g.axis, (g.degrees * Math.PI) / 180)), 120) : null;
  stats.group = group ? group.length : null;
  for (const st of stickers) {
    if (!st.onAxis) continue;
    const inPlace = (r: Mat3) => length(sub(mat3Vec(r, st.centre), st.centre)) < 2 * AXIS && dot(mat3Vec(r, st.normal), st.normal) > 0.99;
    const shows = spec.picture || !group || group.some((r, i) => i > 0 && inPlace(r) && !covers(st, st, r));
    if (shows) st.tangent = frameOf(st.normal)[0];
  }
  stats.tangents = stickers.filter((s) => s.tangent).length;

  // ------------------------------------------------------------------------------------------------ frames
  const cache: StickerFrame[][] = stickers.map(() => []);
  let frameOfSticker: (st: Sticker, m: Mat3) => StickerFrame;
  let colours: readonly string[] = spec.colors;

  if (spec.picture) {
    // Every rotation of a sticker shows: a frame is the exact image of the first sticker of its kind.
    if (!group) throw new Error(`${id}: a picture puzzle whose turns make no finite group`);
    const home: { centre: Vec3; normal: Vec3; tangent: Vec3 }[] = [];
    const kinds: number[] = [];
    for (const st of stickers) {
      const tangent = frameOf(st.normal)[0];
      let mine = { centre: st.centre, normal: st.normal, tangent };
      let isNew = true;
      search: for (const k of kinds) {
        for (const g of group) {
          if (length(sub(mat3Vec(g, stickers[k].centre), st.centre)) > NEAR || !covers(stickers[k], st, g)) continue;
          mine = { centre: mat3Vec(g, home[k].centre), normal: mat3Vec(g, home[k].normal), tangent: mat3Vec(g, home[k].tangent) };
          isNew = false;
          break search;
        }
      }
      if (isNew) kinds.push(st.index);
      home.push(mine);
    }
    colours = stickers.map((s) => `${spec.colors[s.colour]} (picture, sticker ${s.key})`);
    frameOfSticker = (st, m) => ({ key: st.key, colour: st.index, centre: mat3Vec(m, home[st.index].centre), normal: mat3Vec(m, home[st.index].normal), tangent: mat3Vec(m, home[st.index].tangent) });
    notes.push(`one picture runs over all stickers: each has its own colour and shows every turn in place (${kinds.length} kinds of sticker)`);
  } else {
    const grid = new Map<string, Place[]>();
    const cellAt = (c: Vec3, dx = 0, dy = 0, dz = 0) => `${Math.floor(c[0] / NEAR) + dx},${Math.floor(c[1] / NEAR) + dy},${Math.floor(c[2] / NEAR) + dz}`;
    const off = [-1, 0, 1];
    frameOfSticker = (st, m) => {
      const centre = mat3Vec(m, st.centre);
      const normal = mat3Vec(m, st.normal);
      const near: Place[] = [];
      for (const dx of off) for (const dy of off) for (const dz of off) for (const p of grid.get(cellAt(centre, dx, dy, dz)) ?? []) {
        if (length(sub(p.centre, centre)) < NEAR && dot(p.normal, normal) > 0.95) near.push(p);
      }
      near.sort((a, b) => length(sub(a.centre, centre)) - length(sub(b.centre, centre)));
      for (const p of near) {
        if (covers(st, p.sticker, mat3Mul(p.back, m))) return { key: st.key, colour: st.colour, centre: p.centre, normal: p.normal, ...(p.tangent ? { tangent: p.tangent } : {}) };
      }
      const tangent = st.tangent ? mat3Vec(m, st.tangent) : undefined;
      for (const p of near) {
        const d = Math.max(length(sub(p.centre, centre)), length(sub(p.normal, normal)), p.tangent && tangent ? length(sub(p.tangent, tangent)) : p.tangent || tangent ? 1 : 0);
        if (d < 2e-3) throw new Error(`${id}: sticker ${st.key} comes to a place with the frame of ${p.sticker.key}'s, which it does not cover`);
        if (d < 0.02) {
          stats.close += 1;
          if (stats.closest.length < 12) stats.closest.push(`${st.key} by ${p.sticker.key}: ${d.toFixed(4)}`);
        }
      }
      const place: Place = { sticker: st, back: mat3Transpose(m), centre, normal, tangent };
      const key = cellAt(centre);
      const list = grid.get(key);
      if (list) list.push(place);
      else grid.set(key, [place]);
      stats.places += 1;
      return { key: st.key, colour: st.colour, centre, normal, ...(tangent ? { tangent } : {}) };
    };
  }

  notes.push(
    `${W} stickers: every part of a coloured face that a piece shows (the model's sites)${spec.look.paint ? '; the puzzle is coloured plastic, so the app counts no stickers' : model.stickerCount !== W ? `; the app counts ${model.stickerCount}, leaving out ${W - model.stickerCount} too narrow to carry one` : ''}`,
    'no piece is held still: where no piece is fixed by the mechanism, turns of the whole puzzle are part of the group',
  );

  return {
    colours, tokens: [...plays.keys()], inverse, notes, model, stats, inside: { stickers, lies, covers },
    solved: () => root.clone(),
    apply,
    stickers(state) {
      const out = new Array<StickerFrame>(W);
      for (let i = 0; i < W; i++) {
        const st = stickers[i];
        const at = state.orientation(st.piece);
        out[i] = cache[i][at] ??= frameOfSticker(st, state.matrix(st.piece));
      }
      return out;
    },
  };
}

const built = new Map<string, Built>();
/** The built adapter of a puzzle (its model, tokens and frames), made on first use. */
export const remold = (id: string): Built => {
  let b = built.get(id);
  if (!b) built.set(id, (b = build(id as RemoldId)));
  return b;
};

export const adapters: EngineAdapter<State>[] = REMOLDS.filter((p) => !LEFT_OUT.includes(p.id)).map((p): EngineAdapter<State> => ({
  id: p.id,
  title: p.title,
  app: 'remold',
  get colours() {
    return remold(p.id).colours;
  },
  get tokens() {
    return remold(p.id).tokens;
  },
  get inverse() {
    return remold(p.id).inverse;
  },
  get notes() {
    return remold(p.id).notes;
  },
  solved: () => remold(p.id).solved(),
  apply: (state, token) => remold(p.id).apply(state, token),
  stickers: (state) => remold(p.id).stickers(state),
}));
