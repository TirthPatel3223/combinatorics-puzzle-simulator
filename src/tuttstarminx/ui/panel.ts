import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { HEX_COLORS, PUZZLE_INFO } from '../config';
import { TURNS, TURN_COUNT } from '../geometry';
import type { ViewId } from '../views';
import type { AppliedTurn } from '../notation';
import { COLOURED, STICKER_COUNT } from '../pieces';
import { ALGORITHMS } from '../scramble';

export type TurnMode = 'full' | 'jumble';

export interface PanelHandlers {
  onMode(mode: TurnMode): void;
  /** A turn button; `alternate` = Shift-click or right-click (anticlockwise). */
  onTurnButton(part: number, alternate: boolean): void;
  onHoverTurn(part: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was applied. */
  onAlgorithm(text: string): string | null;
  onView(view: ViewId): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Status {
  readonly loading?: boolean;
  readonly solved: boolean;
  /** Coloured pieces out of the solid's shape. */
  readonly displaced: number;
  readonly wrongStickers: number;
  readonly blocked: readonly number[];
}

export interface PanelReport {
  readonly mode: TurnMode;
  readonly moves: readonly AppliedTurn[];
  readonly redoable: readonly AppliedTurn[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
  readonly status: Status;
}

export interface Panel {
  update(view: PanelReport): void;
  /** One more scramble move has been played. */
  scrambleStep(): void;
  setView(view: ViewId): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  star: svg('<path d="M12 2.6 21 9.2l-3.4 10.6H6.4L3 9.2Z"/><path d="M12 2.6 17.6 19.8 3 9.2h18L6.4 19.8Z"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const MAKER = creditLink('XJ Puzzle', 'https://www.thecubicle.com/products/xj-tutt-starminx');

const turnButton = (part: number) =>
  `<button type="button" class="mv mv--edge" data-turn="${part}" style="box-shadow: inset 0 -4px 0 ${HEX_COLORS[part]}">${TURNS[part]}</button>`;

const row = (label: string, r: number) =>
  `<div class="edge-row" style="grid-template-columns: 50px repeat(5, minmax(0, 1fr)); gap: 6px"><span class="edge-row__label">${label}</span>${[0, 1, 2, 3, 4].map((i) => turnButton(5 * r + i)).join('')}</div>`;

const template = /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.star}<span>${MAKER} · design by paper_yuan</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.sizeMm} mm · ${COLOURED.length} pieces · ${STICKER_COUNT} stickers · ${TURN_COUNT} hexagons turn</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  ${scrambleCard('third turns · algorithms · jumbling')}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a hexagon</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn mode">
        <button type="button" data-mode="full" title="Thirds of a turn">Full</button>
        <button type="button" data-mode="jumble" title="Each turn goes to the next stop (J)">Jumble</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">
      ${row('Top', 0)}
      ${row('Up', 1)}
      ${row('Low', 2)}
      ${row('Bot', 3)}
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click the puzzle to turn the hexagon nearest to that point clockwise; Shift-click or
      right-click turns it anticlockwise. Drag or two-finger swipe to rotate the view, pinch to zoom. Keys
      <kbd>1</kbd>–<kbd>5</kbd>, <kbd>Q</kbd>–<kbd>T</kbd>, <kbd>A</kbd>–<kbd>G</kbd> and
      <kbd>Z</kbd>–<kbd>B</kbd> are the four rows, <kbd>J</kbd> toggles Jumble.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="A1+44.5 A4 A1'" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${ALGORITHMS.slice(0, 4).map((a, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${a.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight"><code>A1</code> / <code>A1'</code> = a third of a turn clockwise / anticlockwise.
      <code>+</code> and <code>-</code> go to the next stop; add degrees for a particular one
      (<code>A1+44.5</code>, <code>A1-75.5</code>). A1–A5 touch the white pentagon, D1–D5 the grey one.</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show all hexagon names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <section class="card" aria-labelledby="h-jumble">
    <h2 id="h-jumble" class="eyebrow">Jumbling</h2>
    <p class="hint hint--tight">Thirds of a turn never block anything. Stop a hexagon at 44.5° or 75.5° instead
      and it lines up with three of its neighbours, which can then turn while the solid is out of shape. Try
      <code>A1+44.5 A4+44.5 B2</code>.</p>
  </section>

  <footer class="about">A truncated icosahedron, the football shape, in 32 colours. Only the 20 hexagons turn. Every cut
    runs through the middles of the three hexagons and across the three pentagons next to the one that turns, so
    the same 20 cuts make the six triangles of the hexagons and the stars of the pentagons.</footer>
  ${DISCLAIMER_HTML}
`;

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template;
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const status = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = createScrambleBox(host);
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  let flashTimer = 0;
  let lastStatus = '';

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as TurnMode)),
  );
  host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
    const part = Number(b.dataset.turn);
    b.addEventListener('click', (e) => h.onTurnButton(part, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurnButton(part, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverTurn(part));
    b.addEventListener('pointerleave', () => h.onHoverTurn(null));
    b.addEventListener('focus', () => h.onHoverTurn(part));
    b.addEventListener('blur', () => h.onHoverTurn(null));
  });
  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  host.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => actions[b.dataset.action!]()),
  );
  const run = (text: string) => {
    const err = h.onAlgorithm(text);
    algError.hidden = !err;
    algError.textContent = err ?? '';
    alg.classList.toggle('is-invalid', !!err);
    alg.value = err ? text : '';
  };
  algForm.addEventListener('submit', (e) => {
    e.preventDefault();
    run(alg.value);
  });
  host
    .querySelectorAll<HTMLButtonElement>('[data-example]')
    .forEach((b) => b.addEventListener('click', () => run(ALGORITHMS[Number(b.dataset.example)].moves)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as ViewId)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: ViewId) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (s: Status): string => {
    if (s.loading) return 'Building the pieces…';
    const parts: string[] = [];
    if (s.solved) parts.push('Solved ✓');
    else if (s.displaced) parts.push(`Jumbled: ${s.displaced} of ${COLOURED.length} pieces out of shape`);
    else parts.push(`In shape · ${s.wrongStickers} of ${STICKER_COUNT} stickers off their face`);
    parts.push(s.blocked.length ? `${TURN_COUNT - s.blocked.length} of ${TURN_COUNT} hexagons free` : 'every hexagon is free');
    return parts.join(' · ');
  };

  return {
    setView,
    scrambleStep: scrambleBox.step,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = lastStatus;
        status.classList.remove('is-alert');
      }, 2600);
    },
    update(v: PanelReport) {
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
        b.classList.toggle('is-on', b.dataset.mode === v.mode),
      );
      modeNote.textContent =
        v.mode === 'full'
          ? 'Each click turns a hexagon a third. Shift-click: anticlockwise.'
          : 'Each click goes to the next stop where a neighbour lines up. Shift-click: anticlockwise.';
      const blocked = new Set(v.status.blocked);
      host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
        const t = Number(b.dataset.turn);
        b.classList.toggle('is-blocked', blocked.has(t));
        b.title = `${TURNS[t]}${blocked.has(t) ? ' (blocked)' : ''}`;
      });
      lastStatus = v.scrambling ? `Scrambling… turn ${v.scrambling.done} of ${v.scrambling.total}` : statusText(v.status);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', !v.status.loading && !v.scrambling && v.status.solved);
      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.show(v.scramble, v.scrambling ? v.scrambling.done : v.scramble?.length);
      count.textContent = String(v.moves.length);
      history.replaceChildren(
        ...v.moves.map((m) => chip(m.label, false)),
        ...v.redoable.map((m) => chip(m.label, true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn a hexagon, or type an algorithm below.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace('-', '−');
  return el;
}
