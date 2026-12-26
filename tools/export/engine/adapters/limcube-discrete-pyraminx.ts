/**
 * LimCube (FangShi) Discrete Pyraminx (src/discretepyraminx): six edge bars that turn in 45 degree steps (always
 * tried through the engine's own sweep check) and the two halves of the 2x2x2 core that turn by 90 / 180 degrees
 * when the side bars line up with the axis. Legality always comes from DiscreteState.check, never re-implemented.
 *
 * Stickers (52 visible, as on the real puzzle: 4 faces x (6 blade faces + 6 wings + 1 cap)):
 *   - 12 blades x 2 coloured faces. A blade is a rigid body whose pose is fixed by its slot (face, direction).
 *   - 24 wings, a sticker each, placed from the RIGID slot (state.rigid), not the settled one (state.wings). The
 *     settled wing places are a function of (rigid, blades), but rigid is the true state the engine keeps: it decides
 *     later core turns (coreWings) and isSolved, so it is the hidden state of rule 4. Using it as the wing frame
 *     exposes exactly that information.
 *   - 4 caps, one per capped core cell, placed at the octant the cell is in. A cap that has moved under a tip is
 *     invisible on the real puzzle but still changes later behaviour (post collisions) and the solved state, so it is
 *     kept (rule 4). The four plain cells are interchangeable and invisible: no stickers.
 */
import { add, mat3Vec, scale, type Vec3 } from '../../../../src/puzzle/vec';
import { wingHullPoints } from '../../../../src/discretepyraminx/collide';
import {
  FACE_COLOR,
  HALVES,
  TIPS,
  WINGS,
  halfMatrix,
  halfShape,
  octantSigns,
  wingMatrix,
} from '../../../../src/discretepyraminx/geometry';
import { coreMove, edgeMove } from '../../../../src/discretepyraminx/notation';
import { DiscreteState, type Move } from '../../../../src/discretepyraminx/state';
import type { EngineAdapter, StickerFrame } from '../adapter';

const COLOURS = ['blue', 'green', 'orange', 'yellow'] as const;
const colourIndex = (c: string): number => COLOURS.indexOf(c as (typeof COLOURS)[number]);

// -- tokens: edge turns of 45 degrees (+ clockwise, - back), core turns of 90 / 180 degrees (*X, *X', *X2) --
const BY_TOKEN = new Map<string, Move>();
const INVERSE: Record<string, string> = {};
for (let edge = 0; edge < 6; edge++) {
  const plus = edgeMove(edge, 1);
  const minus = edgeMove(edge, -1);
  BY_TOKEN.set(plus.label, plus.move);
  BY_TOKEN.set(minus.label, minus.move);
  INVERSE[plus.label] = minus.label;
  INVERSE[minus.label] = plus.label;
  const cw = coreMove(edge, 1);
  const ccw = coreMove(edge, -1);
  const half = coreMove(edge, 2);
  BY_TOKEN.set(cw.label, cw.move);
  BY_TOKEN.set(ccw.label, ccw.move);
  BY_TOKEN.set(half.label, half.move);
  INVERSE[cw.label] = ccw.label;
  INVERSE[ccw.label] = cw.label;
  INVERSE[half.label] = half.label;
}
const TOKENS = [...BY_TOKEN.keys()];

// -- sticker geometry in the solved pose --
const mean = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((a, p) => add(a, p), [0, 0, 0] as Vec3), 1 / pts.length) as Vec3;

const BLADE_FACES = HALVES.flatMap((h) => {
  const shape = halfShape(h.id);
  return ([0, 1] as const).map((i) => ({
    half: h.id,
    key: `b${h.id}:${i}`,
    colour: colourIndex(h.colors[i]),
    centre: mean([shape.blade.tip, shape.blade.mid, shape.blade.feet[i]]),
    normal: shape.wings[i].normal,
  }));
});
const WING_STICKERS = WINGS.map((w) => ({
  wing: w.id,
  key: `w${w.id}`,
  colour: colourIndex(w.color),
  centre: mean(wingHullPoints(w.id)),
  normal: halfShape(w.half).wings[w.index].normal,
}));
const CAP_COLOUR = TIPS.map((t) => colourIndex(FACE_COLOR[t]));

export const adapter: EngineAdapter<DiscreteState> = {
  id: 'limcube-discrete-pyraminx',
  title: 'LimCube Discrete Pyraminx',
  app: 'discretepyraminx',
  colours: [...COLOURS],
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => DiscreteState.solved(),
  apply(state, token) {
    const m = BY_TOKEN.get(token)!;
    if (!state.check(m).ok) return null;
    const next = state.clone();
    next.apply(m);
    return next;
  },
  stickers(state): StickerFrame[] {
    const out: StickerFrame[] = [];
    for (const s of BLADE_FACES) {
      const r = halfMatrix(s.half, state.halves[s.half]);
      out.push({ key: s.key, colour: s.colour, centre: mat3Vec(r, s.centre), normal: mat3Vec(r, s.normal) });
    }
    for (const s of WING_STICKERS) {
      const r = wingMatrix(s.wing, state.rigid[s.wing]);
      out.push({ key: s.key, colour: s.colour, centre: mat3Vec(r, s.centre), normal: mat3Vec(r, s.normal) });
    }
    state.cells.forEach((cell, octant) => {
      if (cell >= 4) return;
      const signs = octantSigns(octant);
      out.push({
        key: `cap${cell}`,
        colour: CAP_COLOUR[cell],
        centre: scale(signs, 1 / 3) as Vec3,
        normal: scale(signs, 1 / Math.sqrt(3)) as Vec3,
      });
    });
    return out;
  },
  notes: [
    'tokens: edge bars 45 degree steps (UF+ / UF-), core halves *UF, *UF\', *UF2 (90, back, 180); 90/180 degree bar turns are compositions of 45 steps',
    'wing stickers use the rigid slot (the engine\'s true state), not the settled drawing slot; 4 caps always listed even when under a tip',
    'legality = DiscreteState.check (align rule, collisions, wing settling)',
  ],
};
