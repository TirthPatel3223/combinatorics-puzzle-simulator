/**
 * The Square-1 as two rings of twelve 30° slots and the middle layer's one bit.
 *
 * A corner fills two neighbouring slots and an edge one. Slot 0 of each ring starts at the slice, and
 * the slot number goes clockwise as seen from that layer's own face (the top from above, the bottom
 * from below). So a turn adds to the slot number, and a slash swaps slots 0–5 of the two rings, which
 * are the half to the right of the slice. This is the same layout as the official WCA scrambler's.
 *
 * Nothing else is stored: where a piece sits fixes which way round it is.
 */

export type Layer = 0 | 1;
export const TOP: Layer = 0;
export const BOTTOM: Layer = 1;

export interface Piece {
  /** The faces whose colours it carries. */
  readonly name: string;
  readonly corner: boolean;
  readonly layer: Layer;
  /** Its first slot in the solved puzzle. */
  readonly slot: number;
}

const corner = (name: string, layer: Layer, slot: number): Piece => ({ name, corner: true, layer, slot });
const edge = (name: string, layer: Layer, slot: number): Piece => ({ name, corner: false, layer, slot });

export const PIECES: readonly Piece[] = [
  corner('UBR', TOP, 0),
  edge('UR', TOP, 2),
  corner('UFR', TOP, 3),
  edge('UF', TOP, 5),
  corner('UFL', TOP, 6),
  edge('UL', TOP, 8),
  corner('UBL', TOP, 9),
  edge('UB', TOP, 11),
  edge('DF', BOTTOM, 0),
  corner('DFR', BOTTOM, 1),
  edge('DR', BOTTOM, 3),
  corner('DBR', BOTTOM, 4),
  edge('DB', BOTTOM, 6),
  corner('DBL', BOTTOM, 7),
  edge('DL', BOTTOM, 9),
  corner('DFL', BOTTOM, 10),
];

export type Move =
  | { readonly kind: 'turn'; readonly top: number; readonly bottom: number }
  | { readonly kind: 'slash' };

export const SLASH: Move = { kind: 'slash' };

const mod12 = (n: number) => ((n % 12) + 12) % 12;
/** A turn amount written the WCA way, from -5 to 6. */
export const wrapTurn = (n: number): number => {
  const m = mod12(n);
  return m > 6 ? m - 12 : m;
};

export const turn = (top: number, bottom: number): Move => ({ kind: 'turn', top: wrapTurn(top), bottom: wrapTurn(bottom) });

export function invertMove(m: Move): Move {
  return m.kind === 'slash' ? m : turn(-m.top, -m.bottom);
}

function solvedRing(layer: Layer): number[] {
  const ring = new Array<number>(12);
  PIECES.forEach((p, id) => {
    if (p.layer !== layer) return;
    ring[p.slot] = id;
    if (p.corner) ring[p.slot + 1] = id;
  });
  return ring;
}

export const rotateRing = (ring: readonly number[], by: number): number[] =>
  ring.map((_, i) => ring[mod12(i - by)]);

/** No piece lies across either end of the slice, so the right half is free to flip. */
export const ringCut = (ring: readonly number[]): boolean => ring[11] !== ring[0] && ring[5] !== ring[6];

export class Square1State {
  constructor(
    public top: number[],
    public bottom: number[],
    /** The right half of the middle layer is turned over. */
    public flipped: boolean,
  ) {}

  static solved(): Square1State {
    return new Square1State(solvedRing(TOP), solvedRing(BOTTOM), false);
  }

  clone(): Square1State {
    return new Square1State([...this.top], [...this.bottom], this.flipped);
  }

  ring(layer: Layer): number[] {
    return layer === TOP ? this.top : this.bottom;
  }

  canSlash(): boolean {
    return ringCut(this.top) && ringCut(this.bottom);
  }

  apply(move: Move): void {
    if (move.kind === 'turn') {
      this.top = rotateRing(this.top, move.top);
      this.bottom = rotateRing(this.bottom, move.bottom);
      return;
    }
    if (!this.canSlash()) throw new Error('The slice is blocked: a corner lies across it');
    for (let i = 0; i < 6; i++) [this.top[i], this.bottom[i]] = [this.bottom[i], this.top[i]];
    this.flipped = !this.flipped;
  }

  /** Where a piece is now: its layer and its first slot. */
  where(id: number): { layer: Layer; slot: number } {
    for (const layer of [TOP, BOTTOM]) {
      const ring = this.ring(layer);
      const at = ring.findIndex((p, i) => p === id && ring[mod12(i - 1)] !== id);
      if (at >= 0) return { layer, slot: at };
    }
    throw new Error(`Piece ${id} is not in the puzzle`);
  }

  isSolved(): boolean {
    return this.piecesOutOfPlace() === 0 && !this.flipped;
  }

  /** Of the 16 top and bottom pieces, how many are not where they started. */
  piecesOutOfPlace(): number {
    return PIECES.filter((p, id) => {
      const at = this.where(id);
      return at.layer !== p.layer || at.slot !== p.slot;
    }).length;
  }

  /** Both layers are squares and the middle is flat. */
  isCubeShape(): boolean {
    const square = (layer: Layer) => {
      const ring = this.ring(layer);
      // Corners and edges alternate and the corners sit on the cube's diagonals.
      const home = solvedRing(layer);
      return [0, 3, 6, 9].some((by) =>
        rotateRing(home, by).every((p, i) => PIECES[p].corner === PIECES[ring[i]].corner && samePiece(ring, i) === samePiece(rotateRing(home, by), i)),
      );
    };
    return !this.flipped && square(TOP) && square(BOTTOM);
  }

  /** The turn amount of the nearest turn of a layer, in the given direction, that frees the slice. */
  nextCut(layer: Layer, dir: 1 | -1): number {
    const ring = this.ring(layer);
    for (let n = 1; n <= 12; n++) if (ringCut(rotateRing(ring, n * dir))) return n * dir;
    return 0;
  }

  key(): string {
    return `${this.top.join('.')}|${this.bottom.join('.')}|${this.flipped ? 1 : 0}`;
  }
}

/** Does slot `i` hold the same piece as the slot after it? */
const samePiece = (ring: readonly number[], i: number) => ring[i] === ring[(i + 1) % 12];
