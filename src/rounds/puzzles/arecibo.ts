/**
 * Six flat puzzles of crossing circles. Five are printed ones: the Arecibo and its family, whose circles stand 0.82 radii apart, and
 * the Pyramium, 0.82 along either diagonal. Their pieces are solid plastic. Where a full set of cuts has closed, no piece ever lies
 * across a rim; the Arecibo Plus and the Rainbow Arecibo only have the cuts of 120° turns, so a circle left at 60° stops some others.
 *
 * On VeryPuzzle's Algol ten arcs of one circle's rim, 36° apart, cut the other into triangles and bones by turns. Two more shapes, a
 * horn and a leaf, fill the same room as a triangle and a bone, and they lie across the other rim after most turns. The cuts of all
 * four never close, but every stop from which something else can move is a multiple of 36°.
 */
import { formatMove } from '../../assorted/notation';
import { length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { type Model, State, cycleOf } from '../state';
import { ALGOL, ARECIBO, ARECIBO_PLUS, type Crossing, PYRAMIUM, RAINBOW_ARECIBO, RAINBOW_ARECIBO_PLUS } from './arecibo.data';
import { type P2, type Tile, lay, tile } from './flat';
import { wander } from './geranium';

export const CROSSINGS = { arecibo: ARECIBO, 'arecibo-plus': ARECIBO_PLUS, 'rainbow-arecibo': RAINBOW_ARECIBO, 'rainbow-arecibo-plus': RAINBOW_ARECIBO_PLUS, pyramium: PYRAMIUM, algol: ALGOL } as const satisfies Record<string, Crossing>;
export type CrossingId = keyof typeof CROSSINGS;

/** Radius of the disc in the middle of either of Algol's circles. */
export const HUB = 0.288;
/** How wide the puzzle is beyond its circles. */
export const MARGIN: Readonly<Record<CrossingId, number>> = { arecibo: 0.12, 'arecibo-plus': 0.12, 'rainbow-arecibo': 0.12, 'rainbow-arecibo-plus': 0.12, pyramium: 0.12, algol: 0.36 };

/** The middle of the box round the circles. */
function middleOf(id: CrossingId): P2 {
  const span = (i: 0 | 1) => {
    const all = CROSSINGS[id].circles.map((c) => c[i]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  return [span(0), span(1)];
}
export const circlesOf = (id: CrossingId): P2[] => {
  const m = middleOf(id);
  return CROSSINGS[id].circles.map(([x, y]) => [x - m[0], y - m[1]]);
};

const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)];

/** Random turns of circles that are never stuck. None is followed by itself, and every circle is used about as often as any other. */
function stir(random: () => number, model: Model, turns: number): string[] {
  const { grips } = model.spec;
  const used = grips.map(() => 0);
  let last = -1;
  return Array.from({ length: turns }, () => {
    const from = grips.map((_, g) => g).filter((g) => g !== last);
    const least = Math.min(...from.map((g) => used[g]));
    last = pick(from.filter((g) => used[g] <= least + 1), random);
    used[last]++;
    return turn(model, last, 1 + Math.floor(random() * (cycleOf(grips[last]) - 1)));
  });
}

const turn = (model: Model, grip: number, k: number): string => {
  const n = cycleOf(model.spec.grips[grip]);
  return formatMove(model, 2 * k > n ? { grip, steps: n - k, stop: 0, dir: 1 } : { grip, steps: k, stop: 0, dir: -1 });
};

/**
 * Rounds for circles that mostly turn by 120° and may also stop at 60°. A round first turns all of them by 120° at random. Then
 * three that do not stop each other go on by odd steps of 60°, the middle one turns if that is a way to set it free, and odd steps
 * of the three lead back to where everything can move. Left to chance alone the three would block the rest nearly all the time.
 */
function rounds(random: () => number, model: Model, plain: number, trios: readonly (readonly string[])[], hidden?: string): string[] {
  const { grips } = model.spec;
  const open = grips.map((_, g) => g).filter((g) => grips[g].name !== hidden);
  const out: string[] = [];
  let state = State.solved(model);
  let last = -1;
  type Steps = readonly (readonly [grip: number, k: number])[];
  /** Draws turns until some leave the circles free that are wanted, and makes them. */
  const make = (draw: () => Steps, wanted: readonly number[]): boolean => {
    for (let tries = 0; tries < 400; tries++) {
      const next = state.clone();
      const steps = draw();
      if (!steps.every(([g, k]) => next.canTurn(g) && (next.apply(next.step(g, k)), true)) || !wanted.every((g) => next.canTurn(g))) continue;
      out.push(...steps.map(([g, k]) => turn(model, g, k)));
      last = steps[steps.length - 1][0];
      state = next;
      return true;
    }
    return false;
  };
  /** Some circles in a random order that does not begin with the one turned last, each by one of some steps. */
  const each = (circles: readonly number[], by: readonly number[]) => (): Steps => {
    const list = [...circles];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    if (list[0] === last) list.push(list.shift()!);
    return list.map((g) => [g, pick(by, random)]);
  };
  /** 120° turns, each one that leaves as many circles free as any can; all circles by turns, so that none is left out. */
  const calm = () => {
    const used = grips.map(() => 0);
    for (let k = 0; k < plain; k++) {
      const draws = open.filter((g) => g !== last && state.canTurn(g)).flatMap((g) => [2, 4].map((by) => {
        const next = state.clone();
        next.apply(next.step(g, by));
        return { g, by, next, score: open.filter((o) => next.canTurn(o)).length - used[g] + 0.9 * random() };
      }));
      const best = draws.reduce((p, q) => (q.score > p.score ? q : p));
      out.push(turn(model, best.g, best.by));
      used[best.g]++;
      last = best.g;
      state = best.next;
    }
  };
  for (let round = 0; round < 4; round++) {
    calm();
    const trio = trios[round % trios.length].map((name) => model.gripNamed(name));
    const before = { state, last, length: out.length };
    const middle = hidden === undefined ? -1 : model.gripNamed(hidden);
    const away = make(each(trio, [1, 3, 5]), middle < 0 ? trio : [middle]) && (middle < 0 || make(() => [[middle, pick([2, 4], random)]], trio.slice(0, 1)));
    if (away && make(each(trio, [1, 3, 5]), open)) continue;
    ({ state, last } = before);
    out.length = before.length;
  }
  calm();
  return out;
}

interface Words {
  readonly name: string;
  readonly meta: string;
  readonly about: string;
  readonly example: string;
  readonly colors: readonly string[];
  readonly degrees: number;
  /** Names of the circles in the order of the data, and what they are called. */
  readonly names: readonly (readonly [name: string, label: string])[];
  /** Turns of a scramble; on a puzzle with `trios` those of 120° in a round. */
  readonly turns: number;
  /** Circles may be stuck. */
  readonly blocks?: boolean;
  readonly strides?: Spec['strides'];
  /** A circle in the middle of the puzzle that is stuck when it is solved. */
  readonly hidden?: readonly [name: string, label: string];
  /** Circles that can all stand at 60° without stopping each other. */
  readonly trios?: readonly (readonly string[])[];
}

/** Colours after those of the pieces: the frame, and what is dark in the grooves. */
const PRINTED = ['#1b1b1d', '#0b0b0c'] as const;
/** Clear acrylic, steel, the holes in the screws. */
const ACRYLIC = ['#dfeaf0', '#a9adb3', '#2a2c30'] as const;

function crossing(id: CrossingId, words: Words): Omit<Spec, 'id'> {
  const { shapes, pieces } = CROSSINGS[id];
  const mid = middleOf(id);
  const circles = circlesOf(id);
  const tiles = pieces.map(([kind, x, y, turn, color]) => tile(`k${kind}`, shapes[kind], [x - mid[0], y - mid[1]], turn, color));
  const hubs = id !== 'algol' ? [] : circles.map((middle, color): Tile => ({
    kind: 'hub', center: lay(middle), middle, walls: [{ c: middle, side: -1, r: HUB }], color, housing: true,
    corners: Array.from({ length: 12 }, (_, i): P2 => [middle[0] + HUB * Math.cos((i * Math.PI) / 6), middle[1] + HUB * Math.sin((i * Math.PI) / 6)]),
  }));
  const parts = [...tiles, ...hubs];
  const names = words.hidden ? [...words.names, words.hidden] : words.names;
  const grips = names.map(([name, label], i): Grip => {
    const at = lay(circles[i] ?? [0, 0]);
    return { name, label, group: i < circles.length ? 'Circles' : 'Hidden circles', axis: [0, 1, 0], at, degrees: words.degrees, rim: 1, holds: (p) => Math.hypot(p[0] - at[0], p[2] - at[2]) < 1, label3: [at[0], 0.42, at[2]] };
  });
  const places = new Map<string, Tile[]>();
  for (const t of tiles) places.set(`${t.kind} ${t.color}`, [...(places.get(`${t.kind} ${t.color}`) ?? []), t]);
  const code = (s: string) => `<code>${s}</code>`;
  const a = words.names[0][0];
  return {
    kind: 'Flat puzzle', name: words.name, meta: words.meta, about: words.about, example: words.example,
    colors: [...words.colors, ...(id === 'algol' ? ACRYLIC : PRINTED)], plastic: '#101011', parts, grips,
    blocks: words.blocks, strides: words.strides,
    ...(id === 'algol' ? { clear: { pieces: 0.9, fixed: [0.1, 0.34, 1] } } : {}),
    legend: `${code(a)} = circle ${a} clockwise by ${words.degrees}°, ${code(`${a}'`)} = anticlockwise${words.degrees < 120 ? `, ${code(`${a}2`)} = by ${2 * words.degrees}°` : ''}. ${
      words.blocks ? `${words.strides ? '' : 'A click or a button turns on to the next angle at which the other circle comes free. '}A circle is stuck while a piece lies across its rim. ` : ''
    }${code('(…) x 3')} repeats.`,
    radius: Math.max(...circles.map((c) => Math.hypot(...c))) + 1 + MARGIN[id] + (id === 'algol' ? 0 : 0.03),
    views: {
      corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
      face: { dir: [0, 1, 0], up: [0, 0, -1] },
      edge: { dir: [0, 0.32, 1], up: [0, 1, 0] },
    },
    // Pieces of one shape and colour may stand for each other.
    solved: (s) => tiles.every((t, i) => {
      const p = s.center(i);
      return places.get(`${t.kind} ${t.color}`)!.some((home) => length(sub(home.center, p)) < 1e-3);
    }),
    // The circle whose middle is nearest, of those that can turn if there is one; a hidden one only for want of others.
    click: (_part, now, point, free) => {
      const near = grips.filter((g) => g.holds(now)).map((g) => ({ g, score: Math.hypot(point[0] - g.at[0], point[2] - g.at[2]) + (free(g.name) ? 0 : 10) + (g.group === 'Hidden circles' ? 3 : 0) }));
      return near.length ? near.reduce((p, q) => (q.score < p.score ? q : p)).g.name : grips[0].name;
    },
    scramble: (random, model) => (words.trios ? rounds(random, model, words.turns, words.trios, words.hidden?.[0]) : words.blocks ? wander(random, model, words.turns) : stir(random, model, words.turns)),
  };
}

const LEFT_RIGHT = [['L', 'left circle'], ['R', 'right circle']] as const;
const RING = [['A', 'top circle'], ['B', 'upper right circle'], ['C', 'lower right circle'], ['D', 'bottom circle'], ['E', 'lower left circle'], ['F', 'upper left circle']] as const;
const MIDDLE = ['M', 'middle circle'] as const;

export const crossings: Readonly<Record<CrossingId, Omit<Spec, 'id'>>> = {
  arecibo: crossing('arecibo', {
    name: 'Arecibo', meta: 'El Cubitero · Vladi Delimollov, 2021', degrees: 120, names: LEFT_RIGHT, turns: 36, example: "L R L' R'",
    colors: ['#c4231f', '#fbb812', '#1688a2'],
    about: 'Two circles that overlap by more than half, both turning by 120°. Their rims cut each other into 69 pieces of six shapes, the smallest a 260th of a circle, and no piece ever lies across a rim. Pieces of the same shape and colour can stand for each other.',
  }),
  'arecibo-plus': crossing('arecibo-plus', {
    name: 'Arecibo Plus', meta: 'Xu Hai Kun, 2022', degrees: 60, blocks: true, strides: [2, 1], names: [['A', 'top circle'], ['B', 'right circle'], ['C', 'left circle'], MIDDLE], trios: [['A', 'B', 'C']], turns: 8, example: "A2 M2 B2' M2'",
    colors: ['#6cc864', '#c8161f', '#1b46b8', '#86cdf0', '#a83c92', '#e9a54e', '#eceef0'],
    about: 'Three circles of the Arecibo in a triangle, and a fourth one hidden in the middle, whose rim runs through all three. An outer circle can also stop halfway, at 60°. The other two still turn then, but the middle one is stuck.',
  }),
  'rainbow-arecibo': crossing('rainbow-arecibo', {
    name: 'Rainbow Arecibo', meta: 'Xu Hai Kun, 2022', degrees: 60, blocks: true, strides: [2, 1], names: RING, hidden: ['M', 'hidden middle circle'], trios: [['A', 'C', 'E'], ['B', 'D', 'F']], turns: 11, example: "A2 C2 B2' E2'",
    colors: ['#f28a2a', '#f6e214', '#6cc41e', '#2f74c4', '#6a42a6', '#d23a2c', '#d255a8'],
    about: 'Six circles of the Arecibo in a ring. Every one reaches past the middle, so all six share the little hexagon there. A circle can also stop halfway, at 60°; only the next but one on either side still turn then. If all three of those stand halfway, the rims can also line up round the middle, and a hidden seventh circle comes free.',
  }),
  'rainbow-arecibo-plus': crossing('rainbow-arecibo-plus', {
    name: 'Rainbow Arecibo Plus', meta: 'Xu Hai Kun, 2022', degrees: 60, names: [...RING, MIDDLE], turns: 90, example: "A M B' M'",
    colors: ['#52b83c', '#f2e312', '#f08c2c', '#d5402f', '#7a5cc0', '#1f6fd0', '#c05aa8'],
    about: 'The Rainbow Arecibo with more cuts and a seventh circle in the middle. All seven turn by 60° and none is ever stuck. 301 pieces of five shapes, 108 of them the smallest triangle.',
  }),
  pyramium: crossing('pyramium', {
    name: 'Pyramium', meta: 'Xu Hai Kun, 2022', degrees: 90, turns: 60, example: "A B D' E", names: [['A', 'top circle'], ['B', 'middle left circle'], ['C', 'middle right circle'], ['D', 'bottom left circle'], ['E', 'bottom circle'], ['F', 'bottom right circle']],
    colors: ['#b5171f', '#1644b4', '#4aa8cc', '#4ba63e', '#e79a9c', '#dfa23a', '#ee5a1e'],
    about: 'Six circles piled up like a pyramid, one on two on three, all turning by 90°. 83 pieces of four shapes. The orange flower lies where two crossings meet, so four circles can take it apart.',
  }),
  algol: crossing('algol', {
    name: 'Algol', meta: 'VeryPuzzle · Dmitry Andreev, 2018', degrees: 36, blocks: true, names: LEFT_RIGHT, turns: 60, example: "L4 R L4' R'",
    colors: ['#1cc6b2', '#6c0fa2'],
    about: 'Two circles of clear plastic pieces, only four shapes among them. Triangles and bones follow each other every 36°, but the horns and leaves lie across the other rim after most turns, and where they are now decides how far a circle has to go before the other one moves again.',
  }),
};

export const CROSSING_OF = {
  arecibo: 'arecibo',
  'arecibo-plus': 'arecibo-plus',
  'rainbow-arecibo': 'rainbow-arecibo',
  'rainbow-arecibo-plus': 'rainbow-arecibo-plus',
  pyramium: 'pyramium',
  'verypuzzle-algol': 'algol',
} as const satisfies Record<string, CrossingId>;
