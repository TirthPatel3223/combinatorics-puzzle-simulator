import { ALL_MOVE_TOKENS, type MoveToken } from './moves';
import type { CrazyBadState, Move } from './state';

/**
 * Cuboid notation parser, formatter, inverter, and legal-sequence validator for the CrazyBad 4×4×5.
 *
 * Supported tokens:
 *   - Y axis (5 layers): U, 2U, Uw, 3U, 3Uw, 2D, Dw, D, Dc
 *   - X axis (4 layers): R, 2R, Rw, Rc, 2L, Lw, L, Lc
 *   - Z axis (4 layers): F, 2F, Fw, Fc, 2B, Bw, B, Bc
 *   - Common lowercase aliases: u -> Uw, d -> Dw, r -> Rw, l -> Lw, f -> Fw, b -> Bw
 *   - Modifiers: (none) = 90° CW, ' or ′ = 90° CCW, 2 = 180°, 2' = 180°, 3 = 90° CCW
 *   - Parenthesised groups with optional repeat count, e.g. `(R2 D2 L2 D2 R2) U` or `(R Uw R' Uw')2`.
 */

const TOKEN_SET = new Set<string>(ALL_MOVE_TOKENS);

const ALIASES: Readonly<Record<string, MoveToken>> = {
  u: 'Uw',
  d: 'Dw',
  r: 'Rw',
  l: 'Lw',
  f: 'Fw',
  b: 'Bw',
  Uu: 'Uw',
  Dd: 'Dw',
  Rr: 'Rw',
  Ll: 'Lw',
  Ff: 'Fw',
  Bb: 'Bw',
  Uc: 'U',
};

export function formatMove(m: Move): string {
  const suf = m.amount === 2 ? '2' : m.amount === -1 ? "'" : '';
  return `${m.token}${suf}`;
}

export function formatSequence(moves: readonly Move[]): string {
  return moves.map(formatMove).join(' ');
}

export function invertMove(m: Move): Move {
  return { token: m.token, amount: m.amount === 2 ? 2 : m.amount === 1 ? -1 : 1 };
}

export function invertSequence(moves: readonly Move[]): Move[] {
  return moves.slice().reverse().map(invertMove);
}

export type ParseResult = { readonly ok: true; readonly moves: Move[] } | { readonly ok: false; readonly error: string };

const SINGLE_RE = /^(3Uw|2U|3U|2D|2R|2L|2F|2B|Uw|Dw|Rw|Lw|Fw|Bw|Uu|Dd|Rr|Ll|Ff|Bb|Uc|Dc|Rc|Lc|Fc|Bc|[UDRLFBudrlfb])([23])?(['′])?$/;

function parseOne(raw: string): Move | null {
  const m = SINGLE_RE.exec(raw);
  if (!m) return null;
  const base = m[1];
  const token = (TOKEN_SET.has(base) ? base : ALIASES[base]) as MoveToken | undefined;
  if (!token) return null;
  const num = m[2] ? parseInt(m[2], 10) : 1;
  const prime = Boolean(m[3]);
  // Normalise quarter-turn count mod 4 into {-1, 1, 2}.
  const signed = prime ? -num : num;
  const mod = ((signed % 4) + 4) % 4;
  if (mod === 0) return null;
  const amount: -1 | 1 | 2 = mod === 1 ? 1 : mod === 2 ? 2 : -1;
  return { token, amount };
}

/** Expand parenthesised groups like `(R2 U)2` iteratively (supports nesting). */
function expandGroups(input: string): { ok: true; text: string } | { ok: false; error: string } {
  let s = input;
  const groupRe = /\(([^()]*)\)(\d*)/;
  let guard = 0;
  while (s.includes('(') || s.includes(')')) {
    const m = groupRe.exec(s);
    if (!m) return { ok: false, error: 'Unmatched parenthesis.' };
    const rep = m[2] ? parseInt(m[2], 10) : 1;
    if (rep < 1 || rep > 64) return { ok: false, error: `Repeat count ${m[2]} out of range (1–64).` };
    const inner = m[1].trim();
    const expanded = Array.from({ length: rep }, () => inner).join(' ');
    s = s.slice(0, m.index) + ' ' + expanded + ' ' + s.slice(m.index + m[0].length);
    if (++guard > 100) return { ok: false, error: 'Too many nested groups.' };
  }
  return { ok: true, text: s };
}

export function parseAlgorithm(input: string): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: true, moves: [] };
  const exp = expandGroups(trimmed);
  if (!exp.ok) return exp;
  const parts = exp.text
    .replace(/[,;·]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const moves: Move[] = [];
  for (const part of parts) {
    const parsed = parseOne(part);
    if (!parsed) {
      return {
        ok: false,
        error: `Unknown move "${part}". Use U, 2U, Uw, 3U, 2D, D, R, 2R, Rw, 2L, Lw, L, F, 2F, Fw, 2B, Bw, B (with ', 2).`,
      };
    }
    moves.push(parsed);
  }
  return { ok: true, moves };
}

export type ValidateResult =
  | { readonly ok: true; readonly moves: readonly Move[] }
  | { readonly ok: false; readonly error: string; readonly step: number; readonly blockers: readonly number[] };

/** Dry-run a parsed move sequence on a clone of `state` to catch any bandaged step before queueing. */
export function validateAlgorithm(state: CrazyBadState, moves: readonly Move[]): ValidateResult {
  const sim = state.clone();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const check = sim.checkMove(m.token);
    if (!check.ok) {
      return {
        ok: false,
        step: i,
        blockers: check.blockers,
        error: `Step ${i + 1} (${formatMove(m)}) is bandaged: ${check.reason}.`,
      };
    }
    sim.apply(m, false);
  }
  return { ok: true, moves };
}
