/**
 * Every puzzle of the cube-mods engine (src/cubemods), one adapter each: the Clover Cubes, the LimCube 2x2 + Skewb cubes
 * (SuperZ, WonderZ, GhostZ, HyperV, CakeZ), the Crucis Cubes, the eye cubes and the rest of its list (CUBEMODS).
 *
 * The engine is a fork of the assorted engine (src/assorted): a puzzle is a Spec (body, cuts, grips), its Model finds the
 * pieces by sampling the body, a State is one interned orientation per piece. The adapter is therefore the one of
 * assorted-family.ts, written over a small `Kit` of the engine's own functions so that the other engines that sample
 * their pieces (src/prisms and src/shapemods, see prisms-family.ts and shapemods-family.ts) use the same code. What the forks do not have is left out: carried circles, dragged
 * layers, bars, bodies of several parts.
 *
 *   tokens   per grip what a click in the app makes (app.ts `moveOf`, notation.ts `resolveMove`): one plain turn each way
 *            (`U`, `U'`; one token where two plain turns bring everything back); on the jumbling puzzles and for grips without
 *            a plain turn also the turn to the next stop each way (`UF+` clockwise, `UF-` anticlockwise), which is the app's
 *            Jumble mode. Legality, the stops and the bonds are the engine's own: `resolveMove` decides, `State.apply` turns.
 *   stickers one per piece, face of the body and colour cell of that face, found from the model's own sample points of the
 *            outside (`Piece.spots`). Centre = the mean of those points, normal = the mean outward normal of the face there,
 *            both in the piece's home pose and carried by the piece's orientation matrix (`Model.table`).
 *   places   The pieces are sampled, so the centres of two pieces of the same form are not exact copies of each other. Frames
 *            are made equal where the pieces are: a piece in an orientation is compared with the placed pieces seen before, by
 *            asking the engine's own cut tests (`Model.sidesOf`, the face a point is under) whether its sample points lie in
 *            the other piece when both are laid on each other, and the reverse. In such a place a sticker takes the frame of
 *            the sticker seen there before if its points lie on that one and the reverse; else it gets a frame of its own.
 *   tangent  only for a sticker that lies on the axis it can be turned about in place when the piece is not the same after
 *            that turn, or when something is printed on it.
 *   hidden   pieces no face shows, where the spec keeps them and they can block (`Spec.hidden` without `yields`): one
 *            pseudo-sticker each, with a full frame.
 *   prints   `Spec.marks` on a piece (slots, eyes): a sticker with a print gets a colour index of its own.
 */
import { rotationByAngle } from '../../../../src/curvy/orient';
import { CUBEMODS, type CubeModId } from '../../../../src/cubemods/ids';
import { modelOf } from '../../../../src/cubemods/model';
import { resolveMove } from '../../../../src/cubemods/notation';
import { specOf } from '../../../../src/cubemods/specs';
import { State } from '../../../../src/cubemods/state';
import { gap, normalAt } from '../../../../src/cubemods/surface';
import { IDENTITY3, type Mat3, type Vec3, add, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

// -- what the adapter needs of an engine ------------------------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface KitSpec {
  readonly name: string;
  readonly kind: string;
  readonly body: ReadonlyArray<{ readonly s: any; readonly color: number; readonly inner?: boolean }>;
  readonly colors: readonly string[];
  /** `odd`: a grip that only lines the cuts of the solved shape up (shapemods); it is no token and no turn in place. */
  readonly grips: ReadonlyArray<{ readonly name: string; readonly group: string; readonly axis: Vec3; readonly degrees: number; readonly odd?: boolean }>;
  /** Rotations that take the uncoloured solid and its cuts to themselves, where the engine knows them. */
  readonly group?: readonly Mat3[];
  readonly ink?: ReadonlyArray<{ readonly face: number; readonly sides: ReadonlyArray<readonly [s: any, side: 1 | -1]> }>;
  readonly marks?: ReadonlyArray<{ readonly at: Vec3; readonly dir: Vec3; readonly half: number; readonly r: number; readonly color: number; readonly level?: number }>;
  readonly hidden?: boolean;
  readonly yields?: boolean;
  readonly jumbles?: boolean;
  readonly shifts?: boolean;
  readonly bandaged?: boolean;
  readonly bonds?: unknown;
  readonly slots?: boolean;
  readonly shell?: unknown;
}

export interface KitPiece {
  readonly sides: readonly number[];
  readonly hull: readonly Vec3[];
  readonly spots: ReadonlyArray<{ readonly p: Vec3; readonly face: number; readonly color: number }>;
  readonly center: Vec3;
  /** Inside a fixed shell (cubemods only). */
  readonly inner?: boolean;
  /** The faces that bound this piece, index for index those of the spec's body, where they are not the body's own (shapemods: a sunken circle). */
  readonly body?: ReadonlyArray<{ readonly s: any }>;
}

export interface KitModel {
  readonly pieces: readonly KitPiece[];
  colorAt(p: Vec3, face: number): number;
  sidesOf(p: Vec3): readonly number[] | null;
}

export interface KitToken<M> {
  readonly name: string;
  readonly inverse: string;
  readonly move: M;
}

/** One engine: the functions of its own modules, nothing re-implemented. St is its state, M what it calls a move. */
export interface Kit<St, M> {
  readonly app: string;
  readonly entries: ReadonlyArray<{ readonly id: string; readonly title: string }>;
  specOf(id: string): KitSpec;
  modelOf(spec: KitSpec): KitModel;
  /** The home state; every call gives a state of its own. */
  solved(model: KitModel): St;
  tokensOf(spec: KitSpec, model: KitModel): ReadonlyArray<KitToken<M>>;
  /** The state after the move (a new object), or null where the engine refuses it. */
  move(state: St, move: M): St | null;
  /** How a piece lies: the engine's interned rotation and its number (equal numbers, equal rotations, for all states of a model). */
  pose(state: St, piece: number): { readonly id: number; readonly m: Mat3 };
  gap(s: any, p: Vec3): number;
  normalAt(s: any, p: Vec3): Vec3;
  /** Said of the tokens in the export's notes. */
  readonly tokenNote?: string;
}

/** A move of the assorted engine and its forks (notation.ts `Move`). */
export interface ForkMove {
  readonly grip: number;
  /** Plain turns, or 0 for a turn to a stop. */
  readonly steps: number;
  readonly stop: number;
  /** -1 clockwise, 1 anticlockwise. */
  readonly dir: 1 | -1;
}

/** What a click makes in the forks of the assorted engine: one plain turn each way, and to the next stop where layers jumble. */
export function forkTokens(spec: KitSpec): KitToken<ForkMove>[] {
  const out: KitToken<ForkMove>[] = [];
  spec.grips.forEach((g, grip) => {
    if (g.degrees > 0) {
      if (Math.round(360 / g.degrees) === 2) out.push({ name: g.name, inverse: g.name, move: { grip, steps: 1, stop: 1, dir: -1 } });
      else {
        out.push({ name: g.name, inverse: `${g.name}'`, move: { grip, steps: 1, stop: 1, dir: -1 } });
        out.push({ name: `${g.name}'`, inverse: g.name, move: { grip, steps: 1, stop: 1, dir: 1 } });
      }
    }
    if (spec.jumbles || !g.degrees) {
      out.push({ name: `${g.name}+`, inverse: `${g.name}-`, move: { grip, steps: 0, stop: 1, dir: -1 } });
      out.push({ name: `${g.name}-`, inverse: `${g.name}+`, move: { grip, steps: 0, stop: 1, dir: 1 } });
    }
  });
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// -- tolerances (those of assorted-family.ts) ---------------------------------------------------------------------------------
/** The middles of two placed pieces that fill the same space are nearer than this (they are sampled, not exact). */
const NEAR = 0.25;
/** A sample point of the outside lies as deep under the body's faces after the pieces are laid on each other as before. */
const DEPTH = 2.5e-3;
/** A sticker whose centre is nearer than this to the axis along its normal can be turned in place. */
const ON_AXIS = 0.1;
/** Sample points used to compare two pieces: so many of the outside for every sticker, and so many of the inside. */
const PER_STICKER = 8;
const INSIDE = 14;
/** Two prints are the same one if they lie this near each other. */
const PRINT = 2e-3;

interface Frame {
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly tangent?: Vec3;
}

interface HomeSticker {
  /** `${face}|${cell}|${colour}` as the engine's own tests give it for a point of this sticker. */
  readonly label: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** Set where turning in place shows. */
  readonly tangent: Vec3 | null;
  /** Sample points of it, and how deep each lies under the body's faces. */
  readonly test: ReadonlyArray<{ readonly p: Vec3; readonly depth: number }>;
}

interface Print {
  readonly at: Vec3;
  /** The way a bar runs; null for a disc. */
  readonly dir: Vec3 | null;
  readonly sign: string;
}

/** What is known of one piece in its home pose. */
interface Prep {
  readonly stickers: readonly HomeSticker[];
  /** Sample points inside the piece. */
  readonly inside: readonly Vec3[];
  readonly sides: string;
  /** Shown by no sticker, but it moves and can block: a pseudo-sticker. */
  readonly pseudo: boolean;
  /** What is printed on a sticker of it that can be turned in place (Spec.marks). */
  readonly prints: readonly Print[];
}

/** A sticker of a placed piece: the first seen that covers this part of the place, and the frame every later one takes over. */
interface Spot {
  readonly piece: number;
  readonly sticker: number;
  /** From the world to that piece's home pose. */
  readonly back: Mat3;
  readonly frame: Frame;
}

/** One placed form: the first piece seen that fills this space. */
interface Place {
  readonly piece: number;
  readonly back: Mat3;
  readonly middle: Vec3;
  readonly spots: Spot[];
}

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));
const mean = (all: readonly Vec3[]): Vec3 => scale(all.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / all.length);
const clean = (v: Vec3): Vec3 => [v[0] + 0, v[1] + 0, v[2] + 0];
/** A unit vector square to n. */
const squareTo = (n: Vec3): Vec3 => {
  const k = [0, 1, 2].reduce((a, b) => (Math.abs(n[b]) < Math.abs(n[a]) ? b : a));
  const e: Vec3 = [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0];
  return normalize(sub(e, scale(n, dot(e, n))));
};

export class ForkPuzzle<St, M> {
  readonly spec: KitSpec;
  readonly model: KitModel;
  readonly colours: string[];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  /** For the self-test: sample points left out, stickers that cannot be compared, tangents, places met. */
  readonly counts = { unsure: 0, blind: 0, tangents: 0, places: 0, spots: 0, lostMarks: 0 };
  private readonly defs = new Map<string, M>();
  private prep: Prep[];
  /** The places found so far, by where their middle is. */
  private readonly places = new Map<string, Place[]>();
  /** Per piece and orientation: its stickers as the harness wants them. */
  private readonly known: Map<number, readonly StickerFrame[]>[];
  private readonly hiddenColour: number = -1;

  constructor(
    readonly kit: Kit<St, M>,
    readonly id: string,
  ) {
    const spec = (this.spec = kit.specOf(id));
    const model = (this.model = kit.modelOf(spec));
    this.colours = spec.colors.map((c, i) => (spec.colors.indexOf(c) === i ? c : `${c} (${i})`));

    // -- tokens: what a click makes ---------------------------------------------------------------------------------------
    for (const t of kit.tokensOf(spec, model)) {
      if (this.defs.has(t.name)) throw new Error(`${id}: two tokens are called ${t.name}`);
      this.defs.set(t.name, t.move);
      this.tokens.push(t.name);
      this.inverse[t.name] = t.inverse;
    }

    // -- what is printed on which sticker ---------------------------------------------------------------------------------
    const bySides = new Map(model.pieces.map((p, i) => [p.sides.join(), i]));
    const printAt = new Map<string, Print[]>();
    const round = (x: number) => Math.round(x * 1e4) / 1e4;
    for (const m of spec.marks ?? []) {
      const sides = model.sidesOf(m.at);
      const piece = sides ? bySides.get(sides.join()) : undefined;
      if (piece === undefined) {
        this.counts.lostMarks++;
        continue;
      }
      const key = `${piece}:${this.labelAt(model.pieces[piece], m.at).label}`;
      const print: Print = { at: m.at, dir: m.half > 0 ? m.dir : null, sign: `${m.color}/${round(m.r)}/${round(m.half)}/${m.level ?? 0}` };
      printAt.set(key, [...(printAt.get(key) ?? []), print]);
    }

    // -- stickers at home -----------------------------------------------------------------------------------------------
    const printColour = new Map<string, number>();
    const onAxis = (s: { centre: Vec3; normal: Vec3 }) => dot(s.centre, s.normal) > 0 && length(sub(s.centre, scale(s.normal, dot(s.centre, s.normal)))) < ON_AXIS;
    const plain = model.pieces.map((piece, i): Prep & { printed: boolean[] } => {
      const groups = new Map<string, { colour: number; face: number; pts: Vec3[]; test: { p: Vec3; depth: number }[] }>();
      for (const s of piece.spots) {
        const label = `${s.face}|${this.cellOf(s.p, s.face)}|${s.color}`;
        let g = groups.get(label);
        if (!g) groups.set(label, (g = { colour: s.color, face: s.face, pts: [], test: [] }));
        g.pts.push(s.p);
        // Only points that the engine's tests give back as this sticker can tell whether another sticker lies on it.
        const own = this.labelAt(piece, s.p);
        if (own.label === label && model.sidesOf(s.p)?.join() === piece.sides.join()) g.test.push({ p: s.p, depth: own.depth });
        else this.counts.unsure++;
      }
      const labels = [...groups.keys()].sort();
      const prints: Print[] = [];
      const stickers = labels.map((label): HomeSticker => {
        const g = groups.get(label)!;
        const marks = printAt.get(`${i}:${label}`);
        let colour = g.colour;
        const centre = mean(g.pts);
        const normal = normalize(g.pts.reduce((a, p) => add(a, kit.normalAt((piece.body?.[g.face] ?? spec.body[g.face]).s, p)), [0, 0, 0] as Vec3));
        if (marks) {
          const key = `${g.colour}:${marks.map((m) => m.sign).sort().join(' ')}`;
          if (!printColour.has(key)) {
            printColour.set(key, this.colours.length);
            this.colours.push(`${spec.colors[g.colour]} printed ${printColour.size}`);
          }
          colour = printColour.get(key)!;
          // A print shows a turn in place; elsewhere it is one more colour, and the piece lies where its like does.
          if (onAxis({ centre, normal })) prints.push(...marks);
        }
        if (!g.test.length) this.counts.blind++;
        return { label, colour, centre, normal, tangent: null, test: thin(g.test, PER_STICKER) };
      });
      const hidden = !piece.spots.length;
      return { stickers, inside: thin(this.insideOf(piece), INSIDE), sides: piece.sides.join(), pseudo: hidden && !spec.yields, prints, printed: labels.map((label) => printAt.has(`${i}:${label}`)) };
    });
    // A first version of what is known, without tangents: enough to lay a piece on itself.
    this.prep = plain;
    // -- tangents: where a turn in place shows ----------------------------------------------------------------------------
    this.prep = plain.map((prep, i) => ({
      ...prep,
      stickers: prep.stickers.map((s, k) => {
        if (!onAxis(s)) return s;
        const turns: Mat3[] = [];
        for (const g of spec.grips) if (!g.odd && Math.abs(dot(g.axis, s.normal)) > 0.999) turns.push(rotationByAngle(g.axis, g.degrees ? (g.degrees * Math.PI) / 180 : 1));
        for (const g of spec.group ?? []) if (!g.every((x, j) => Math.abs(x - IDENTITY3[j]) < 1e-6) && dot(mat3Vec(g, s.normal), s.normal) > 0.999) turns.push(g);
        if (!prep.printed[k] && turns.every((g) => this.fits(i, i, g) && this.same(i, k, i, k, g))) return s;
        this.counts.tangents++;
        return { ...s, tangent: squareTo(s.normal) };
      }),
    }));
    this.known = model.pieces.map(() => new Map());

    // -- hidden state -----------------------------------------------------------------------------------------------------
    const hidden = this.prep.filter((p) => p.pseudo).length;
    if (hidden) {
      this.hiddenColour = this.colours.length;
      this.colours.push('hidden piece');
    }

    const shown = model.pieces.filter((p) => p.spots.length).length;
    const { unsure, blind, tangents, lostMarks } = this.counts;
    this.notes.push(
      `${spec.name} (${spec.kind}): ${shown} pieces with stickers${hidden ? `, ${hidden} hidden pieces that move and block (one pseudo-sticker each, colour "hidden piece")` : ''}${model.pieces.length - shown - hidden ? `, ${model.pieces.length - shown - hidden} hidden pieces that give way (not exported: they never block)` : ''}`,
      `grips: ${[...new Set(spec.grips.map((g) => `${g.group} ${g.degrees ? `${Math.round(g.degrees * 10) / 10} deg` : 'to stops'}${g.odd ? ' (lines the solved shape up: no token)' : ''}`))].join('; ')}`,
      kit.tokenNote ?? `tokens: plain turns as a click makes them${spec.jumbles ? ', and + / - = to the next stop clockwise / anticlockwise (the angle depends on the state)' : ''}; legality from the engine (resolveMove)`,
      `spec flags: ${(['jumbles', 'bandaged', 'shifts', 'bonds', 'slots', 'shell', 'hidden', 'yields'] as const).filter((k) => spec[k]).join(', ') || 'none'}`,
      "frames: sampled sticker centres; stickers that cover the same part of the same placed form share exact frames (compared with the engine's cut tests)",
      ...(tangents ? [`${tangents} stickers on a turning axis carry a tangent: their turn in place shows or matters`] : []),
      ...(printColour.size ? [`${printColour.size} colour(s) are a colour with a print on it (Spec.marks)${lostMarks ? `; ${lostMarks} marks lie on no piece` : ''}`] : []),
      ...(unsure ? [`${unsure} sample points were left out of the comparisons (the cut tests do not give them back as their sticker)${blind ? `; ${blind} stickers have none left and always keep frames of their own` : ''}`] : []),
      'no fixed core is assumed: stickers are reported as the engine stores them',
    );
  }

  /** The ink cell of a face a point is in, or -1. */
  private cellOf(p: Vec3, face: number): number {
    const { ink } = this.spec;
    return ink ? ink.findIndex((c) => c.face === face && c.sides.every(([s, side]) => this.kit.gap(s, p) * side > 0)) : -1;
  }

  /** How far a point is outside the body of a piece (negative inside) and the face it is nearest to, among the faces the piece can show. */
  private outsideBy(p: Vec3, piece: KitPiece): { readonly d: number; readonly face: number } {
    const inner = !!piece.inner;
    let d = -Infinity;
    let face = 0;
    this.spec.body.forEach((f, i) => {
      if (!!f.inner !== inner) return;
      const h = this.kit.gap((piece.body?.[i] ?? f).s, p);
      if (h > d) [d, face] = [h, i];
    });
    return { d, face };
  }

  /** Which sticker of a piece in its home pose a point of the outside is on, by the engine's tests, and how deep it lies. */
  private labelAt(piece: KitPiece, q: Vec3): { readonly label: string; readonly depth: number } {
    const { d, face } = this.outsideBy(q, piece);
    return { label: `${face}|${this.cellOf(q, face)}|${this.model.colorAt(q, face)}`, depth: d };
  }

  /** Points inside a piece: its own sample points, or its corners drawn in a little, as far as the cut tests place them in it. */
  private insideOf(piece: KitPiece): Vec3[] {
    const want = piece.sides.join();
    const drawn = piece.hull.map((p) => add(piece.center, scale(sub(p, piece.center), 0.88)));
    return [...piece.hull, ...drawn].filter((p) => this.model.sidesOf(p)?.join() === want);
  }

  /** Whether the rotation g lays all of piece a into piece b (both in their home pose): its sample points, and what is printed on it. */
  private into(a: number, b: number, g: Mat3): boolean {
    const A = this.prep[a];
    const B = this.prep[b];
    const piece = this.model.pieces[b];
    let unsure = 0;
    let count = 0;
    for (const s of A.stickers) {
      for (const { p, depth } of s.test) {
        count++;
        const q = mat3Vec(g, p);
        const sides = this.model.sidesOf(q);
        if (!sides) unsure++;
        else if (sides.join() !== B.sides || Math.abs(this.outsideBy(q, piece).d - depth) > DEPTH) return false;
      }
    }
    for (const p of A.inside) {
      count++;
      const sides = this.model.sidesOf(mat3Vec(g, p));
      if (!sides) unsure++;
      else if (sides.join() !== B.sides) return false;
    }
    // Nothing to compare: then every placed piece is a place of its own.
    if (!count || unsure > 1 + 0.1 * count) return false;
    // A print shows a turn in place that the plastic does not.
    for (const mark of A.prints) {
      const q = mat3Vec(g, mark.at);
      const way = mark.dir && mat3Vec(g, mark.dir);
      if (!B.prints.some((o) => o.sign === mark.sign && length(sub(o.at, q)) < PRINT && (!way || !o.dir || Math.abs(dot(way, o.dir)) > 0.999))) return false;
    }
    return true;
  }

  /** Piece a turned by g fills exactly the space of piece b (both in their home pose). */
  private fits(a: number, b: number, g: Mat3): boolean {
    const [A, B] = [this.prep[a], this.prep[b]];
    return A.pseudo === B.pseudo && A.prints.length === B.prints.length && this.into(a, b, g) && this.into(b, a, mat3Transpose(g));
  }

  /** Every sample point of sticker k of piece a, turned by g, lies on sticker l of piece b. */
  private onto(a: number, k: number, b: number, l: number, g: Mat3): boolean {
    const { test } = this.prep[a].stickers[k];
    const { label } = this.prep[b].stickers[l];
    const piece = this.model.pieces[b];
    return test.length > 0 && test.every(({ p }) => this.labelAt(piece, mat3Vec(g, p)).label === label);
  }

  /** The two stickers cover the same part of the outside, where g lays piece a on piece b. */
  private same(a: number, k: number, b: number, l: number, g: Mat3): boolean {
    return this.onto(a, k, b, l, g) && this.onto(b, l, a, k, mat3Transpose(g));
  }

  /** The place a piece in an orientation fills: one met before, or a new one. */
  private placeOf(piece: number, m: Mat3): Place {
    const middle = mat3Vec(m, this.model.pieces[piece].center);
    const [cx, cy, cz] = middle.map((x) => Math.floor(x / NEAR));
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (let k = cz - 1; k <= cz + 1; k++) {
          for (const place of this.places.get(`${i},${j},${k}`) ?? []) {
            if (length(sub(place.middle, middle)) <= NEAR && this.fits(piece, place.piece, mat3Mul(place.back, m))) return place;
          }
        }
      }
    }
    const place: Place = { piece, back: mat3Transpose(m), middle, spots: [] };
    const key = `${cx},${cy},${cz}`;
    const list = this.places.get(key);
    if (list) list.push(place);
    else this.places.set(key, [place]);
    this.counts.places++;
    return place;
  }

  /** The stickers of a piece in an orientation, with the frames of the place it is in. */
  private placed(piece: number, orientation: number, m: Mat3): readonly StickerFrame[] {
    const memo = this.known[piece];
    let out = memo.get(orientation);
    if (out) return out;
    const prep = this.prep[piece];
    const place = this.placeOf(piece, m);
    const back = mat3Transpose(m);
    if (prep.pseudo) {
      // All of the piece's pose: nothing of it shows, and how it lies decides what it blocks.
      if (!place.spots.length) place.spots.push({ piece, sticker: -1, back, frame: { centre: clean(place.middle), normal: clean(mat3Vec(m, [1, 0, 0])), tangent: clean(mat3Vec(m, [0, 1, 0])) } });
      out = [{ key: `${piece}:h`, colour: this.hiddenColour, ...place.spots[0].frame, part: 'hidden' }];
    } else {
      out = prep.stickers.map((s, k) => {
        const centre = mat3Vec(m, s.centre);
        // The sampled centres of two stickers that cover the same part can lie well apart: only the cut tests tell.
        let spot = place.spots.find((o) => this.same(piece, k, o.piece, o.sticker, mat3Mul(o.back, m)));
        if (!spot) {
          spot = { piece, sticker: k, back, frame: { centre: clean(centre), normal: clean(mat3Vec(m, s.normal)), ...(s.tangent ? { tangent: clean(mat3Vec(m, s.tangent)) } : {}) } };
          place.spots.push(spot);
          this.counts.spots++;
        }
        return { key: `${piece}:${k}`, colour: s.colour, ...spot.frame };
      });
    }
    memo.set(orientation, out);
    return out;
  }

  solved(): St {
    return this.kit.solved(this.model);
  }

  apply(state: St, token: string): St | null {
    const move = this.defs.get(token);
    return move === undefined ? null : this.kit.move(state, move);
  }

  stickers(state: St): StickerFrame[] {
    const out: StickerFrame[] = [];
    const n = this.model.pieces.length;
    for (let i = 0; i < n; i++) {
      const prep = this.prep[i];
      if (!prep.pseudo && !prep.stickers.length) continue;
      const { id, m } = this.kit.pose(state, i);
      for (const s of this.placed(i, id, m)) out.push(s);
    }
    return out;
  }
}

/** The adapters of one engine, each of which builds its puzzle on first use. */
export function familyOf<St, M>(kit: Kit<St, M>): { readonly puzzleOf: (id: string) => ForkPuzzle<St, M>; readonly adapters: EngineAdapter<St>[] } {
  const built = new Map<string, ForkPuzzle<St, M>>();
  const puzzleOf = (id: string): ForkPuzzle<St, M> => {
    let p = built.get(id);
    if (!p) built.set(id, (p = new ForkPuzzle(kit, id)));
    return p;
  };
  const adapters = kit.entries.map(
    ({ id, title }): EngineAdapter<St> => ({
      id,
      title,
      app: kit.app,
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
    }),
  );
  return { puzzleOf, adapters };
}

// -- the cube mods ------------------------------------------------------------------------------------------------------------
const CUBEMODS_KIT: Kit<State, ForkMove> = {
  app: 'cubemods',
  entries: CUBEMODS,
  specOf: (id) => specOf(id as CubeModId),
  modelOf: (spec) => modelOf(spec as ReturnType<typeof specOf>),
  solved: (model) => State.solved(model as ReturnType<typeof modelOf>),
  tokensOf: forkTokens,
  pose: (state, piece) => ({ id: state.orientation(piece), m: state.matrix(piece) }),
  move(state, move) {
    const turn = resolveMove(state, move);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn, false);
    return next;
  },
  gap,
  normalAt,
};

const family = familyOf(CUBEMODS_KIT);
export const puzzleOf = family.puzzleOf;
export const adapters: EngineAdapter<State>[] = family.adapters;
