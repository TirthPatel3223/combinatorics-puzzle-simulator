import { DISCLAIMER_HTML } from '../../ui/credits';
import { HALF_ORDER, LAYER_ORDER, type AxisId } from '../geometry';
import { formatMove } from '../notation';
import { HEX_PIECES, STICKER_COUNT } from '../pieces';
import type { HexMove } from '../state';

export type HexStepMode = 'stop1' | 'stop2' | 'stop3';
export type HexView = 'corner' | 'face' | 'edge';

export interface HexReport {
  readonly solved: boolean;
  readonly isPrism: boolean;
  readonly unlockedCount: number;
  readonly blockedAxes: ReadonlySet<AxisId>;
  readonly moves: readonly HexMove[];
  readonly redoable: readonly HexMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface HexPanelHandlers {
  onMode(mode: HexStepMode): void;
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
  setMode(mode: HexStepMode): void;
  setView(view: HexView): void;
  flashNote(msg: string): void;
}

export const MODE_STEPS: Record<HexStepMode, number> = { stop1: 1, stop2: 2, stop3: 3 };
const MODE_ORDER: readonly HexStepMode[] = ['stop1', 'stop2', 'stop3'];
/** Layers turn by 60, 120, 180 degrees; halves by their jumbling stops 98.21, 147.80 and 180 degrees. */
const MODE_LABEL: Record<HexStepMode, string> = { stop1: '60° · 98°', stop2: '120° · 148°', stop3: '180°' };
const MODE_NOTE: Record<HexStepMode, string> = {
  stop1: 'Layers U E D turn 60°; halves B1–B12 turn to their first jumbling stop, 98.21°.',
  stop2: 'Layers turn 120°; halves turn to their second stop, 147.80°, which unlocks other axes.',
  stop3: 'Both turn 180°.',
};

export function stepsForMode(mode: HexStepMode, ccw: boolean): number {
  return (ccw ? -1 : 1) * MODE_STEPS[mode];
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
  const modeBtns = MODE_ORDER.map(
    (m) => `<button type="button"${m === 'stop1' ? ' class="is-on"' : ''} data-mode="${m}">${MODE_LABEL[m]}</button>`,
  ).join('');
  const layerBtns = LAYER_ORDER.map((a) =>
    btn(a, a === 'U' ? 'Top layer' : a === 'D' ? 'Bottom layer' : 'Middle slice'),
  ).join('');
  const row = (label: string, ids: readonly AxisId[], what: string) => `
      <div class="edge-row edge-row--six">
        <span class="edge-row__label">${label}</span>
        ${ids.map((a) => btn(a, `${a}: ${what} (Shift-click or right-click turns the other way)`)).join('')}
      </div>`;
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.prism}<span>Galaxy Puzzle · 2025</span></p>
    <h1 class="brand__title">Galaxy Puzzle Hexastar Prism</h1>
    <p class="brand__meta">Wei-Chen Guo · 130 mm across flats · ${HEX_PIECES.length} pieces · ${STICKER_COUNT} stickers · jumbling only</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">${modeBtns}</div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${layerBtns}</div>
    <div class="edge-grid" style="margin-top: 10px">
      ${row('Tilt ↑', HALF_ORDER.slice(0, 6), 'half tilted up')}
      ${row('Tilt ↓', HALF_ORDER.slice(6), 'half tilted down')}
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag to orbit, scroll to zoom. Click a piece to turn the layer or half it sits in; Shift-click or
      right-click turns the other way. Keys <kbd>U</kbd> <kbd>E</kbd> <kbd>D</kbd> (+<kbd>Shift</kbd>),
      <kbd>M</kbd> cycles the angle.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">a walk of free turns, layers and halves</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="U E' D.2 B3" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">An axis, an optional stop 1–3 after a dot, an optional prime:
      <code>U</code> = 60°, <code>U.2</code> = 120°, <code>U.3</code> = 180°, <code>B3</code> = 98.21°,
      <code>B3.2'</code> = −147.80°.
      Axes: <code>U</code> <code>E</code> <code>D</code>, halves <code>B1</code>–<code>B12</code>.</p>
  </section>

  <section class="card" aria-labelledby="h-moves">
    <div class="card__head">
      <h2 id="h-moves" class="eyebrow eyebrow--flush">Moves</h2>
      <span class="count" data-ref="count">0</span>
    </div>
    <div class="history" data-ref="history" aria-live="polite"></div>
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

  <footer class="about">A hexagonal prism with a hollow core and rail-guided pieces. The cut planes were fitted to
    photos of the real puzzle. The layers (<code>U</code>, <code>E</code>, <code>D</code>) line up every 60° and
    keep the prism shape. The 12 tilted halves turn to jumbling stops (98.21°, 147.80°, 180°) where their cut
    lands on another axis; they break the shape, and a turn is refused while any piece straddles its cut.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createHexPanel(host: HTMLElement, h: HexPanelHandlers): HexPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const statusEl = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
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

  const setMode = (mode: HexStepMode) => {
    host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.mode === mode),
    );
    modeNote.textContent = MODE_NOTE[mode];
  };
  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = b.dataset.mode as HexStepMode;
      setMode(m);
      h.onMode(m);
    }),
  );

  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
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
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as HexView)),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  setMode('stop1');
  setView('corner');

  const formatStatus = (r: HexReport): string => {
    if (r.solved) return 'Solved ✓ · every axis free';
    const shape = r.isPrism ? 'Prism shape ✓' : 'Jumbled (shape broken)';
    return `${shape} · ${r.unlockedCount}/${axisButtons.size} axes free`;
  };

  return {
    setMode,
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
      for (const [ax, b] of axisButtons) b.classList.toggle('is-blocked', r.blockedAxes.has(ax));
      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      scrambleText.textContent = r.scramble ?? '';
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
