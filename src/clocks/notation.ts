/**
 * Moves in writing.
 *   7↑ 7,12↓ 1-5↑ ALL↑   puts pins up (towards you) or down; ^ and v can be typed for the arrows
 *   W2:3+  W2:3-         turns wheel 2 by three hours, clockwise or anticlockwise as you see it (W:3+ with a single wheel)
 *   y2                   turns the clock over
 * The ordinary clock also takes the competition moves: UR3+ puts pin UR up and the others down, and turns a wheel beside it.
 * Pins and wheels keep their numbers on both sides; the four pins of the ordinary clock are named as you see them, as in the rules.
 */

import type { ClockSpec } from './spec';
import type { Clock, Move, Step } from './state';

const CORNERS = ['UL', 'UR', 'DL', 'DR'] as const;
const MIRROR = [1, 0, 3, 2];
/** The competition moves and the pins they put up. */
export const WCA_PINS: Readonly<Record<string, readonly string[]>> = {
  UR: ['UR'], DR: ['DR'], DL: ['DL'], UL: ['UL'],
  U: ['UL', 'UR'], R: ['UR', 'DR'], D: ['DL', 'DR'], L: ['UL', 'DL'],
  ALL: CORNERS,
};

export const pinName = (spec: ClockSpec, pin: number, flipped: boolean): string => (spec.wca ? CORNERS[flipped ? MIRROR[pin] : pin] : String(pin + 1));
export const wheelName = (spec: ClockSpec, wheel: number): string => (spec.wheels.length === 1 ? 'W' : `W${wheel + 1}`);

function pinNamed(clock: Clock, name: string): number {
  const p = clock.spec.pins.findIndex((_, i) => pinName(clock.spec, i, clock.flipped) === name.toUpperCase());
  if (p < 0) throw new Error(`No pin "${name}"`);
  return p;
}

/** 1,2,3,5 as 1-3,5. */
function listed(clock: Clock, pins: readonly number[]): string {
  if (clock.spec.wca) return pins.map((p) => pinName(clock.spec, p, clock.flipped)).join(',');
  const out: string[] = [];
  const s = [...pins].sort((a, b) => a - b);
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i + 1 ? `${s[i] + 1}-${s[j] + 1}` : s.slice(i, j + 1).map((p) => p + 1).join(','));
    i = j + 1;
  }
  return out.join(',');
}

/** The moves that push these pins through, those that come towards you first. */
export function pushMoves(clock: Clock, pins: readonly number[]): Move[] {
  const isUp = (p: number) => clock.up[p] !== clock.flipped;
  return [true, false].flatMap((comes) => {
    const own = pins.filter((p) => isUp(p) !== comes);
    if (!own.length) return [];
    const all = own.length === clock.up.length;
    return [{ name: `${all ? 'ALL' : listed(clock, own)}${comes ? '↑' : '↓'}`, steps: [{ push: own }] }];
  });
}

/** Turns a wheel by hours clockwise as seen by the viewer. */
export function turnMove(clock: Clock, wheel: number, seen: number): Move {
  return { name: `${wheelName(clock.spec, wheel)}:${Math.abs(seen)}${seen < 0 ? '-' : '+'}`, steps: [{ wheel, hours: clock.flipped ? -seen : seen }] };
}

export const FLIP: Move = { name: 'y2', steps: [{ flip: true }] };

/** All pins up or down as seen by the viewer. */
export function allMove(clock: Clock, up: boolean): Move | null {
  const push = clock.up.flatMap((u, p) => ((u !== clock.flipped) !== up ? [p] : []));
  return push.length ? { name: `ALL${up ? '↑' : '↓'}`, steps: [{ push }] } : null;
}

export function wcaMove(clock: Clock, pins: string, seen: number): Move {
  const named = new Set(WCA_PINS[pins].map((p) => pinNamed(clock, p)));
  const push = clock.up.flatMap((u, p) => ((u !== clock.flipped) !== named.has(p) ? [p] : []));
  // Any wheel beside a pin that is up will do: they all turn together.
  const wheel = clock.spec.wheels.findIndex((d) => [...named].some((p) => clock.spec.mesh[p].includes(d)));
  const steps: Step[] = [];
  if (push.length) steps.push({ push });
  if (seen) steps.push({ wheel, hours: clock.flipped ? -seen : seen });
  return { name: `${pins}${Math.abs(seen)}${seen < 0 ? '-' : '+'}`, steps };
}

function parseToken(clock: Clock, token: string): Move | null {
  const { spec } = clock;
  if (/^y2'?$/i.test(token)) return FLIP;
  let m = /^W(\d*):?(\d+)([+-])$/i.exec(token);
  // Without the colon "W23+" could be read two ways.
  if (m && (token.includes(':') || !m[1])) {
    const wheel = m[1] ? +m[1] - 1 : 0;
    if (!m[1] && spec.wheels.length > 1) throw new Error(`Which wheel? Write W1:${m[2]}${m[3]}`);
    if (wheel < 0 || wheel >= spec.wheels.length) throw new Error(`No wheel "W${m[1]}"`);
    if (+m[2] > 12) throw new Error(`"${token}" is more than a full turn`);
    return turnMove(clock, wheel, m[3] === '-' ? -m[2] : +m[2]);
  }
  m = spec.wca ? /^(UR|DR|DL|UL|U|R|D|L|ALL)([0-6])([+-])$/i.exec(token) : null;
  if (m) return wcaMove(clock, m[1].toUpperCase(), m[3] === '-' ? -m[2] : +m[2]);
  m = /^([\w,-]+?)([↑↓^v])$/i.exec(token);
  if (m) {
    const up = m[2] === '↑' || m[2] === '^';
    if (/^all$/i.test(m[1])) return allMove(clock, up);
    const pins = new Set<number>();
    for (const part of m[1].split(',')) {
      const r = /^(\d+)-(\d+)$/.exec(part);
      if (r) for (let i = pinNamed(clock, r[1]); i <= pinNamed(clock, r[2]); i++) pins.add(i);
      else pins.add(pinNamed(clock, part));
    }
    const push = [...pins].filter((p) => (clock.up[p] !== clock.flipped) !== up);
    return push.length ? pushMoves(clock, push)[0] : null;
  }
  throw new Error(`Can't read "${token}"`);
}

/** Reads moves in writing. Names depend on where the clock is, so they are read against a copy of it. */
export function parseMoves(clock: Clock, text: string): Move[] {
  const c = clock.clone();
  const out: Move[] = [];
  for (const token of text.replace(/[−–]/g, '-').trim().split(/\s+/).filter(Boolean)) {
    const move = parseToken(c, token);
    if (!move) continue;
    c.play(move);
    out.push(move);
  }
  if (!out.length) throw new Error(text.trim() ? 'Nothing to do: the pins are already there' : 'Type some moves first');
  return out;
}
