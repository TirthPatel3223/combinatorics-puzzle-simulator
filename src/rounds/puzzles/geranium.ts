/**
 * VeryPuzzle's Geraniums: circles of radius 1 whose middles are 1.3925 (or that divided by the golden ratio) apart, in directions
 * that are multiples of 18°. All ten are cut into the same seven shapes. A circle is stuck while a piece lies across its rim,
 * so how far one can turn before its neighbours move again depends on what has been turned before. Some circles do not show
 * when the puzzle is solved: they come free on the way.
 */
import { length, sub } from '../../puzzle/vec';
import type { Grip, Spec } from '../spec';
import { formatMove, parseSequence } from '../../assorted/notation';
import { type Model, State, cycleOf } from '../state';
import { FRAME_INK, type P2, type Tile, lay, tile, turned } from './flat';
import { GERANIUMS, SHAPES } from './petals.data';

export type GeraniumId = keyof typeof GERANIUMS;
const KINDS = ['arm', 'tip', 'pentagon', 'pane', 'dome', 'bar', 'star'] as const;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTU';
/** A turn is so many of these. */
export const STEP = 36;

const INK: Readonly<Record<string, string>> = {
  red: '#d42a22', orange: '#f0a21c', yellow: '#f2e21c', green: '#4aab1c', teal: '#62c8ae', light: '#7accee', sky: '#4ba6ea', purple: '#4a37ac', lilac: '#bda0d8', magenta: '#c42e6c', pink: '#f2a9b8', cream: '#ece4a4', white: '#f7f7f5', black: '#1d1e21',
};

interface Words {
  readonly name: string;
  readonly meta: string;
  readonly about: string;
  readonly example: string;
  /** Turns of a scramble. */
  readonly turns: number;
  readonly ink?: Readonly<Record<string, string>>;
  /** Short ways to free a hidden circle that chance hardly ever finds. A scramble begins with one of them. */
  readonly openings?: readonly string[];
}

/** The big pentagon in the very middle carries a triangle for each circle: the colour of the little piece beside that edge. */
function marksOf(tiles: readonly Tile[], middle: P2, degrees: number) {
  return [54, 126, 198, 270, 342].map((a) => {
    const beside = tiles.filter((t) => t.kind === 'tip').reduce((p, q) => {
      const off = ({ middle: m }: Tile) => Math.hypot(m[0] - middle[0] - 0.42 * Math.cos(((a + degrees) * Math.PI) / 180), m[1] - middle[1] - 0.42 * Math.sin(((a + degrees) * Math.PI) / 180));
      return off(q) < off(p) ? q : p;
    });
    const at = ([[0.238, -0.122], [0.238, 0.122], [0.062, 0]] as const).map((p) => {
      const [x, y] = turned(p, a + degrees);
      return [x + middle[0], y + middle[1]] as const;
    });
    return { at, color: beside.color };
  });
}

/**
 * Random turns of circles that are free, each to a place where another one comes free. Of a few such turns drawn at random the
 * one is taken that brings a rarely used circle on or leaves many free: left to chance alone, two circles soon turn to and fro
 * between each other while all the rest are stuck.
 */
export function wander(random: () => number, model: Model, turns: number, openings: readonly string[] = []): string[] {
  const { grips } = model.spec;
  const past = [State.solved(model)];
  const order: number[] = [];
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const used = grips.map(() => 0);
  const out: string[] = [];
  if (openings.length) {
    for (const m of parseSequence(model, pick(openings))) {
      const st = past[past.length - 1].clone();
      st.apply(st.step(m.grip, -m.dir * m.steps));
      past.push(st);
      order.push(m.grip);
      used[m.grip]++;
      out.push(formatMove(model, m));
    }
  }
  while (out.length < turns) {
    const st = past[past.length - 1];
    const last = order[order.length - 1] ?? -1;
    const free = [...st.free()].filter((g) => g !== last);
    const draws = Array.from({ length: 6 }, () => {
      if (!free.length) return null;
      const g = pick(free);
      const stops = st.stops(g, true);
      if (!stops.length) return null;
      const k = pick(stops);
      const next = st.clone();
      next.apply(st.step(g, k));
      const then = [...next.free()].filter((f) => f !== g);
      const rare = Math.min(...then.map((f) => used[f]));
      return { g, k, next, score: then.length - 1.5 * used[g] - rare + 2 * random() };
    }).filter((d) => d !== null);
    if (!draws.length) {
      // A dead end: some turns are taken back.
      for (let n = 1 + Math.floor(random() * 4); n > 0 && order.length; n--) {
        past.pop();
        used[order.pop()!]--;
        out.pop();
      }
      continue;
    }
    const { g, k, next } = draws.reduce((p, q) => (q.score > p.score ? q : p));
    past.push(next);
    used[g]++;
    order.push(g);
    const n = cycleOf(grips[g]);
    out.push(formatMove(model, 2 * k > n ? { grip: g, steps: n - k, stop: 0, dir: 1 } : { grip: g, steps: k, stop: 0, dir: -1 }));
  }
  return out;
}

/** The middle of the frame every puzzle is put round, in the lengths of the data. */
export function middleOf(id: GeraniumId): P2 {
  const { discs, hidden } = GERANIUMS[id];
  const span = (i: 0 | 1) => {
    const all = [...discs, ...hidden].map((p) => p[i]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  return [span(0), span(1)];
}

const groupOf = (id: GeraniumId, disc: number): string => {
  if (id === 'geranium-w') return disc < 10 ? 'Ring of circles' : 'Middle circle';
  return id.startsWith('super') ? (disc < 5 ? 'Outer circles' : 'Inner circles') : 'Circles';
};

function geranium(id: GeraniumId, words: Words): Omit<Spec, 'id'> {
  const { discs, hidden, colors, pieces } = GERANIUMS[id];
  const plain = pieces.map(([kind, x, y, turn, color]) => tile(KINDS[kind], SHAPES[KINDS[kind]], [x, y], 18 * turn, color));
  const black = (colors as readonly string[]).indexOf('black');
  const parts = plain.map((t, i): Tile => (black >= 0 && t.kind === 'pentagon' && t.color === black ? { ...t, color: -1, marks: marksOf(plain, t.middle, 18 * pieces[i][3]) } : t));
  // Olympic has black stickers; there the pentagons of the black circle are ordinary pieces.
  const own = id === 'olympic-geranium' ? plain : parts;
  const all: P2[] = [...discs, ...hidden];
  const mid = middleOf(id);
  const move = (p: P2): P2 => [p[0] - mid[0], p[1] - mid[1]];
  const placed = own.map((t): Tile => {
    const shift = lay(mid);
    return { ...t, middle: move(t.middle), center: sub(t.center, shift), walls: t.walls.map((w) => ({ ...w, c: move(w.c) })), corners: t.corners.map(move), marks: t.marks?.map((m) => ({ ...m, at: m.at.map(move) })), outline: t.outline!.map((p) => sub(p, shift)) };
  });
  const grips = all.map((p, i): Grip => {
    const name = LETTERS[i];
    const secret = i >= discs.length;
    const at = lay(move(p));
    return { name, label: secret ? `hidden circle ${name}` : `circle ${name}`, group: secret ? 'Hidden circles' : groupOf(id, i), axis: [0, 1, 0], at, degrees: STEP, rim: 1, holds: (q) => Math.hypot(q[0] - at[0], q[2] - at[2]) < 1, label3: [at[0], 0.35, at[2]] };
  });
  const marked = placed.findIndex((t) => t.marks);
  return {
    kind: 'Flat puzzle', name: words.name, meta: words.meta, about: words.about, example: words.example, plastic: '#17181b',
    colors: [...colors.map((c) => ({ ...INK, ...words.ink })[c]), ...FRAME_INK(id === 'mini-geranium')], parts: placed, grips, blocks: true,
    legend: `<code>A3</code> = circle A clockwise by three steps of ${STEP}°, <code>A3'</code> = anticlockwise. A click or a button turns on to the next angle at which a circle beside it comes free. A circle is stuck while a piece lies across its rim. <code>(…) x 3</code> repeats.`,
    radius: Math.max(...placed.map((t) => Math.hypot(...t.middle))) + 0.95,
    views: {
      corner: { dir: [0, 1, 0.75], up: [0, 1, 0] },
      face: { dir: [0, 1, 0], up: [0, 0, -1] },
      edge: { dir: [0, 0.32, 1], up: [0, 1, 0] },
    },
    solved: (s) => placed.every((t, i) => {
      const p = s.center(i);
      if (i === marked) return s.poseId(i) === 0;
      return placed.some((home) => home.color === t.color && home.kind === t.kind && !home.marks && length(sub(home.center, p)) < 1e-3);
    }),
    // The circle whose middle is nearest, of those that can turn if there is one; a hidden one only for want of others.
    click: (_part, now, point, free) => {
      const near = grips.filter((g) => g.holds(now)).map((g) => ({ g, score: Math.hypot(point[0] - g.at[0], point[2] - g.at[2]) + (free(g.name) ? 0 : 10) + (g.group === 'Hidden circles' ? 3 : 0) }));
      return near.length ? near.reduce((a, b) => (b.score < a.score ? b : a)).g.name : grips[0].name;
    },
    scramble: (random, model) => wander(random, model, words.turns, words.openings),
  };
}

const by = 'VeryPuzzle · Leslie Le';
const NEON = { red: '#f01810', yellow: '#dbe60c', green: '#0cdc20' };
const FIRST = { red: '#d8322c', yellow: '#e2dc12', green: '#16a51a', light: '#38a8e0', purple: '#3d2499' };
export const geraniums: Readonly<Record<GeraniumId, Omit<Spec, 'id'>>> = {
  'mini-geranium': geranium('mini-geranium', {
    name: 'Mini Geranium', meta: by, turns: 30, example: "A3 B3 A3' B3'", ink: NEON,
    about: 'Two circles of the Geranium. Each has an arm-shaped star of yellow pieces between four lenses; whatever lens lies in the crossing goes round with either circle. A circle can only turn while no piece lies across its rim.',
  }),
  'pocket-geranium': geranium('pocket-geranium', {
    name: 'Pocket Geranium', meta: by, turns: 36, example: "A3 B3 A3' B3'", ink: FIRST,
    about: 'Three circles of the Geranium in a row. The middle one crosses the left one in a lens and the right one in a wider part, so it has two different kinds of neighbours to come free for.',
  }),
  'geranium-puzzle': geranium('geranium-puzzle', {
    name: 'Geranium', meta: `${by}, 2013`, turns: 45, example: "A3 C A3' C'", ink: FIRST,
    about: 'Five circles that all share the pentagon in the middle. Its five little triangles show which way round it belongs. A circle turns only while no piece lies across its rim, so what can move next depends on where the last turn stopped.',
  }),
  'geranium-plus': geranium('geranium-plus', {
    name: 'Geranium Plus', meta: by, turns: 45, example: "A3 C A3' C'", ink: { ...FIRST, red: '#d62a0c', yellow: '#fbe90a', green: '#55b012', light: '#66c4e6', purple: '#533d9c' },
    about: 'The Geranium with every arm cut once more, into a little star and three bars. The extra cuts let more pieces change places.',
  }),
  'geranium-v': geranium('geranium-v', {
    name: 'Geranium V', meta: by, turns: 60, example: "A3 B3 A3' B3'", ink: { ...FIRST, red: '#cc1410', yellow: '#fbe90a', green: '#4aaa14', light: '#55c0e2', purple: '#40308c' },
    about: 'Five circles round a pink star that none of them holds. It moves all the same: five more circles are hidden between the visible ones and come free when their rims happen to be clear.',
  }),
  'geranium-w': geranium('geranium-w', {
    name: 'Geranium W', meta: by, turns: 140, example: "A3 B3 A3' B3'",
    about: 'Ten circles in a ring, one in the middle and ten more hidden between them: twenty-one turning rings and 279 pieces, the largest puzzle of the family.',
  }),
  'olympic-geranium': geranium('olympic-geranium', {
    name: 'Olympic Geranium', meta: by, turns: 60, example: "A3 D3 A3' D3'", ink: { light: '#8ad4f2' },
    about: 'Five circles placed like the Olympic rings. The lenses where two rings cross are white.',
  }),
  'butterfly-geranium': geranium('butterfly-geranium', {
    openings: ["E4 C3' B4' D3 G3", "E4 C3' B4' D3 G4'", "D3 C4 B4' E G4", "D3 C3' E4 B5 G3'", "C3' B4' D4' E2' G4'"],
    name: 'Butterfly Geranium', meta: by, turns: 70, example: "A3 B4 A3' B4'",
    about: 'Six circles make the wings of a butterfly, a seventh one is hidden in its body and brings the pink pieces out.',
  }),
  'super-geranium': geranium('super-geranium', {
    name: 'Super Geranium', meta: by, turns: 90, example: "A F3 A' F3'",
    about: 'A Geranium with a second ring of five circles round it, ten circles in all.',
  }),
  'super-geranium-plus': geranium('super-geranium-plus', {
    name: 'Super Geranium Plus', meta: by, turns: 90, example: "A F3 A' F3'",
    about: 'The Super Geranium with every arm cut once more, into a little star and three bars.',
  }),
};

export const GERANIUM_OF = {
  'verypuzzle-mini-geranium': 'mini-geranium',
  'verypuzzle-pocket-geranium': 'pocket-geranium',
  'verypuzzle-geranium': 'geranium-puzzle',
  'verypuzzle-geranium-plus': 'geranium-plus',
  'verypuzzle-geranium-v': 'geranium-v',
  'verypuzzle-geranium-w': 'geranium-w',
  'verypuzzle-olympic-geranium': 'olympic-geranium',
  'verypuzzle-butterfly-geranium': 'butterfly-geranium',
  'verypuzzle-super-geranium': 'super-geranium',
  'verypuzzle-super-geranium-plus': 'super-geranium-plus',
} as const satisfies Record<string, GeraniumId>;
