import { CUBE_NORMAL, EDGES, EDGE_NAMES, EDGE_OF_FACE, faceAxis, faceSide } from './geometry';
import type { Move } from './state';

/**
 * Notation. Every edge is named by its two tips: UF, UR, UL, FR, FL, RL. Turns are clockwise seen from
 * outside the edge's cube face (looking at the edge from outside, towards the centre).
 *
 *   UF   the UF edge bar, 90 degrees clockwise      UF'  anticlockwise      UF2  180 degrees
 *   UF+  45 degrees clockwise (to the next stop)    UF-  45 degrees anticlockwise
 *   *UF  core turn: the half of the 2x2x2 core that holds the UF edge, 90 degrees clockwise
 *   *UF' anticlockwise      *UF2  180 degrees
 */

export interface Notated {
  readonly move: Move;
  readonly label: string;
}

/** Edge turns in the notation: clockwise steps (45 degrees each) -> suffix. */
const EDGE_SUFFIX: Readonly<Record<number, string>> = { 1: '+', [-1]: '-', 2: '', [-2]: "'", 4: '2', [-4]: '2' };
const CORE_SUFFIX: Readonly<Record<number, string>> = { 1: '', [-1]: "'", 2: '2' };

export function edgeMove(edge: number, clockwiseSteps: number): Notated {
  const cw = normalizeSteps(clockwiseSteps);
  const suffix = EDGE_SUFFIX[cw];
  if (suffix === undefined) throw new Error(`unsupported edge turn: ${clockwiseSteps} steps`);
  return { move: { kind: 'edge', face: EDGES[edge].face, steps: -cw }, label: EDGE_NAMES[edge] + suffix };
}

export function coreMove(edge: number, clockwiseQuarters: number): Notated {
  const face = EDGES[edge].face;
  const cw = ((((clockwiseQuarters % 4) + 4 + 1) % 4) - 1) as number; // -1, 0, 1, 2
  const suffix = CORE_SUFFIX[cw];
  if (suffix === undefined) throw new Error(`unsupported core turn: ${clockwiseQuarters} quarters`);
  const side = faceSide(face);
  return { move: { kind: 'core', axis: faceAxis(face), side, quarters: -side * cw }, label: '*' + EDGE_NAMES[edge] + suffix };
}

/** Steps folded into -3..4. */
function normalizeSteps(n: number): number {
  const m = ((n % 8) + 8) % 8;
  return m > 4 ? m - 8 : m;
}

/** The notation of a move, in the same convention. */
export function describeMove(m: Move): string {
  if (m.kind === 'edge') return edgeMove(EDGE_OF_FACE[m.face], -m.steps).label;
  const face = CUBE_NORMAL.findIndex((_, f) => faceAxis(f) === m.axis && faceSide(f) === m.side);
  return coreMove(EDGE_OF_FACE[face], -m.side * m.quarters).label;
}

export const invertNotated = (n: Notated): Notated => {
  const inv = n.move.kind === 'edge' ? { ...n.move, steps: -n.move.steps } : { ...n.move, quarters: -n.move.quarters };
  return { move: inv, label: describeMove(inv) };
};

export type ParseResult =
  | { readonly ok: true; readonly moves: readonly Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN = new RegExp(`^(\\*?)(${EDGE_NAMES.join('|')})(2|'|\\+|-)?$`);

export function parseAlgorithm(text: string): ParseResult {
  const moves: Notated[] = [];
  for (const raw of text.replace(/[’‘′]/g, "'").split(/[\s,;]+/).filter(Boolean)) {
    const m = TOKEN.exec(raw);
    if (!m) {
      return {
        ok: false,
        error: `"${raw}" is not a move. Use an edge (${EDGE_NAMES.join(', ')}) with ' 2 + or -, and * in front for a core turn.`,
      };
    }
    const [, core, name, suffix = ''] = m;
    const edge = EDGE_NAMES.indexOf(name);
    if (core) {
      if (suffix === '+' || suffix === '-') return { ok: false, error: `"${raw}": core turns are 90° or 180° (use *${name}, *${name}' or *${name}2).` };
      moves.push(coreMove(edge, suffix === "'" ? -1 : suffix === '2' ? 2 : 1));
    } else {
      moves.push(edgeMove(edge, suffix === '+' ? 1 : suffix === '-' ? -1 : suffix === "'" ? -2 : suffix === '2' ? 4 : 2));
    }
  }
  return { ok: true, moves };
}
