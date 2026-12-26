/**
 * Moves are written like a 2×2×2's for the halves (`U`, `R'`, `F2`), and with `o` or `i` for the rings: `Uo3` turns the outer
 * ring on top three steps of 22.5° clockwise as seen from that side, `Di2'` the inner ring at the bottom two steps back.
 */

import { type CamoState, type FaceName, type Move, type Ring, half, ringTurn } from './state';

export function formatMove(m: Move): string {
  if (m.kind === 'half') return m.face + (m.amount === 2 ? '2' : m.amount < 0 ? "'" : '');
  return `${m.face}${m.ring}${Math.abs(m.steps)}${m.steps < 0 ? "'" : ''}`;
}

const sameLayer = (a: Move, b: Move) => a.kind === b.kind && a.face === b.face && (a.kind === 'half' || a.ring === (b as typeof a).ring);

/** Turns of one layer after another are one turn. Turns that add up to nothing disappear. */
export function mergeMoves(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (!last || !sameLayer(last, m)) {
      if (m.kind === 'half' || m.steps) out.push(m);
      continue;
    }
    out.pop();
    if (m.kind === 'half') {
      const q = (((last as typeof m).amount + m.amount) % 4 + 4) % 4;
      if (q) out.push(half(m.face, q === 3 ? -1 : (q as 1 | 2)));
    } else {
      const sum = ringTurn(m.face, m.ring, (last as typeof m).steps + m.steps);
      if (sum.kind === 'ring' && sum.steps) out.push(sum);
    }
  }
  return out;
}

const TOKEN = /^([UDRLFB])(?:([oi])(\d{1,2})?|(2)?)(')?$/;

export function parseSequence(text: string): Move[] {
  const words = text.replace(/[’′]/g, "'").split(/[\s,]+/).filter(Boolean);
  if (!words.length) throw new Error("Type some moves, e.g. Uo2 R2 Di3'");
  return words.map((word) => {
    const m = TOKEN.exec(word);
    if (!m) throw new Error(`Cannot read "${word}". Halves are U, R', F2; rings are Uo3 (outer) and Ui3 (inner)`);
    const face = m[1] as FaceName;
    if (!m[2]) return half(face, m[4] ? 2 : m[5] ? -1 : 1);
    const steps = m[3] ? Number(m[3]) : 1;
    if (steps < 1 || steps > 15) throw new Error(`"${word}": a ring turns 1 to 15 steps`);
    return ringTurn(face, m[2] as Ring, m[5] ? -steps : steps);
  });
}

/** Throws, naming the move, if a ring in the sequence is not whole when its turn comes. */
export function checkSequence(from: CamoState, moves: readonly Move[]): void {
  const state = from.clone();
  moves.forEach((m, i) => {
    if (!state.canMove(m)) throw new Error(`Move ${i + 1} (${formatMove(m)}) is blocked: the four corners on ${m.face} do not all point outwards`);
    state.apply(m);
  });
}
