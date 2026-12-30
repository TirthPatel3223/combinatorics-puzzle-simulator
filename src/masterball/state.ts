/**
 * Where the 32 pieces are. A slot is a layer (0 to 3 from the north pole down) and a segment (0 to 7 anticlockwise seen from above;
 * segment 0 lies to the right of the front seam). The 16 rotations that take the ball's cuts to themselves move the 16 slots of a pair
 * of layers so that no two do the same, so the slot of a piece also tells how it lies there, and a list of slots is the whole state.
 * +y is the north pole, +z the front seam.
 */
import type { Mat3, Vec3 } from '../puzzle/vec';

export const SEGMENTS = 8;
export const LAYERS = 4;
export const PIECES = SEGMENTS * LAYERS;
const STEP = (2 * Math.PI) / SEGMENTS;
const mod = (n: number) => ((n % SEGMENTS) + SEGMENTS) % SEGMENTS;

export const slotOf = (layer: number, segment: number): number => layer * SEGMENTS + mod(segment);
export const layerOf = (slot: number): number => Math.floor(slot / SEGMENTS);
export const segmentOf = (slot: number): number => slot % SEGMENTS;

export interface Grip {
  readonly name: string;
  readonly label: string;
  readonly group: string;
  readonly degrees: 45 | 180;
  /** A plain turn is clockwise seen from this end. */
  readonly axis: Vec3;
  /** The layer that turns, or the first of the four segments that flip over. */
  readonly layer?: number;
  readonly from?: number;
}

const LAYER_NAMES = [['N', 'top cap'], ['n', 'upper band'], ['s', 'lower band'], ['S', 'bottom cap']] as const;
/** Towards a compass direction on the equator. */
export const onEquator = (angle: number): Vec3 => [Math.sin(angle), 0, Math.cos(angle)];

export const GRIPS: readonly Grip[] = [
  ...LAYER_NAMES.map(([name, label], layer): Grip => ({ name, label, group: 'Layers', degrees: 45, axis: layer < 2 ? [0, 1, 0] : [0, -1, 0], layer })),
  ...[...'ABCDEFGH'].map((name, from): Grip => ({
    name,
    label: `half ball, segments ${from + 1} to ${((from + 3) % SEGMENTS) + 1}`,
    group: from < 4 ? 'Half the ball' : 'The other half',
    degrees: 180,
    axis: onEquator((from + 2) * STEP),
    from,
  })),
];
export const gripNamed = (name: string): number => GRIPS.findIndex((g) => g.name === name);
export const cycle = (grip: number): number => 360 / GRIPS[grip].degrees;

export const holds = (grip: number, slot: number): boolean => {
  const { layer, from } = GRIPS[grip];
  return layer !== undefined ? layerOf(slot) === layer : mod(segmentOf(slot) - from!) < SEGMENTS / 2;
};

export interface Turn {
  readonly grip: number;
  /** Plain turns, clockwise if positive. */
  readonly steps: number;
}
export const invertTurn = (t: Turn): Turn => ({ grip: t.grip, steps: -t.steps });
/** About the grip's axis, right-handed. */
export const angleOf = ({ grip, steps }: Turn): number => (-steps * GRIPS[grip].degrees * Math.PI) / 180;

/** Where a turn takes the piece of a slot. */
export function carry({ grip, steps }: Turn, slot: number): number {
  if (!holds(grip, slot)) return slot;
  const { layer, from } = GRIPS[grip];
  const [l, s] = [layerOf(slot), segmentOf(slot)];
  if (layer !== undefined) return slotOf(l, layer < 2 ? s - steps : s + steps);
  return steps % 2 ? slotOf(LAYERS - 1 - l, 2 * from! + 3 - s) : slot;
}

/** The rotation that takes the piece of slot `home` to slot `now`; both in the same pair of layers. */
export function pose(home: number, now: number): Mat3 {
  const over = layerOf(home) !== layerOf(now);
  const k = over ? segmentOf(now) + segmentOf(home) + 1 : segmentOf(now) - segmentOf(home);
  const [c, s] = [Math.cos(k * STEP), Math.sin(k * STEP)];
  return over ? [-c, 0, s, 0, -1, 0, s, 0, c] : [c, 0, s, 0, 1, 0, -s, 0, c];
}

/** The 16 ways to hold the ball: what each does to the slots. */
const HOLDS: readonly (readonly number[])[] = Array.from({ length: 2 * SEGMENTS }, (_, g) =>
  Array.from({ length: PIECES }, (_, slot) => {
    const [l, s] = [layerOf(slot), segmentOf(slot)];
    return g < SEGMENTS ? slotOf(l, s + g) : slotOf(LAYERS - 1 - l, g - s);
  }),
);

export class State {
  /** `at[piece]` is the slot a piece is in; a piece is numbered by the slot it has when solved. */
  private constructor(private readonly at: number[]) {}

  static solved(): State {
    return new State(Array.from({ length: PIECES }, (_, i) => i));
  }
  clone(): State {
    return new State([...this.at]);
  }
  slot(piece: number): number {
    return this.at[piece];
  }
  pose(piece: number): Mat3 {
    return pose(piece, this.at[piece]);
  }
  members(grip: number): number[] {
    return [...this.at.keys()].filter((i) => holds(grip, this.at[i]));
  }
  apply(t: Turn): void {
    this.at.forEach((slot, i) => (this.at[i] = carry(t, slot)));
  }
  /** The colour in every slot. */
  colors(): number[] {
    const out = new Array<number>(PIECES);
    this.at.forEach((slot, i) => (out[slot] = segmentOf(i)));
    return out;
  }
  /** Eight segments of one colour each, in the right order. How the ball is held does not matter. */
  isSolved(): boolean {
    const now = this.colors();
    return HOLDS.some((g) => g.every((to, slot) => now[to] === segmentOf(slot)));
  }
  key(): string {
    return this.at.join();
  }
}

/** The turn a click at a spot of the ball means: beside a seam the half that lies on that side of it, elsewhere the layer. */
const BESIDE_SEAM = 0.27;
export function gripAt([x, y, z]: Vec3, capLatitude: number): number {
  const up = Math.asin(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))) * (180 / Math.PI);
  const layer = up > capLatitude ? 0 : up > 0 ? 1 : up > -capLatitude ? 2 : 3;
  const along = (Math.atan2(x, z) / STEP + SEGMENTS) % SEGMENTS;
  const segment = Math.floor(along) % SEGMENTS;
  const share = along - Math.floor(along);
  if (share < BESIDE_SEAM) return 4 + segment;
  if (share > 1 - BESIDE_SEAM) return 4 + mod(segment - 3);
  return layer;
}
