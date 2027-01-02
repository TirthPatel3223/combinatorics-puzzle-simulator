/**
 * Every puzzle of the assorted engine (src/assorted), one adapter each: crazy cubes and other crazy solids, Bermuda cubes,
 * pyraminxes and megaminxes, copters, 2x2x2s in other bodies, wheels, hexadecagons, polygon Square-1s, cheeses, war drums,
 * Oskar's Sloppy cube and the rest of its 213 library entries (the list in IDS).
 *
 * The engine is the same for all of them. A puzzle is a Spec (body, cuts, grips); its Model finds the pieces by sampling the
 * body; a State is one interned orientation per piece. So one generic adapter serves every spec:
 *
 *   tokens   per grip what a click in the app makes (app.ts `moveOf`, notation.ts `resolveMove`): the plain turn each way
 *            (`U`, `U'`; one token where two plain turns bring everything back), of `State.leastSteps` plain steps as a click is;
 *            on the jumbling puzzles and for grips without a plain turn also the turn to the next stop each way (`UF+` clockwise,
 *            `UF-` anticlockwise), which is the app's Jumble mode. Legality, the stops, the carried circles, the dragged
 *            layers, bars and bonds are the engine's own: `resolveMove` decides, `State.apply` turns.
 *   stickers one per piece, face of the body and colour cell of that face (an ink cell, or a colour where the plastic is
 *            dyed), found from the model's own sample points of the outside (`Piece.spots`). Centre = the mean of those points,
 *            normal = the mean outward normal of the face there, both in the piece's home pose and carried by the piece's
 *            orientation matrix (`State.matrix`, interned by the engine, so never turned step by step).
 *   places   The pieces are sampled, so the centres of two pieces of the same form are not exact copies of each other. Frames
 *            are therefore made equal where the pieces are: a piece in an orientation is compared with the placed pieces seen
 *            before, by asking the engine's own exact cut tests (`Model.sidesOf`, `outsideBy`) whether its sample points lie
 *            in the other piece when both are laid on each other, and the reverse (`fits`). In such a place a sticker takes
 *            the frame of the sticker seen there before if its points lie on that one and the reverse (`same`: on a face with
 *            several ink cells two pieces of one form need not carry them alike); else it gets a frame of its own. Two frames
 *            are thus the same numbers exactly when two stickers cover the same part of the same placed form; a square centre
 *            turned in place is one place.
 *   tangent  only for a sticker that lies on the axis it can be turned about in place (a grip with that axis, or a rotation
 *            of the solid) when the piece is not the same after that turn, or when something is printed on it.
 *   hidden   (1) pieces no face shows, where the spec keeps them and they can block (`Spec.hidden` without `yields`): one
 *            pseudo-sticker each, with a full frame; (2) the corner glued to the mechanism of the cubes without a core
 *            (`Spec.carry`): which circles stay with a half depends on where that corner is and how it is turned, so it gets a
 *            pseudo-sticker that shows exactly that. Nothing else is in a State.
 *   prints   `Spec.marks` on a piece (digits, padlocks, hollows): a sticker with a print gets a colour index of its own.
 */
import { outsideBy } from '../../../../src/assorted/body';
import { ASSORTED, type AssortedId } from '../../../../src/assorted/ids';
import { type Model, type Piece, modelOf } from '../../../../src/assorted/model';
import { type Move, resolveMove } from '../../../../src/assorted/notation';
import { type Spec, cycleOf } from '../../../../src/assorted/spec';
import { specOf } from '../../../../src/assorted/specs';
import { State } from '../../../../src/assorted/state';
import { gap, normalAt } from '../../../../src/assorted/surface';
import { rotationByAngle } from '../../../../src/curvy/orient';
import { IDENTITY3, type Mat3, type Vec3, add, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** The library entries this module exports (all of the engine's but the DianSheng 2x2 House, which is not in the list). */
export const IDS = [
  'qiyi-sail-2x2', 'mfjs-pandora-cube', 'super-triangle-cube-3x3', 'vk-3x3-sloping-frame-cube-2-solutions', 'grey-matter-3x3-bastinazo-cube', 'mefferts-venus-cube',
  'moyu-wheel-of-time', 'moyu-axis-time-wheel', 'moyu-fisher-time-wheel', 'diansheng-galaxy-2x2-magic-wheel', 'dayan-wheels-of-wisdom', 'z-christmas-tree-3x2x1',
  'shengshou-7-axis-3x3-cube', 'lanlan-five-star', 'mf8-crazy-2x2-plus-type-000', 'mf8-crazy-2x2-plus-type-001', 'mf8-crazy-2x2-plus-type-011',
  'shengshou-full-function-crazy-2x2', 'super-crazy-2x2', 'shengshou-crazy-2x2', 'dayan-mf8-crazy-3x3-2-faces', 'dayan-mf8-crazy-3x3-4-faces',
  'dayan-mf8-crazy-3x3-plus-mercury', 'dayan-mf8-crazy-3x3-plus-venus', 'dayan-mf8-crazy-3x3-plus-earth', 'dayan-mf8-crazy-3x3-plus-mars',
  'dayan-mf8-crazy-3x3-plus-jupiter', 'dayan-mf8-crazy-3x3-plus-saturn', 'dayan-mf8-crazy-3x3-plus-uranus', 'dayan-mf8-crazy-3x3-plus-neptune',
  'shengshou-crazy-3x3', 'calvins-full-function-crazy-3x3-center-locking', 'mf8-double-crazy-cube', 'shengshou-crazy-4x4', 'shengshou-crazy-4x4-v2',
  'shengshou-crazy-4x4-v3', 'shengshou-crazy-5x5-v1', 'shengshou-crazy-5x5-v2', 'shengshou-crazy-5x5-v3', 'shengshou-crazy-5x5-v4', 'diansheng-crazy-3x3x2',
  'mf8-crazy-pentahedron-mercury', 'mf8-crazy-pentahedron-venus', 'mf8-crazy-pentahedron-earth', 'mf8-crazy-pentahedron-mars', 'mf8-crazy-pentahedron-jupiter',
  'mf8-crazy-pentahedron-saturn', 'mf8-crazy-pentahedron-uranus', 'mf8-crazy-pentahedron-neptune', 'mf8-crazy-5-layer-pentahedron',
  'mf8-crazy-tetrahedron-plus-mercury', 'mf8-crazy-tetrahedron-plus-venus', 'mf8-crazy-tetrahedron-plus-earth', 'mf8-crazy-tetrahedron-plus-mars',
  'mf8-crazy-tetrahedron-plus-jupiter', 'mf8-crazy-tetrahedron-plus-saturn', 'mf8-crazy-tetrahedron-plus-uranus', 'mf8-crazy-tetrahedron-plus-neptune',
  'calvins-full-function-crazy-tetrahedron', 'aj-double-crazy-pyramid', 'shengshou-crazy-magic-tower', 'shengshou-crazy-tower', 'mf8-crazy-octahedron-i',
  'mf8-crazy-octahedron-ii', 'mf8-crazy-octahedron-iii', 'dayan-mf8-crazy-octahedron-plus-mercury', 'dayan-mf8-crazy-octahedron-plus-venus',
  'dayan-mf8-crazy-octahedron-plus-mars', 'dayan-mf8-crazy-octahedron-plus-jupiter', 'dayan-mf8-crazy-octahedron-plus-saturn', 'mf8-crazy-pyraminx-crystal',
  'mf8-multi-crazy-pyraminx-crystal', 'mf8-crazy-unicorn-cube', 'mf8-crazy-grilles-i', 'mf8-crazy-rhomdo-plus', 'calvins-horror-mirror-2x2', 'lee-crazy-mirror-2x2',
  'shengshou-crazy-mirror-3x3', 'lee-mirror-crazy-3x3x2', 'lee-ghost-crazy-3x3x2', 'lee-crazy-fisher-2x2', 'shengshou-phoenix-cube',
  'calvins-bao-niao-chao-feng-fisher-cube', 'moyu-crazy-fisher-cube', 'zepuzzles-crazy-fisher-2x3x3-tiled', 'lee-crazy-windmill-2x2', 'moyu-crazy-windmill-cube',
  'lanlan-curvy-windmill-cube', 'diansheng-galaxy-squished-2x2', 'diansheng-x2-cube', 'calvins-twisted-2x2', 'ziina-twisty-3x3', 'eitans-twist-cube', 'mfjs-dna-3x3',
  'eitans-fishertwist-cube', 'mfjs-fisher-dna-cube', 'mfjs-windmill-dna-cube', 'diansheng-galaxy-penrose-2x2', 'qiyi-pyramorphix', 'mozhi-pyramorphinx',
  'fangshi-limcube-2x2-transform-pyraminx', 'fangshi-limcube-2x2-frame-pyraminx', 'calvins-pyraminx-star-2x2', 'mefferts-pyrastar', 'xinglun-star-2x2',
  'lanlan-2x2-dodecahedron', 'diansheng-galaxy-barrel-2x2', 'lefun-deformed-3x3-centrosphere', 'lanlan-cane-ball', 'lanlan-scopperil', 'lanlan-wolf-tooth-cube',
  'armadillo-cube', 'zepuzzles-devil-fruit-2x2-v1', 'zepuzzles-devil-fruit-2x2-v2', 'zepuzzles-levinstone-2x2', 'qiyi-2x2-fto', 'lee-pyramid-pentahedron-tower-3x3',
  'witeden-rainbow-cube', 'dayan-hydrangea', 'limcube-hollow-xo-cube', 'lanlan-honey-copter', 'kanyon-kaleidoscope-cuboctahedron', 'sengso-war-drum-2',
  'sengso-war-drum-4', 'sengso-war-drum-5', 'limcube-circle-pyramorphix-i', 'limcube-circle-pyramorphix-ii', 'mf8-crystal-dreidel', 'mefferts-pyraminx-diamond',
  'ji-dia-in-dia-octahedron', 'lanlan-clover-octahedron-cube', 'super-gem-iii-cube-tetradecaminx', 'fangshi-limcube-void-star-wheel', 'verypuzzle-stingray',
  'verypuzzle-crazy-chopper', 'verypuzzle-crazy-chopper-f1', 'verypuzzle-cord', 'z-helicopter-cube', 'z-corner-cut-helicopter-cube', 'mf8-curvy-copter-iii',
  'mf8-3x3-curvy-copter', 'smaz-2x2-curvy-chop-cube', 'manish-cubo-copter-plus', 'manish-hexacopter', 'dayan-12-axis-puzzle-ball', 'yuxin-corner-helicopter-2x2',
  'fangshi-limcube-morpho-helenor-octavia', 'fangshi-limcube-morpho-deidamia', 'fangshi-limcube-morpho-helena', 'fangshi-limcube-morpho-marinita',
  'fangshi-limcube-venom-cube', 'mf8-grilles-i', 'fangshi-limcube-3x3-dreidel-v2', 'fangshi-kaleidoscope-hex-prism', 'limcube-2x2-transform-rhombohedron-ii',
  'limcube-rhombohedron-iii', 'tornado-wheel-cube', 'lantern-wheel-cube', 'multi-star-wheel-cube', 'witeden-rainbow-plus-cube', 'witeden-2x2-megaminx',
  'dayan-bermuda-cube-mercury', 'dayan-bermuda-cube-venus', 'dayan-bermuda-cube-earth', 'dayan-bermuda-cube-mars', 'dayan-bermuda-cube-jupiter',
  'dayan-bermuda-cube-saturn', 'dayan-bermuda-cube-uranus', 'dayan-bermuda-cube-neptune', 'dayan-bermuda-barrel', 'dayan-bermuda-house-i', 'dayan-bermuda-house-ii',
  'dayan-bermuda-sunflower', 'fenz-bermuda-pyraminx-mercury', 'fenz-bermuda-pyraminx-venus', 'fenz-bermuda-pyraminx-earth', 'fenz-bermuda-flower-mercury',
  'fenz-bermuda-flower-venus', 'fenz-bermuda-flower-earth', 'fenz-bermuda-flower-mars', 'dayan-bermuda-megaminx-mercury', 'dayan-bermuda-megaminx-venus',
  'dayan-bermuda-megaminx-earth', 'dayan-bermuda-megaminx-mars', 'dayan-bermuda-megaminx-jupiter', 'dayan-bermuda-megaminx-saturn', 'dayan-bermuda-megaminx-uranus',
  'dayan-bermuda-megaminx-neptune', 'oskar-sloppy-3x3x3', 'dayan-12-axis-hexadecagon', 'dayan-16-axis-hexadecagon', 'dayan-30-axis-hexadecagon',
  'dayan-30-axis-wheels-of-wisdom', 'lanlan-gear-honey-copter', 'mf8-super-square-1', 'fanxin-nautilus-cube', 'kanyon-triangle-1', 'kanyon-curvy-pentagon-1',
  'kanyon-hexagon-0', 'kanyon-hexagon-0-tower', 'kanyon-hexagon-1', 'kanyon-heptagon-1', 'kanyon-octagon-1', 'witeden-sq224', 'sq224-plus', 'square-wheel-2x2-ji-mod',
  'lefun-2-layered-cheese-puzzle', 'ayi-3-layered-cheese-puzzle', 'kanyon-square-honeycomb', 'calvins-x-2x2-v2', 'calvins-x-2x2-v3',
  'diansheng-2-layer-super-square-star', 'lefun-2x2-dart',
] as const satisfies readonly AssortedId[];

// -- tolerances --------------------------------------------------------------------------------------------------------------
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

interface TokenDef {
  readonly grip: number;
  readonly stop: boolean;
  /** The engine's sense: -1 clockwise, 1 anticlockwise. */
  readonly dir: 1 | -1;
}

export class Puzzle {
  readonly spec: Spec;
  readonly model: Model;
  readonly colours: string[];
  readonly tokens: string[] = [];
  readonly inverse: Record<string, string> = {};
  readonly notes: string[] = [];
  /** For the self-test: sample points left out, stickers that cannot be compared, tangents, places met. */
  readonly counts = { unsure: 0, blind: 0, tangents: 0, places: 0, spots: 0, lostMarks: 0 };
  private readonly defs = new Map<string, TokenDef>();
  private readonly prep: Prep[];
  private readonly parts: string[];
  /** The places found so far, by where their middle is. */
  private readonly places = new Map<string, Place[]>();
  /** Per piece and orientation: its stickers as the harness wants them. */
  private readonly known: Map<number, readonly StickerFrame[]>[];
  /** The corner glued to the mechanism (carry.ts), or -1. */
  private readonly glued: number;
  private readonly gluedWay: Vec3 | null = null;
  private readonly gluedColour: number = -1;
  private readonly gluedKnown = new Map<number, StickerFrame>();
  private readonly hiddenColour: number = -1;

  constructor(readonly id: AssortedId) {
    const spec = (this.spec = specOf(id));
    const model = (this.model = modelOf(spec));
    this.colours = spec.colors.map((c, i) => (spec.colors.indexOf(c) === i ? c : `${c} (${i})`));

    // -- tokens: what a click makes ---------------------------------------------------------------------------------------
    spec.grips.forEach((g, grip) => {
      if (g.degrees > 0) {
        if (cycleOf(g) === 2) this.token(g.name, g.name, { grip, stop: false, dir: -1 });
        else {
          this.token(g.name, `${g.name}'`, { grip, stop: false, dir: -1 });
          this.token(`${g.name}'`, g.name, { grip, stop: false, dir: 1 });
        }
      }
      if (spec.jumbles || !g.degrees) {
        this.token(`${g.name}+`, `${g.name}-`, { grip, stop: true, dir: -1 });
        this.token(`${g.name}-`, `${g.name}+`, { grip, stop: true, dir: 1 });
      }
    });

    // -- what is printed on which sticker ---------------------------------------------------------------------------------
    const bySides = new Map(model.pieces.map((p, i) => [p.sides.join(), i]));
    const printAt = new Map<string, Print[]>();
    const round = (x: number) => Math.round(x * 1e4) / 1e4;
    for (const m of spec.marks ?? []) {
      if (m.core) continue;
      const sides = model.sidesOf(m.at);
      const piece = sides ? bySides.get(sides.join()) : undefined;
      if (piece === undefined) {
        this.counts.lostMarks++;
        continue;
      }
      const key = `${piece}:${this.labelAt(model.pieces[piece], m.at).label}`;
      const print: Print = { at: m.at, dir: m.half > 0 || m.poly ? m.dir : null, sign: `${m.color}/${round(m.r)}/${round(m.half)}/${m.level ?? 0}/${m.poly?.length ?? 0}` };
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
        const normal = normalize(g.pts.reduce((a, p) => add(a, normalAt(spec.body[g.face].s, p)), [0, 0, 0] as Vec3));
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
      return { stickers, inside: thin(this.insideOf(piece), INSIDE), sides: piece.sides.join(), pseudo: piece.hidden && !spec.yields, prints, printed: labels.map((label) => printAt.has(`${i}:${label}`)) };
    });
    // A first version of what is known, without tangents: enough to lay a piece on itself.
    this.prep = plain;
    // -- tangents: where a turn in place shows ----------------------------------------------------------------------------
    this.prep = plain.map((prep, i) => ({
      ...prep,
      stickers: prep.stickers.map((s, k) => {
        if (!onAxis(s)) return s;
        const turns: Mat3[] = [];
        for (const g of spec.grips) if (Math.abs(dot(g.axis, s.normal)) > 0.999) turns.push(rotationByAngle(g.axis, g.degrees ? (g.degrees * Math.PI) / 180 : 1));
        for (const g of spec.group) if (!g.every((x, j) => Math.abs(x - IDENTITY3[j]) < 1e-6) && dot(mat3Vec(g, s.normal), s.normal) > 0.999) turns.push(g);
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
    const carrier = model.carrier as unknown as { glued?: number; circle?: readonly (Vec3 | null)[] } | null;
    this.glued = typeof carrier?.glued === 'number' ? carrier.glued : -1;
    if (spec.carry && this.glued < 0) throw new Error(`${id}: the glued corner was not found`);
    if (spec.carry && this.glued >= 0) {
      const { still, corner } = spec.carry;
      const sum = still === 'all' ? ([0, 0, 0] as Vec3) : still.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
      this.gluedWay = normalize(length(sum) > 1e-6 ? sum : corner);
      this.gluedColour = this.colours.length;
      this.colours.push('glued corner');
    }
    this.parts = model.pieces.map((p, i) => (carrier?.circle?.[i] ? 'circle' : p.hidden ? 'hidden' : ''));

    const shown = model.pieces.filter((p) => !p.hidden).length;
    const { unsure, blind, tangents, lostMarks } = this.counts;
    this.notes.push(
      `${spec.name} (${spec.kind}): ${shown} pieces with stickers${hidden ? `, ${hidden} hidden pieces that move and block (one pseudo-sticker each, colour "hidden piece")` : ''}${model.pieces.length - shown - hidden ? `, ${model.pieces.length - shown - hidden} hidden pieces that give way (not exported: they never block)` : ''}`,
      `grips: ${[...new Set(spec.grips.map((g) => `${g.group} ${g.degrees ? `${Math.round(g.degrees * 10) / 10} deg` : 'to stops'}${g.drags ? ', drags another layer' : ''}`))].join('; ')}`,
      `tokens: plain turns as a click makes them${spec.jumbles ? ', and + / - = to the next stop clockwise / anticlockwise (the angle depends on the state)' : ''}; legality from the engine (resolveMove)`,
      `spec flags: ${(['jumbles', 'bandaged', 'shifts', 'slice', 'wheels', 'halving', 'carry', 'bars', 'bonds', 'swaps'] as const).filter((k) => spec[k]).join(', ') || 'none'}`,
      "frames: sampled sticker centres; stickers that cover the same part of the same placed form share exact frames (compared with the engine's cut tests)",
      ...(tangents ? [`${tangents} stickers on a turning axis carry a tangent: their turn in place shows or matters`] : []),
      ...(this.glued >= 0 ? ['the corner glued to the mechanism carries a pseudo-sticker (colour "glued corner"): the circles that stay depend on where it is'] : []),
      ...(printColour.size ? [`${printColour.size} colour(s) are a colour with a print on it (Spec.marks)${lostMarks ? `; ${lostMarks} marks lie on no piece` : ''}`] : []),
      ...(unsure ? [`${unsure} sample points were left out of the comparisons (the cut tests do not give them back as their sticker)${blind ? `; ${blind} stickers have none left and always keep frames of their own` : ''}`] : []),
      'no fixed core is assumed: stickers are reported as the engine stores them',
    );
  }

  private token(name: string, inverse: string, def: TokenDef): void {
    if (this.defs.has(name)) throw new Error(`${this.id}: two tokens are called ${name}`);
    this.defs.set(name, def);
    this.tokens.push(name);
    this.inverse[name] = inverse;
  }

  /** The ink cell of a face a point is in, or -1. */
  private cellOf(p: Vec3, face: number): number {
    const { ink } = this.spec;
    return ink ? ink.findIndex((c) => c.face === face && c.sides.every(([s, side]) => gap(s, p) * side > 0)) : -1;
  }

  /** Which sticker of a piece in its home pose a point of the outside is on, by the engine's tests, and how deep it lies. */
  private labelAt(piece: Piece, q: Vec3): { readonly label: string; readonly depth: number } {
    const { d, face: hit } = outsideBy(this.spec, q, piece.inner);
    const face = this.spec.body[hit].same ?? hit;
    return { label: `${face}|${this.cellOf(q, face)}|${this.model.colorAt(q, face)}`, depth: d };
  }

  /** Points inside a piece: its own sample points, or its corners drawn in a little, as far as the cut tests place them in it. */
  private insideOf(piece: Piece): Vec3[] {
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
        else if (sides.join() !== B.sides || Math.abs(outsideBy(this.spec, q, piece.inner).d - depth) > DEPTH) return false;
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
  private placed(piece: number, orientation: number): readonly StickerFrame[] {
    const memo = this.known[piece];
    let out = memo.get(orientation);
    if (out) return out;
    const prep = this.prep[piece];
    const m = this.model.table.get(orientation);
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
        return { key: `${piece}:${k}`, colour: s.colour, ...spot.frame, ...(this.parts[piece] ? { part: this.parts[piece] } : {}) };
      });
    }
    memo.set(orientation, out);
    return out;
  }

  /** The glued corner as the mechanism sees it: where it is and which way the faces look whose circles stay with it. */
  private gluedSticker(orientation: number): StickerFrame {
    let out = this.gluedKnown.get(orientation);
    if (!out) {
      const m = this.model.table.get(orientation);
      const piece = this.model.pieces[this.glued];
      out = { key: `${this.glued}:g`, colour: this.gluedColour, centre: clean(scale(mat3Vec(m, piece.seat ?? piece.center), 0.5)), normal: clean(mat3Vec(m, this.gluedWay!)), part: 'glued corner' };
      this.gluedKnown.set(orientation, out);
    }
    return out;
  }

  solved(): State {
    return State.solved(this.model);
  }

  apply(state: State, token: string): State | null {
    const def = this.defs.get(token);
    if (!def) return null;
    const move: Move = { grip: def.grip, steps: def.stop ? 0 : state.leastSteps(def.grip), stop: 1, dir: def.dir };
    const turn = resolveMove(state, move);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn, false);
    return next;
  }

  stickers(state: State): StickerFrame[] {
    const out: StickerFrame[] = [];
    const n = this.model.pieces.length;
    for (let i = 0; i < n; i++) {
      const prep = this.prep[i];
      if (!prep.pseudo && !prep.stickers.length) continue;
      for (const s of this.placed(i, state.orientation(i))) out.push(s);
    }
    if (this.glued >= 0) out.push(this.gluedSticker(state.orientation(this.glued)));
    return out;
  }
}

const built = new Map<string, Puzzle>();
/** The puzzle behind an adapter, made on first use. */
export function puzzleOf(id: AssortedId): Puzzle {
  let p = built.get(id);
  if (!p) built.set(id, (p = new Puzzle(id)));
  return p;
}

function adapterOf(id: AssortedId): EngineAdapter<State> {
  const entry = ASSORTED.find((e) => e.id === id)!;
  return {
    id,
    title: entry.title,
    app: 'assorted',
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

export const adapters: EngineAdapter<State>[] = IDS.map(adapterOf);
