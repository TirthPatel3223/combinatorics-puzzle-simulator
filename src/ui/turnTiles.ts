import type { Quaternion, Vector3 } from 'three';
import type { Lit, Spotlight } from '../render/spotlight';
import type { Stage } from '../render/scene';
import { stageHook } from '../render/stageHook';
import { axisOf } from './turnButtons';
import { backName, directionOf, forwardName, partName, placeOf, wayOf, type ButtonWay } from './turnNames';

/**
 * The turn buttons of every puzzle, as tiles: one tile for each part that turns, with a picture of the puzzle on which
 * that part stands out, its name, and a button for each way it can turn.
 *
 * The panels keep writing plain buttons (`.mv`) in rows and grids. This module gathers the ones that turn the same part,
 * moves them into a tile and adds what is missing; the buttons stay the panel's own, with their listeners. Hovering a
 * tile lights its part up on the 3D model, fades the rest and nudges the part the way it would turn.
 */

const GRIDS = '.edge-grid, .face-grid, .shape-grid, .btn-row, .sq1-slashes';
/** Buttons that look like turn buttons and are not. */
const NOT_TURNS = '[data-example], [data-hours], [data-action], [data-pattern]';
/** What in a button's data names the part, as opposed to the amount and the direction. */
const PART_DATA = ['axis', 'face', 'grip', 'edge', 'corner', 'token', 'v', 'i', 'tip', 'to', 'turn', 'deg', 'target', 'slice', 'layer'] as const;
/** Words in a row's label that only say where its buttons are, which the tiles do themselves. */
const PLACE_WORDS = /[↻↺]|\b(top|bottom|bot|middle|mid|front|back|up|upper|low|lower|base|left|right|face|corner|[UDFBLRM])\b|^[^a-z0-9]+/gi;

const arrowSvg = (paths: string) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ARROW: Readonly<Record<ButtonWay, string>> = {
  cw: arrowSvg('<path d="M5.2 16.5A8 8 0 1 1 19 15.6"/><path d="m20.8 10.9-1.7 5-4.7-2.3"/>'),
  ccw: arrowSvg('<path d="M18.8 16.5A8 8 0 1 0 5 15.6"/><path d="m3.2 10.9 1.7 5 4.7-2.3"/>'),
  half: arrowSvg('<path d="M5 12a7 7 0 0 1 14 0"/><path d="m16 10 3 2.5 2.2-3.2"/><path d="M19 15.5a7 7 0 0 1-13 1.2"/><path d="m8.8 15.5-3 1-1 3"/>'),
};
const WAY_WORDS: Readonly<Record<ButtonWay, string>> = { cw: 'clockwise', ccw: 'anticlockwise', half: 'half turn' };

/** CSS pixels of a picture's side; it is drawn twice as fine. */
const PICTURE = 76;
/** After the user has touched the puzzle or the panel, pictures wait this long, ms. */
const QUIET_MS = 350;
/** The nudge that shows which way a part turns: how far, radians, and how long one there-and-back takes, ms. */
const NUDGE = 0.24;
const NUDGE_MS = 1500;
/** The lean towards a part at the back: how fast, and how long the pointer rests on a tile, or is off all tiles, first. */
const LEAN_MS = 75;
const LEAN_AFTER_MS = 140;
/** How long the puzzle leans round after a tap. */
const TAP_MS = 1300;
/** A hovered part that stays dark this long while the puzzle is still is asked for again, ms, and how often; some have nothing to light. */
const ASK_AFTER_MS = 120;
const ASK_TIMES = 3;
/** See-through puzzles are drawn anew all the time and never count as still: there it is asked for after this long. */
const ASK_ANYWAY_MS = 1000;
/** Frames to wait for a part to light up before going on to the next tile. */
const PATIENCE = 5;

interface Tile {
  readonly el: HTMLElement;
  readonly name: string;
  /** The panel's own button that is hovered and clicked on the tile's behalf. */
  readonly main: HTMLButtonElement;
  readonly picture: HTMLCanvasElement;
  tries: number;
  /** Of a numbered layer: whether the ones outside it turn as well, as seen when its picture was taken. */
  deep: boolean;
  /** Which way the part faces, in the frame of the puzzle; null where that does not matter. */
  faces: Vector3 | null;
}

export interface TurnTiles {
  /** For the checks: how many tiles have no picture yet, and whether one is being taken. */
  readonly waiting: number;
  readonly tiles: readonly { name: string; el: HTMLElement; main: HTMLButtonElement; drawn: boolean }[];
  /** The axis (in the puzzle's frame) and the way of the nudge on show. */
  readonly nudge: { axis: number[]; way: ButtonWay } | null;
  /** How far the hovered part faces the viewer (1 straight at them, -1 away), and how far the puzzle leans for it, radians. */
  readonly sight: number | null;
  readonly lean: number;
  /** The name of the hovered tile, and whether its part stood out in the last frame. */
  readonly hovered: { name: string; lit: boolean } | null;
}

export function mountTurnTiles(panel: HTMLElement, stageEl: HTMLElement): TurnTiles {
  let stage: Stage | null = null;
  let spotlight: Spotlight | null = null;
  let tiles: Tile[] = [];
  let queue: Tile[] = [];
  /** Letters that are followed by numbers in the names of this panel (A1, A2, A3): there a 2 is no half turn. */
  let numbered = new Set<string>();
  /** The parts are lettered A, B, C, … or after colours, so an F is not the front. */
  let lettered = false;

  // ---------- gathering the buttons into tiles ----------

  const dressed = (b: HTMLElement) => !!b.querySelector('.turn__code');
  /** The name on a button, as its panel wrote it. */
  const codeOf = (b: HTMLElement) => b.dataset.code ?? [...b.childNodes].map((n) => (n.nodeName === 'KBD' ? '' : (n.textContent ?? ''))).join('').trim();

  const second = (code: string) => {
    const m = /^(.*[A-Za-z])(\d+)(['′]?)$/.exec(code);
    return m && numbered.has(m[1]) ? { name: m[1] + m[2], back: !!m[3] } : null;
  };
  const nameOf = (code: string) => second(code)?.name ?? partName(code);
  const turnsOf = (b: HTMLElement): ButtonWay => {
    const two = second(codeOf(b));
    return two ? (two.back ? 'ccw' : 'cw') : wayOf(codeOf(b), b.dataset, b.title);
  };
  /** `deep`: the layer turns with those outside it. */
  const whereIs = (name: string, deep = false): string => {
    if (lettered) return '';
    const where = placeOf(name);
    return deep ? where.replace(/^(\d+)\S* layer from/, '$1 layers from') : where;
  };

  /** Puts an arrow and the name on a button. */
  const dress = (b: HTMLButtonElement, code: string, way: ButtonWay | null, shown: string) => {
    b.dataset.code = code;
    if (way) b.dataset.turns = way;
    else delete b.dataset.turns;
    const name = document.createElement('span');
    name.className = 'turn__code';
    name.textContent = shown;
    b.innerHTML = way ? ARROW[way] : '';
    b.append(name);
  };

  const keyOf = (b: HTMLElement): string => {
    const row = b.closest('.edge-row');
    const parts = PART_DATA.flatMap((k) => (b.dataset[k] === undefined ? [] : [`${k}=${b.dataset[k]}`]));
    if (b.dataset.kind && b.dataset.layer === undefined) parts.push(`kind=${b.dataset.kind}`);
    if (parts.length) return parts.join(' ');
    // Written out moves and helpers: each row is one part.
    if (row && (b.dataset.move || b.dataset.lineup)) return `row=${[...row.parentElement!.children].indexOf(row)}`;
    return `name=${nameOf(codeOf(b))}`;
  };

  /** A half turn is the same both ways, so such a tile needs no second button. */
  const halfOnly = (grid: Element, name: string): boolean => {
    const near = grid.closest('.move-group, .slice-group') ?? grid.closest('.card');
    const tag = near?.querySelector('.tag')?.textContent?.trim() ?? '';
    if (/^\d+°$/.test(tag)) return tag === '180°';
    const on = grid.closest('.card')?.querySelector('.card__head .seg .is-on, .seg-row .is-on')?.textContent?.trim() ?? '';
    // Where faces or edges make half turns, corners still turn by thirds.
    return on === '180°' && !/^[UD][FB][LR]$/i.test(name);
  };

  const headingOf = (b: HTMLElement): string => {
    const label = b.closest('.edge-row')?.querySelector('.edge-row__label')?.textContent ?? '';
    const rest = label.replace(PLACE_WORDS, ' ').replace(/\s+/g, ' ').trim();
    return /[a-z0-9]{2}/i.test(rest) && !placeOf(rest) ? rest : '';
  };

  const build = (grid: Element, buttons: readonly HTMLButtonElement[]) => {
    const parts = new Map<string, HTMLButtonElement[]>();
    for (const b of buttons) {
      const key = keyOf(b);
      parts.set(key, [...(parts.get(key) ?? []), b]);
    }
    const headings = [...parts.values()].map((own) => headingOf(own[0]));
    const headed = new Set(headings).size > 1;
    const box = document.createElement('div');
    box.className = 'turns';
    let columns: HTMLElement | null = null;
    let heading: string | null = null;
    [...parts.values()].forEach((own, n) => {
      if (!columns || (headed && headings[n] !== heading)) {
        heading = headings[n];
        if (headed && heading) {
          const h = document.createElement('p');
          h.className = 'turns__heading';
          h.textContent = heading;
          box.append(h);
        }
        columns = document.createElement('div');
        columns.className = 'turns__grid';
        box.append(columns);
      }
      const tile = tileOf(own, grid);
      columns.append(tile.el);
      tiles.push(tile);
    });
    // One size of tile for the whole box, by how much there is to fit in.
    const size = parts.size > 32 ? 'most' : parts.size > 16 ? 'many' : null;
    for (const g of box.querySelectorAll<HTMLElement>('.turns__grid')) {
      if (g.querySelector('.turn--wide')) g.classList.add('turns__grid--wide');
      else if (g.querySelector('.turn__actions > :nth-child(3)')) g.classList.add('turns__grid--three');
      else if (size) g.classList.add(`turns__grid--${size}`);
    }
    if (buttons[0].classList.contains('sq1-slash')) grid.prepend(box);
    else {
      grid.classList.add('has-turns');
      grid.append(box);
    }
  };

  const tileOf = (own: readonly HTMLButtonElement[], grid: Element): Tile => {
    const slash = own[0].classList.contains('sq1-slash');
    const ways: (ButtonWay | null)[] = own.map((b) => (/[A-Za-z]{2} [a-z]/.test(codeOf(b)) ? null : turnsOf(b)));
    const names = new Set(own.map((b) => nameOf(codeOf(b))));
    // Back, forth and half way round fit side by side; other amounts have to be written out.
    const plain = own.length <= 2 || (own.length === 3 && names.size === 1 && new Set(ways).size === 3 && !ways.includes(null));

    const el = document.createElement('div');
    el.className = plain && !slash ? 'turn' : 'turn turn--wide';
    const picture = document.createElement('canvas');
    picture.className = 'turn__picture';
    picture.width = picture.height = 2 * PICTURE;
    const label = document.createElement('span');
    label.className = 'turn__label';
    const actions = document.createElement('span');
    actions.className = 'turn__actions';

    const main = own[Math.max(0, ways.indexOf('cw'))];
    const code = codeOf(main);
    const rowLabel = main.closest('.edge-row')?.querySelector('.edge-row__label')?.textContent?.trim() ?? '';
    // A row of amounts (↻ 30°, 90°) has its part's name in front.
    const name = !/[A-Za-z]/.test(code) || (names.size > 1 && rowLabel) ? rowLabel : nameOf(code);
    // In a wide tile there is room to say where the part is; the others say it when hovered.
    const where = whereIs(name);
    label.textContent = slash ? 'Through the middle' : !plain && where && where !== name ? `${where} (${name})` : name;
    el.classList.toggle('turn--long', name.length > 5 && plain);

    const straight = own.length === 1 && halfOnly(grid, name);
    if (straight) ways[0] = 'half';
    else if (own.length === 1 && ways[0] === 'half' && !/2$/.test(code)) ways[0] = 'cw';
    // A gear's half turn is not the same back as forth.
    if (own.length === 2 && ways.includes('ccw')) ways.forEach((w, i) => (ways[i] = w === 'half' ? 'cw' : w));
    // Backwards on the left, forwards on the right.
    const rank = { ccw: 0, cw: 1, half: 2 };
    const order = own.map((_, i) => i).sort((a, b) => (plain ? rank[ways[a] ?? 'half'] - rank[ways[b] ?? 'half'] : a - b));
    for (const i of order) {
      const b = own[i];
      const way = ways[i];
      const text = codeOf(b);
      dress(b, text, way, forwardName(text.replace(/[↻↺]\s*/g, '')) || 'next');
      if (!b.title) b.title = `${name}: ${where || name}${way ? `, ${WAY_WORDS[way]}` : ''}`;
      actions.append(b);
    }
    if (own.length === 1 && ways[0] === 'cw' && !slash) actions.prepend(backOf(main, name));
    el.append(picture, label, actions);
    const tile: Tile = { el, name, main, picture, tries: 0, deep: false, faces: null };
    listen(tile);
    return tile;
  };

  /** The other way round, for a panel that only knows Shift-click: every such button takes a right-click as well. */
  const backOf = (main: HTMLButtonElement, name: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `${main.className} turn__back`;
    b.disabled = main.disabled;
    const code = codeOf(main);
    dress(b, backName(code), 'ccw', backName(forwardName(code)));
    b.title = `${name}: ${whereIs(name) || name}, anticlockwise`;
    b.addEventListener('click', () => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      if (main.dispatchEvent(e)) main.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    });
    return b;
  };

  /** Learns how this panel names its parts. */
  const learn = () => {
    const codes = [...panel.querySelectorAll<HTMLElement>('.mv')].filter((b) => !b.matches(NOT_TURNS)).map(codeOf);
    numbered = new Set(codes.flatMap((c) => /^(.*[A-Za-z])(?:[13-9]|1\d)$/.exec(c)?.[1] ?? []));
    lettered = codes.some((c) => c.length <= 4 && /[ACYN]|G[A-Z]/.test(c));
  };

  const arrange = () => {
    learn();
    const fresh = new Map<Element, HTMLButtonElement[]>();
    for (const b of panel.querySelectorAll<HTMLButtonElement>('.mv, .sq1-slash')) {
      if (b.matches(NOT_TURNS) || b.closest('.turns')) continue;
      let grid = b.classList.contains('sq1-slash') ? b.parentElement! : (b.closest(GRIDS) ?? b.parentElement!);
      if (b.classList.contains('sq1-slash') && !grid.matches('.sq1-slashes')) {
        // On its own in the card: give it a place that can be filled.
        const place = document.createElement('div');
        b.replaceWith(place);
        place.append(b);
        grid = place;
      }
      fresh.set(grid, [...(fresh.get(grid) ?? []), b]);
    }
    for (const [grid, buttons] of fresh) {
      grid.querySelectorAll('.turns').forEach((old) => old.remove());
      build(grid, buttons);
    }
    tiles = tiles.filter((t) => t.el.isConnected);
    return fresh.size > 0;
  };

  /** A panel has written new names on its buttons, as when another layer is chosen. */
  const rename = (): boolean => {
    let changed = false;
    for (const t of [...tiles]) {
      const own = [...t.el.querySelectorAll<HTMLButtonElement>('.mv:not(.turn__back), .sq1-slash')];
      if (own.every(dressed)) continue;
      changed = true;
      for (const b of own) if (!dressed(b)) delete b.dataset.code;
      const grid = t.el.closest('.has-turns') ?? t.el;
      const next = tileOf(own, grid);
      // The old picture stays until the new one has been taken.
      next.picture.getContext('2d')?.drawImage(t.picture, 0, 0);
      next.el.classList.toggle('is-drawn', t.el.classList.contains('is-drawn'));
      t.el.replaceWith(next.el);
      tiles[tiles.indexOf(t)] = next;
    }
    return changed;
  };

  /** The added buttons look like the ones they belong to. */
  const mirror = () => {
    for (const b of panel.querySelectorAll<HTMLButtonElement>('.turn__back')) {
      const main = b.parentElement!.querySelector<HTMLButtonElement>('.mv:not(.turn__back)');
      if (!main) continue;
      const { other } = main.dataset;
      const own = other ? main.className.replace(/\s*\bis-blocked\b/g, '') + (other === 'blocked' ? ' is-blocked' : '') : main.className;
      const look = `${own} turn__back`;
      if (b.className !== look) b.className = look;
      if (b.disabled !== main.disabled) b.disabled = main.disabled;
      if (b.style.cssText !== main.style.cssText) b.style.cssText = main.style.cssText;
    }
  };

  const order = () => {
    for (const t of tiles) t.tries = 0;
    queue = [...tiles];
  };

  new MutationObserver((list) => {
    const written = list.some((m) => m.type === 'childList');
    if (written) {
      const built = arrange();
      const named = rename();
      if (built || named) order();
    }
    mirror();
  }).observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled', 'style', 'data-other'] });
  // Another setting may leave the names as they are and still turn something else.
  panel.addEventListener('click', (e) => {
    if ((e.target as Element).closest('.seg button')) order();
  });

  // ---------- hovering a tile ----------

  let hovered: { tile: Tile; button: HTMLButtonElement; way: ButtonWay | null } | null = null;
  let touched = 0;
  const say = document.createElement('div');
  say.className = 'stage__say';
  say.hidden = true;
  stageEl.append(say);

  const send = (b: HTMLElement, type: 'pointerenter' | 'pointerleave') => b.dispatchEvent(new PointerEvent(type));

  /** Nothing is hovered any more: the puzzle goes back to normal, also after a click. */
  const leave = () => {
    if (!hovered) return;
    const { tile } = hovered;
    hovered = null;
    tile.el.classList.remove('is-hovered');
    if (shown) shown.until = performance.now() + LEAN_AFTER_MS;
    say.hidden = true;
    send(tile.main, 'pointerleave');
    // Out of the page a button only reaches the listeners on itself, not those on the panel.
    if (!tile.main.isConnected && tiles.length) send(tiles[0].main, 'pointerleave');
    // A clicked button keeps the focus, and the panels light up the part of a focused button.
    const focus = document.activeElement;
    if (focus instanceof HTMLElement && tile.el.contains(focus)) focus.blur();
  };
  // A panel that writes its buttons anew takes the tile away from under the pointer, and then no pointerleave comes.
  document.addEventListener('pointermove', (e) => {
    if (hovered && e.pointerType !== 'touch' && !hovered.tile.el.contains(e.target as Node)) leave();
  }, { capture: true, passive: true });
  document.documentElement.addEventListener('pointerleave', () => leave());
  window.addEventListener('blur', () => leave());

  /** On a button of the panel itself, which the panel hears of without help; not on the rest of a tile. */
  const onOwn = (target: EventTarget | null) => !!(target as Element | null)?.closest('.mv:not(.turn__back), .sq1-slash');

  const listen = (tile: Tile) => {
    const over = (target: EventTarget | null) => {
      const button = (target as Element | null)?.closest<HTMLButtonElement>('.mv, .sq1-slash') ?? tile.main;
      if (hovered && hovered.tile !== tile) leave();
      stopProbe();
      // Also when the pointer comes from the main button, which has just told the panel that it was left.
      if (!onOwn(target)) send(tile.main, 'pointerenter');
      if (hovered?.button === button) return;
      const way = (button.dataset.turns as ButtonWay | undefined) ?? null;
      if (hovered?.tile !== tile) shown = { direction: tile.faces, from: performance.now() + (hovered || shown ? 0 : LEAN_AFTER_MS), until: Infinity };
      hovered = { tile, button, way };
      notDark();
      since = 0;
      const where = whereIs(tile.name, tile.deep);
      const written = button.querySelector('.turn__code')?.textContent ?? '';
      // An amount alone (30°) does not name the part.
      const text = /[A-Z]/.test(codeOf(button)) ? written : tile.name;
      say.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = text;
      say.append(b, [where !== text && where, way && WAY_WORDS[way], text !== written && written !== 'next' && written, written === 'next' && 'to the next cut'].filter(Boolean).join(', ') || tile.main.title);
      say.hidden = false;
      tile.el.classList.add('is-hovered');
    };
    const out = () => {
      if (hovered?.tile === tile) leave();
    };
    tile.el.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'touch') over(e.target);
    });
    tile.el.addEventListener('pointerleave', out);
    tile.el.addEventListener('focusin', (e) => {
      if ((e.target as Element).matches(':focus-visible')) over(e.target);
    });
    tile.el.addEventListener('focusout', () => {
      // A click on the other button of the tile moves the focus as well.
      if (!tile.el.matches(':hover')) out();
    });
    // A finger does not hover: the puzzle shows a part at the back while it turns.
    tile.el.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') shown = { direction: tile.faces, from: 0, until: performance.now() + TAP_MS };
    });
    // All of the tile is a target: beside its buttons it turns the part the plain way.
    tile.el.addEventListener('click', (e) => {
      if ((e.target as Element).closest('button') || tile.main.disabled) return;
      tile.main.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey }));
    });
  };

  // ---------- pictures ----------

  /** The tile whose part is lit up just now for its picture, and for how many frames so far. */
  let probe: { tile: Tile; frames: number } | null = null;
  let resting = 0;

  const stopProbe = () => {
    if (!probe) return;
    send(probe.tile.main, 'pointerleave');
    queue.unshift(probe.tile);
    probe = null;
    resting = 0;
    stage?.labelRenderer.domElement.classList.remove('is-probing');
  };

  /** Takes the next step towards the pictures. True when the pieces are lit for a picture only, not for the user. */
  const step = (now: number): boolean => {
    const s = spotlight!;
    if (probe) {
      const lit = s.lit();
      if (!lit && ++probe.frames < PATIENCE) return true;
      const { tile } = probe;
      if (lit || tile.tries >= 2) {
        const towards = lettered ? undefined : directionOf(tile.name);
        s.picture(lit, tile.picture, towards);
        tile.deep = !!lit && !!towards && /^\d/.test(tile.name) && s.outermost(lit, towards);
        if (lit) tile.faces = s.faces(lit, knownAxis(tile));
        tile.el.classList.add('is-drawn');
        tile.el.classList.toggle('is-unlit', !lit);
      } else {
        tile.tries++;
        queue.push(tile);
      }
      send(tile.main, 'pointerleave');
      probe = null;
    }
    const calm = !hovered && now - touched > QUIET_MS;
    if (!queue.length || !calm || !s.meshCount()) {
      if (resting) stage!.labelRenderer.domElement.classList.remove('is-probing');
      resting = 0;
      return false;
    }
    // What the puzzle looks like with nothing lit, once the pointer is out of the way.
    if (resting < 3) {
      if (!resting) {
        for (const el of [stage!.renderer.domElement, stageEl]) send(el, 'pointerleave');
        stage!.labelRenderer.domElement.classList.add('is-probing');
      } else if (resting === 2) s.rest();
      resting++;
      return false;
    }
    const tile = queue.shift()!;
    if (!tile.el.isConnected || !tile.el.getClientRects().length) {
      // Out of sight for now, as the layers of another tab.
      if (tile.el.isConnected && ++tile.tries < 40) queue.push(tile);
      return false;
    }
    probe = { tile, frames: 0 };
    send(tile.main, 'pointerenter');
    return true;
  };

  /** As the panel tells it, or by the name: the middle slices of a cube, and puzzles whose names float beside the axis. */
  const knownAxis = (tile: Tile) => axisOf(tile.main)?.axis ?? (!lettered && (/^[MES]$/.test(tile.name) || tile.el.closest('[data-cube-axes]')) ? directionOf(tile.name) : undefined);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** There quickly, back slowly, and a short rest: 0 to 1. */
  const swing = (ms: number): number => {
    const t = (ms % NUDGE_MS) / NUDGE_MS;
    const ease = (x: number) => x * x * (3 - 2 * x);
    return t < 0.35 ? ease(t / 0.35) : t < 0.45 ? 1 : t < 0.85 ? ease(1 - (t - 0.45) / 0.4) : 0;
  };
  let nudge: TurnTiles['nudge'] = null;
  let since = 0;
  /** Whether the hovered part was lit in the last frame. */
  let standsOut = false;
  /** The hovered part is dark: since when, since when nothing has moved either, and how often the panel has been asked. */
  let dark = { since: 0, still: 0, asked: 0 };
  const notDark = () => {
    const now = performance.now();
    dark = { since: now, still: now, asked: 0 };
  };
  /**
   * Many panels put the light out when a turn starts, take no notice of the pointer until it is over, or put it out when
   * their button loses the focus. So they are told again what is hovered once the puzzle is still.
   */
  const askAgain = (moved: boolean) => {
    if (!hovered) return notDark();
    const now = performance.now();
    if (moved) dark = { ...dark, still: now, asked: 0 };
    if ((dark.asked >= ASK_TIMES || now - dark.still < ASK_AFTER_MS) && now - dark.since < ASK_ANYWAY_MS) return;
    dark = { since: now, still: now, asked: dark.asked + 1 };
    send(hovered.button.classList.contains('turn__back') ? hovered.tile.main : hovered.button, 'pointerenter');
  };
  let pointed: string | null = null;
  /** Marks the tile of the part under the pointer on the model. */
  const point = () => {
    const over = !hovered && !probe && !resting ? stage!.labelRenderer.domElement.querySelector('.part-label.is-active')?.textContent : null;
    const name = over ? partName(over.trim()) : null;
    if (name === pointed) return;
    pointed = name;
    for (const t of tiles) t.el.classList.toggle('is-pointed', name !== null && t.name === name);
  };

  // ---------- parts at the back ----------

  /** The way the hovered part faces, or of a part just tapped on a touch screen; the puzzle leans round to show it. */
  let shown: { direction: Vector3 | null; from: number; until: number } | null = null;
  /** Follows the goal, and the puzzle follows it: so the lean starts and ends softly. */
  let guide: Quaternion | null = null;
  let leaned = 0;
  /** The lean as it was left in the last frame. */
  let left: Quaternion | null = null;
  /** Moves the puzzle on towards the hidden part, or back to how the user holds it. True while it is on its way there. */
  const lean = (now: number): boolean => {
    const goal = stage!.lean.clone().identity();
    if (shown && now > shown.until) shown = null;
    const going = !!shown?.direction && now >= shown.from;
    if (going) goal.copy(spotlight!.leanTo(shown!.direction!));
    guide ??= goal.clone().identity();
    if (left && !left.equals(stage!.lean)) {
      // The user has taken hold of the puzzle: it stays with the hand until another part is hovered.
      shown = null;
      guide.identity();
      left = null;
      leaned = now;
      return false;
    }
    const step = still.matches ? 1 : 1 - Math.exp(-Math.min(64, now - leaned) / LEAN_MS);
    leaned = now;
    if (stage!.lean.angleTo(goal) > 1e-3 || guide.angleTo(goal) > 1e-3) {
      guide.slerp(goal, step);
      stage!.lean.slerp(guide, step).normalize();
      // There, it stays as it is: the rest cannot be seen, and the puzzle would not come to rest.
    } else if (!going) stage!.lean.copy(guide.copy(goal));
    left = stage!.lean.clone();
    return !!shown?.direction && stage!.lean.angleTo(going ? goal : spotlight!.leanTo(shown.direction)) > 0.08;
  };

  const onDraw = (draw: () => boolean) => {
    const s = spotlight!;
    if (hovered && !hovered.tile.el.isConnected) leave();
    const leaning = lean(performance.now());
    const forPicture = step(performance.now());
    point();
    nudge = null;
    if (forPicture) return s.unlit(() => void draw());
    const lit: Lit | null = hovered ? s.lit() : null;
    standsOut = !!lit;
    if (!lit) {
      // While something turns nothing is lit; the nudge then starts anew.
      since = 0;
      return askAgain(draw());
    }
    notDark();
    // The nudge waits until the part is in sight.
    if (leaning || !since) since = performance.now();
    const { way, button, tile } = hovered!;
    if (shown?.until === Infinity) shown.direction = s.faces(lit, knownAxis(tile));
    // The colours as they are; only where a turn is blocked does the glow tell something more: which pieces are in the way.
    if (button.classList.contains('is-blocked')) return s.show(lit, null, 0);
    // In a card marked data-spins the pieces spin where they are, so nothing goes round the axis of the part.
    const axis = way && !tile.el.closest('[data-spins]') ? s.axis(lit, knownAxis(tile), axisOf(tile.main)?.centre) : null;
    const far = still.matches ? 0.6 : swing(performance.now() - since);
    s.unlit(() => s.show(lit, axis, (way === 'ccw' ? 1 : -1) * NUDGE * far));
    if (axis) nudge = { axis: axis.direction.toArray(), way: way! };
  };

  const colours = () => {
    const css = getComputedStyle(document.documentElement);
    spotlight?.setColours(css.getPropertyValue('--bg').trim() || '#ffffff', css.getPropertyValue('--ink').trim() || '#111827');
  };
  new MutationObserver(() => {
    colours();
    order();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const) {
    stageEl.addEventListener(type, (e) => {
      if (!e.isTrusted) return;
      touched = performance.now();
      stopProbe();
      // Whoever takes hold of the puzzle wants to look for themselves.
      if (type === 'pointerdown' || type === 'wheel') shown = null;
    }, { passive: true });
  }

  const told = stageHook.onStage;
  stageHook.onStage = (made) => {
    told?.(made);
    stage = made;
    void import('../render/spotlight').then((m) => {
      spotlight = new m.Spotlight(made);
      colours();
      made.onDraw = onDraw;
    });
  };

  arrange();
  return {
    get waiting() {
      return queue.length + (probe ? 1 : 0);
    },
    get tiles() {
      return tiles.map((t) => ({ name: t.name, el: t.el, main: t.main, drawn: t.el.classList.contains('is-drawn') }));
    },
    get nudge() {
      return nudge;
    },
    get sight() {
      return shown?.direction && stage ? shown.direction.clone().applyQuaternion(stage.root.quaternion).applyQuaternion(stage.lean).z : null;
    },
    get hovered() {
      return hovered && { name: hovered.tile.name, lit: standsOut };
    },
    get lean() {
      return stage && guide ? stage.lean.angleTo(guide.clone().identity()) : 0;
    },
  };
}
