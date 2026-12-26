import type { CuboidMoveCatalog } from './moves';
import { type CuboidMove, CuboidState, type TurnAmount } from './state';

export type ParseResult =
  | { readonly ok: true; readonly moves: CuboidMove[] }
  | { readonly ok: false; readonly error: string };

export type ValidateResult =
  | { readonly ok: true; readonly moves: CuboidMove[] }
  | { readonly ok: false; readonly error: string; readonly blockers: readonly number[] };

export function invertMove(m: CuboidMove): CuboidMove {
  return m.amount === 2 ? m : { token: m.token, amount: m.amount === 1 ? -1 : 1 };
}

export function formatMove(m: CuboidMove): string {
  const suffix = m.amount === 2 ? '2' : m.amount === -1 ? "'" : '';
  return `${m.token}${suffix}`;
}

export function formatSequence(moves: readonly CuboidMove[]): string {
  return moves.map(formatMove).join(' ');
}

/**
 * Parse a cuboid move sequence for `catalog`, supporting:
 *   - Outer and inner tokens: `U, D, R, L, F, B, 2U, 3U, 4U, Uw, 2Uw, u, ...`
 *   - On cuboids with circles: `Fo` (the circle alone) and `D+` (what sticks out past D)
 *   - Suffixes: `'`, `’`, `2`, `2'`
 *   - Grouping & repeat counts: `(R2 U)3`, `(R U R' U')2`
 */
export function parseAlgorithm(text: string, catalog: CuboidMoveCatalog): ParseResult {
  const cleaned = text.replace(/[’′`]/g, "'").replace(/,/g, ' ');
  let i = 0;

  function skipWs() {
    while (i < cleaned.length && /\s/.test(cleaned[i])) i++;
  }

  function readGroup(stopAtParen: boolean): ParseResult {
    const out: CuboidMove[] = [];
    while (true) {
      skipWs();
      if (i >= cleaned.length) {
        if (stopAtParen) return { ok: false, error: 'Missing closing parenthesis `)`.' };
        return { ok: true, moves: out };
      }
      if (cleaned[i] === ')') {
        if (!stopAtParen) return { ok: false, error: 'Unexpected `)` without matching `(`.' };
        i++;
        return { ok: true, moves: out };
      }
      if (cleaned[i] === '(') {
        i++;
        const inner = readGroup(true);
        if (!inner.ok) return inner;
        let rep = 1;
        const start = i;
        while (i < cleaned.length && /\d/.test(cleaned[i])) i++;
        if (i > start) {
          rep = Number.parseInt(cleaned.slice(start, i), 10);
          if (!Number.isFinite(rep) || rep < 1 || rep > 64) {
            return { ok: false, error: 'Repeat count must be between 1 and 64.' };
          }
        }
        for (let r = 0; r < rep; r++) out.push(...inner.moves);
        continue;
      }

      // Parse a single move token: optional leading digit(s), face letter, optional 'w', 'o' or '+', optional suffix (' / 2).
      const m = /^(\d*)([UDRLFBudrlfb])([wo+])?(2'?|')?/.exec(cleaned.slice(i));
      if (!m) {
        const bad = cleaned.slice(i).split(/\s+/)[0];
        return { ok: false, error: `Unrecognized move '${bad}'.` };
      }
      i += m[0].length;
      const num = m[1];
      const letter = m[2];
      const wide = m[3] ?? '';
      const suffix = m[4] ?? '';

      const rawToken = `${num}${letter}${wide}`;
      let slice = catalog.byToken.get(rawToken);
      if (!slice && !num && !wide) {
        slice = catalog.byToken.get(letter.toUpperCase());
      }
      if (!slice) {
        const available = catalog.primary.map((s) => s.token).join(', ');
        return {
          ok: false,
          error: `Slice '${rawToken}' does not exist on this cuboid (valid: ${available}).`,
        };
      }

      let amount: TurnAmount = 1;
      if (suffix.startsWith('2')) amount = 2;
      else if (suffix === "'") amount = -1;
      // On 180°-only slices, bare `R` is accepted as `R2` only if explicitly `2`, otherwise rejected in validation
      // so the user gets clear educational feedback ("R only allows 180° half turns").
      out.push({ token: slice.token, amount });
    }
  }

  return readGroup(false);
}

/** Validate a sequence step-by-step against `state` without mutating `state`. */
export function validateAlgorithm(state: CuboidState, moves: readonly CuboidMove[]): ValidateResult {
  const copy = state.clone();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const check = copy.checkMove(m.token, m.amount);
    if (!check.ok) {
      return {
        ok: false,
        error: `Move #${i + 1} (${formatMove(m)}) is blocked: ${check.reason}.`,
        blockers: check.blockers,
      };
    }
    copy.apply(m, false);
  }
  return { ok: true, moves: moves.slice() };
}
