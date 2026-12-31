import { markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import {
  type AxisId,
  HALF_ORDER,
  SLICE_ORDER,
} from '../geometry';
import { formatMove } from '../notation';
import { HEX_PIECES, STICKER_COUNT } from '../pieces';
import type { HexMove } from '../state';

export type HexView = 'corner' | 'face' | 'edge';

export interface HexReport {
  readonly solved: boolean;
  readonly isPrism: boolean;
  readonly unlockedHalves: number;
  readonly unlockedSlices: number;
  /** The axes that a click cannot turn, and those that cannot turn the other way round. */
  readonly blockedAxes: ReadonlySet<AxisId>;
  readonly blockedBack: ReadonlySet<AxisId>;
  readonly moves: readonly HexMove[];
  readonly redoable: readonly HexMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface HexPanelHandlers {
  onAxisButton(axis: AxisId, alternate: boolean): void;
  onHoverAxis(axis: AxisId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: HexView): void;
  onSpeed(factor: number): void;
}

export interface HexPanel {
  update(report: HexReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: HexView): void;
  flashNote(msg: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  prism: svg('<path d="M7 3.5h10l4 7.5-4 7.5H7L3 11Z"/><path d="M3 11h18M12 3.5v15"/>'),
  shuffle: svg(
    '<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>',
  ),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

function btn(axis: AxisId, title: string): string {
  return `<button type="button" class="mv mv--edge" data-axis="${axis}" title="${title}">${axis}</button>`;
}

function template(): string {
  const row = (label: string, ids: readonly AxisId[], what: string) => `
      <div class="edge-row edge-row--six">
        <span class="edge-row__label">${label}</span>
        ${ids.map((a) => btn(a, `${a}: ${what} (Shift-click or right-click turns anticlockwise)`)).join('')}
      </div>`;
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.prism}<span>Galaxy Puzzle · 2025</span></p>
    <h1 class="brand__title">Galaxy Puzzle Hexastar Prism</h1>
    <p class="brand__meta">Wei-Chen Guo · 130 × 130 × 150 mm · ${HEX_PIECES.length} pieces · ${STICKER_COUNT} stickers · dipyramid jumbler</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('algorithmic · orbits, stored cuts &amp; crystal jumble')}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <div class="edge-grid">
      ${row('Slices', SLICE_ORDER, 'middle star-band slice')}
      ${row('Tilt ↑', HALF_ORDER.slice(0, 6), 'upper tilted half (+26.57°)')}
      ${row('Tilt ↓', HALF_ORDER.slice(6), 'lower tilted half (−26.57°)')}
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag to orbit, scroll to zoom. Click a corner or centre to turn a tilted half, or a narrow star-band
      strip to turn its slice to the next cut alignment; Shift-click or right-click turns anticlockwise. Keys
      <kbd>1</kbd>–<kbd>6</kbd> turn slices <code>M1</code>–<code>M6</code> (+<kbd>Shift</kbd>).</p>
    </details>
  </section>

  <section class="card" aria-labelledby="h-moves">
    <div class="card__head">
      <h2 id="h-moves" class="eyebrow eyebrow--flush">Moves</h2>
      <span class="count" data-ref="count">0</span>
    </div>
    <div class="history" data-ref="history" aria-live="polite"></div>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="M1' M5 M1 M5'" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>B1</code>–<code>B12</code> halves, <code>M1</code>–<code>M6</code> slices.
      Bare/prime = ±104.5° (try <code>M1' M5 M1 M5'</code> for a prism-preserving 3-cycle),
      <code>+</code>/<code>-</code> = next alignment stop, or specify degrees like <code>M1+47</code>, <code>B1-151</code>.</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="face">Side</button>
      <button type="button" data-view="edge">Top</button>
    </div>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">A face-turning hexagonal dipyramid (tilt ±atan(½) = ±26.57°) in a hexagonal prism shell with
    solid, uncut corners and tilted stored cuts on the side faces. There are no top/bottom U/D layer turns; instead,
    the 12 tilted halves (<code>B1</code>–<code>B12</code>) and 6 parallel slices (<code>M1</code>–<code>M6</code>)
    dynamically stop at every real cut alignment (46.6°, 57.9°, 104.5°, 151.0°, …).</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createHexPanel(host: HTMLElement, h: HexPanelHandlers): HexPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  let flashTimer = 0;
  let lastStatusText = '';

  const axisButtons = new Map<AxisId, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((b) => {
    const axis = b.dataset.axis as AxisId;
    axisButtons.set(axis, b);
    b.addEventListener('click', (e) => h.onAxisButton(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxisButton(axis, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverAxis(axis));
    b.addEventListener('pointerleave', () => h.onHoverAxis(null));
    b.addEventListener('focus', () => h.onHoverAxis(axis));
    b.addEventListener('blur', () => h.onHoverAxis(null));
  });

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  host.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => actions[b.dataset.action!]()),
  );

  algForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = h.onAlgorithm(alg.value);
    algError.hidden = !err;
    algError.textContent = err ?? '';
    alg.classList.toggle('is-invalid', !!err);
    if (!err) alg.value = '';
  });
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: HexView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as HexView)),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  setView('corner');

  const formatStatus = (r: HexReport): string => {
    if (r.solved) return 'Solved ✓ · 12/12 halves · 6/6 slices free';
    const shape = r.isPrism ? 'Prism shape ✓' : 'Jumbled (shape broken)';
    return `${shape} · ${r.unlockedHalves}/12 halves · ${r.unlockedSlices}/6 slices free`;
  };

  return {
    scrambleStep: scrambleBox.step,
    setView,
    flashNote(msg: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = msg;
      statusEl.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-alert');
        statusEl.textContent = lastStatusText;
      }, 2200);
    },
    update(r: HexReport) {
      lastStatusText = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved || r.isPrism);
      if (!statusEl.classList.contains('is-alert')) statusEl.textContent = lastStatusText;
      for (const [ax, b] of axisButtons) markBlocked(b, r.blockedAxes.has(ax), r.blockedBack.has(ax));
      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.show(r.scramble);
      count.textContent = String(r.moves.length);
      const chip = (m: HexMove, undone: boolean) => {
        const s = document.createElement('span');
        s.className = 'move' + (undone ? ' is-undone' : '');
        s.textContent = formatMove(m);
        return s;
      };
      if (r.moves.length === 0 && r.redoable.length === 0) {
        history.replaceChildren();
        const empty = document.createElement('span');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet';
        history.append(empty);
      } else {
        history.replaceChildren(...r.moves.map((m) => chip(m, false)), ...r.redoable.map((m) => chip(m, true)));
        history.scrollTop = history.scrollHeight;
      }
    },
  };
}
