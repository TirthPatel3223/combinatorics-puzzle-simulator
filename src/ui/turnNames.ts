/** What the name of a turn button says: which part it turns, which way, and where on the puzzle that is. */

export type ButtonWay = 'cw' | 'ccw' | 'half';

const SIDE: Readonly<Record<string, string>> = { U: 'top', D: 'bottom', F: 'front', B: 'back', L: 'left', R: 'right' };
const OPPOSITE: Readonly<Record<string, string>> = { U: 'D', D: 'U', F: 'B', B: 'F', L: 'R', R: 'L' };
/** The order the words are said in. */
const ORDER = 'UDFBLR';
const ORDINAL = ['', '', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th'];
const SLICE: Readonly<Record<string, string>> = { M: 'middle, left to right', E: 'middle, top to bottom', S: 'middle, front to back' };

const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1);
/** The amount and the direction at the end of a name: ′ 2 2′ + − ±, and the q of a quarter turn (UFq). */
const TURN_ENDING = /(?:(?<=[A-Z])q?[2-9]?['′]|[2-9]?['′]|[+\-−±]|2|(?<=[A-Z])q)$/;

/** The name of the part alone: U for U′ and U2, UF for UF±. */
export const partName = (code: string): string => (code.length > 1 ? code.replace(TURN_ENDING, '') || code : code);

/** Where the part of that name is, in words, or '' when the name does not tell (M1, B7). */
export function placeOf(code: string): string {
  const name = partName(code.trim()).replace(/^\*/, '');
  if (SLICE[name]) return cap(SLICE[name]);
  const m = /^(\d+)?([A-Za-z]+?)(w)?$/.exec(name);
  if (!m) return '';
  const [, layer, letters, wide] = m;
  const own = [...letters.toUpperCase()];
  if (own.length > 3 || new Set(own).size !== own.length || own.some((c) => !SIDE[c] || own.includes(OPPOSITE[c]))) return '';
  // Mixed case names a face and a corner of it (Ufr): the face comes first.
  const mixed = letters !== letters.toUpperCase() && letters !== letters.toLowerCase();
  const said = mixed ? own : own.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const where = mixed ? `${SIDE[said[0]]}, ${said.slice(1).map((c) => SIDE[c]).join(' ')}` : said.map((c) => SIDE[c]).join(' ');
  if (layer && Number(layer) > 1) return cap(`${ORDINAL[Number(layer)] ?? `${layer}th`} layer from the ${where}`);
  return cap(wide ? `${where}, two layers` : where);
}

/** The direction in which that part lies: x to the right, y up, z to the front. */
export function directionOf(name: string): [number, number, number] | undefined {
  if (!placeOf(name)) return undefined;
  // The middle slices follow the left, the bottom and the front.
  const slice = { M: 'L', E: 'D', S: 'F' }[partName(name)];
  if (slice) return directionOf(slice);
  const has = (c: string) => Number(name.toUpperCase().includes(c));
  return [has('R') - has('L'), has('U') - has('D'), has('F') - has('B')];
}

/** Which way a button turns, from what its panel wrote on it. */
export function wayOf(code: string, data: Readonly<Record<string, string | undefined>>, title = ''): ButtonWay {
  const text = code.trim();
  if (data.ccw === '1' || 'anticlockwise' in data || 'back' in data) return 'ccw';
  const sign = [data.k, data.dir, data.d, data.way, data.amount, data.n].map(Number).find((n) => n < 0);
  if (sign !== undefined || /['′\-−]$/.test(text) || /^[-−↺]/.test(text)) return 'ccw';
  if (/2$|180°$/.test(text) || data.k === '2') return 'half';
  if (!/shift/i.test(title) && /anticlockwise|counter-?clockwise/i.test(title)) return 'ccw';
  return 'cw';
}

/** The name of the turn back, for a button that turns one way: U′ for U, U− for U+. */
export function backName(code: string): string {
  if (/[+±]$/.test(code)) return `${code.slice(0, -1)}−`;
  return /['′]$/.test(code) ? code.slice(0, -1) : `${code}′`;
}

/** The same for the button itself: UF+ for UF±, everything else as it is. */
export const forwardName = (code: string): string => code.replace(/±$/, '+').replace(/'/g, '′');
