import { type Grip, type Spec, cycleOf } from '../spec';

/** The turn buttons and keys of a cube mod, laid out like those of the other puzzles. */

/** What the panel tells about a puzzle; other engines have one of their own. */
export interface PanelModel {
  readonly count: number;
  readonly spec: Pick<Spec, 'kind' | 'name' | 'meta' | 'about' | 'example' | 'jumbles' | 'halving' | 'algorithms' | 'opening' | 'slice' | 'wheels' | 'bandaged'> & { readonly legend?: string; readonly switched?: boolean; readonly strides?: readonly [number, 1]; readonly clickHint?: string; readonly grips: readonly Pick<Grip, 'name' | 'label' | 'group' | 'degrees' | 'cycle' | 'drags' | 'axis'>[] };
}

/** 51.4° for a seventh of a circle. */
export const roundDegrees = (d: number): number => Math.round(d * 10) / 10;

/** More rows of buttons than this and only one group shows at a time. */
const MAX_ROWS = 8;
const EDGE_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];

export interface TurnGroup {
  readonly name: string;
  readonly grips: readonly number[];
  readonly degrees: number;
  /** For the badge: `72°`, or `36° or 72°` where its layers differ. */
  readonly steps: string;
  /** Turning it twice brings all back, so one button does. */
  readonly half: boolean;
}

export interface TurnLayout {
  readonly groups: readonly TurnGroup[];
  /** The groups take turns behind a switch. */
  readonly switched: boolean;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const directed = (g: TurnGroup) => !g.half;
const rowsOf = (g: TurnGroup) => (g.grips.length === 12 ? 3 : g.grips.length === 8 ? 4 : g.grips.length === 6 && directed(g) ? 2 : g.grips.length === 4 ? 2 : 1);

export function turnLayout(model: PanelModel): TurnLayout {
  const { grips } = model.spec;
  const groups = [...new Set(grips.map((g) => g.group))].map((name): TurnGroup => {
    const own = grips.flatMap((g, i) => (g.group === name ? [i] : []));
    return { name, grips: own, degrees: grips[own[0]].degrees, steps: [...new Set(own.map((i) => roundDegrees(grips[i].degrees)))].sort((a, b) => a - b).map((d) => `${d}°`).join(' or '), half: cycleOf(grips[own[0]]) === 2 };
  });
  return { groups, switched: model.spec.switched ?? groups.reduce((n, g) => n + rowsOf(g), 0) > MAX_ROWS };
}

/** Whether a click can make a whole turn or go to the next stop: where no layer has plain turns there is nothing to choose. */
export const hasModes = (model: PanelModel): boolean => !!model.spec.jumbles && model.spec.grips.some((g) => g.degrees > 0);

/** The buttons of one group: clockwise turns, then the same anticlockwise unless the turn is a half turn. */
export function groupHtml(model: PanelModel, group: TurnGroup): string {
  const { grips } = model.spec;
  const button = (i: number, anticlockwise: boolean) => {
    const { name, label } = grips[i];
    const way = directed(group) ? (anticlockwise ? ', anticlockwise' : ', clockwise') : '';
    return `<button type="button" class="mv mv--slice" data-grip="${i}"${anticlockwise ? ' data-anticlockwise' : ''} title="${cap(label)}${way}">${name}${anticlockwise ? '′' : ''}</button>`;
  };
  const n = group.grips.length;
  const ways = directed(group) ? [false, true] : [false];
  if (n === 8 || n === 12) {
    const rows: string[] = [];
    for (let k = 0; k < n; k += 4) {
      const own = group.grips.slice(k, k + 4);
      const side = n === 12 ? ['Top', 'Middle', 'Bottom'][k / 4] : k ? 'Bot' : 'Top';
      for (const way of ways) rows.push(`<div class="edge-row"><span class="edge-row__label">${side}${directed(group) ? (way ? ' ↺' : ' ↻') : ''}</span>${own.map((i) => button(i, way)).join('')}</div>`);
    }
    return `<div class="edge-grid">${rows.join('')}</div>`;
  }
  const grid = n === 1 ? 'btn-row' : n === 2 || n === 4 ? 'face-grid face-grid--4' : 'face-grid';
  // Fives get rows of their own instead of running on over rows of six.
  const five = n % 5 === 0 ? ' style="grid-template-columns:repeat(5,1fr)"' : '';
  return `<div class="${grid}"${five}>${ways.flatMap((way) => group.grips.map((i) => button(i, way))).join('')}</div>`;
}

/** Whether a key has this name: Shift reverses a turn, so u cannot stand beside U. */
const isLetter = (name: string) => /^[A-Z]$/.test(name);

/** Which grip each key turns while group `shown` is the one on show. */
export function turnKeys(model: PanelModel, { groups, switched }: TurnLayout, shown: number): Map<string, number> {
  const { grips } = model.spec;
  const keys = new Map<string, number>();
  const numbered = numberedGroup(model, { groups, switched }, shown);
  numbered?.grips.forEach((g, k) => keys.set(`Digit${k + 1}`, g));
  if (!switched) grips.forEach((g, i) => isLetter(g.name) && keys.set(`Key${g.name}`, i));
  const edges = groups.find((g) => g.grips.length === 12);
  if (edges && grips.every((g) => g.name.length > 1)) edges.grips.forEach((g, k) => keys.set(EDGE_KEYS[k], g));
  return keys;
}

const numberedGroup = (model: PanelModel, { groups, switched }: TurnLayout, shown: number) =>
  switched ? groups[shown] : groups.find((g) => g.grips.length < 10 && g.grips.some((i) => !isLetter(model.spec.grips[i].name)));

const kbd = (k: string) => `<kbd>${k}</kbd>`;

/** The sentence that tells which keys turn what. */
export function keysHint(model: PanelModel, layout: TurnLayout): string {
  const { grips, strides } = model.spec;
  const parts: string[] = [];
  const letters = layout.switched ? [] : grips.filter((g) => isLetter(g.name)).map((g) => kbd(g.name));
  if (letters.length) parts.push(`${letters.join(' ')} turn the layers of that name`);
  const edges = layout.groups.find((g) => g.grips.length === 12);
  if (edges && !letters.length) parts.push(`${['QWER', 'ASDF', 'ZXCV'].map((r) => [...r].map(kbd).join('')).join(' · ')} turn the edges`);
  const numbered = numberedGroup(model, layout, 0);
  if (numbered) parts.push(`${kbd('1')}${numbered.grips.length > 1 ? `–${kbd(String(numbered.grips.length))}` : ''} turn the ${layout.switched ? 'layers shown' : numbered.name.toLowerCase()} in the order of the buttons`);
  return `Keys ${parts.join(', ')} (Shift reverses)${hasModes(model) ? `; ${kbd('J')} toggles Full / Jumble` : strides ? `; ${kbd('J')} toggles ${strides.map((n) => `${roundDegrees(n * grips[0].degrees)}°`).join(' / ')}` : ''}.`;
}
