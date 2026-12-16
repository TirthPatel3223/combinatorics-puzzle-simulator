import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO, TIMING } from '../config';
import { formatMove } from '../notation';
import { CORNERS, type Depth, type TurnDir } from '../geometry';
import type { Part } from '../pick';
import { PIECE_COUNT, STICKER_COUNT } from '../pieces';

export type Dayan7SkewbView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The turns of the current scramble, or null. */
  readonly scramble: string | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

export interface PanelHandlers {
  onTurn(corner: number, depth: Depth, dir: TurnDir): void;
  onHover(part: Part | null): void;
  onDepth(depth: Depth): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: Dayan7SkewbView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  setView(view: Dayan7SkewbView): void;
}

/** Pure three-cycles, found by searching commutators of commutators on the engine itself;
 * tests/dayan7skewb/engine.test.ts checks what each one moves. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Square 3-cycle', text: '[[UFR, 1-2UBL], [UFL, 1-2UBR]]' },
  { name: 'Edge 3-cycle', text: '[[UFR, 1-2UFL], [3DFR, DBL]]' },
  { name: 'Bar 3-cycle', text: '[[UFR, 1-2UBL], [3UFL, 3UBR]]' },
  { name: 'Centre 3-cycle', text: '[[3UFR, 3UBL], [3UFL, 3UBR]]' },
];

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

/** The depths the buttons offer (the engine also does 'inner', typed as 2-3UFR). */
const BUTTON_DEPTHS: readonly Depth[] = ['half', 'compy', 'slice', 'ring', 'tip'];
const DEPTH_LABEL: Readonly<Record<Depth, string>> = {
  half: 'Half',
  compy: 'Compy',
  inner: 'Inner',
  slice: 'Layer',
  ring: 'Ring',
  tip: 'Tip',
};
const nameAt = (corner: string, depth: Depth) => formatMove({ corner: CORNERS.findIndex((c) => c.name === corner), depth, dir: 1 });

function template(): string {
  const row = (label: string, first: number, dir: TurnDir) => {
    const buttons = CORNERS.slice(first, first + 4)
      .map((c, k) => {
        const turn = dir > 0 ? 'clockwise' : 'counter-clockwise';
        return `<button type="button" class="mv mv--slice" data-corner="${first + k}" data-dir="${dir}" data-name="${c.name}" aria-label="${c.name} half ${turn}">${c.name}${dir < 0 ? '′' : ''}</button>`;
      })
      .join('');
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };
  const depths = BUTTON_DEPTHS.map(
    (d) =>
      `<button type="button"${d === 'half' ? ' class="is-on"' : ''} data-depth="${d}">${DEPTH_LABEL[d]}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>dayan</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · 4 axes, 6 layers each</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a corner</h2>
    </div>
    <div class="seg seg--depth seg--five" role="group" aria-label="Turn depth">${depths}</div>
    <div class="edge-grid">
      ${row('Top ↻', 0, 1)}
      ${row('Top ↺', 0, -1)}
      ${row('Bot ↻', 4, 1)}
      ${row('Bot ↺', 4, -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Click a sticker to turn the nearest corner that carries it, to the depth chosen above:
      Half is the Skewb turn through the centre, Compy the shallow corner turn (tip and ring), Layer the
      thick layer between, Ring and Tip the thin outer ones. Shift-click or right-click turns it back.
      Drag or two-finger swipe to rotate the view, pinch to zoom. Keys <kbd>1</kbd>–<kbd>8</kbd> turn
      halves, <kbd>Q</kbd>–<kbd>I</kbd> Compy turns, <kbd>A</kbd>–<kbd>K</kbd> tips and <kbd>Z</kbd>–<kbd>,</kbd>
      layers, in the order of the buttons (Shift reverses).</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">${TIMING.scrambleTurns} turns from solved</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight">These turns, from solved, give exactly this position. A capital name
      turns the half, a small one the tip; a number picks the layers (<code>2UFR</code> the ring,
      <code>1-2UFR</code> tip and ring).</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="[UFR, 2UBL] (ubr DFL')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">A corner is named by its three faces and turns clockwise as seen from
      that corner. Its layers are 1 the tip, 2 the ring, 3 the thick layer to the centre:
      <code>UFR</code> all three (Skewb turn), <code>ufr</code> the tip, <code>1-2UFR</code> tip and ring,
      <code>2UFR</code> and <code>3UFR</code> one layer; <code>'</code> turns it back. <code>(…)2</code>
      repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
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
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show all corner names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    A shape-keeping corner-turning cube by Daqing Bao, mass-produced by DaYan in 2018 (the museum's
    "Seven Cube"): the Compy Skewb with its corner tips freed. It never jumbles or blocks, and with no
    fixed core a solved cube may end up facing any way.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let depth: Depth = 'half';
  const turnButtons = host.querySelectorAll<HTMLButtonElement>('[data-corner]');
  turnButtons.forEach((b) => {
    const corner = Number(b.dataset.corner);
    const dir = Number(b.dataset.dir) as TurnDir;
    b.addEventListener('click', () => h.onTurn(corner, depth, dir));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover({ corner, depth }));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });
  const depthButtons = host.querySelectorAll<HTMLButtonElement>('[data-depth]');
  depthButtons.forEach((b) =>
    b.addEventListener('click', () => {
      depth = b.dataset.depth as Depth;
      depthButtons.forEach((other) => other.classList.toggle('is-on', other === b));
      turnButtons.forEach((t) => {
        const back = Number(t.dataset.dir) < 0;
        t.textContent = nameAt(t.dataset.name!, depth) + (back ? '′' : '');
        t.setAttribute('aria-label', `${t.dataset.name} ${DEPTH_LABEL[depth].toLowerCase()} ${back ? 'counter-clockwise' : 'clockwise'}`);
      });
      h.onDepth(depth);
    }),
  );

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-action]')
    .forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

  const run = (text: string) => {
    const error = h.onAlgorithm(text);
    algError.hidden = !error;
    algError.textContent = error ?? '';
    alg.classList.toggle('is-invalid', !!error);
    alg.value = error ? text : '';
  };
  ref<HTMLFormElement>('algForm').addEventListener('submit', (e) => {
    e.preventDefault();
    run(alg.value);
  });
  host
    .querySelectorAll<HTMLButtonElement>('[data-example]')
    .forEach((b) => b.addEventListener('click', () => run(EXAMPLES[Number(b.dataset.example)].text)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: Dayan7SkewbView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as Dayan7SkewbView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… turn ${done} of ${total}`;
  };

  return {
    setView,
    progress,
    update(r: PanelReport) {
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : `Scrambled · ${r.wrongStickers} of ${STICKER_COUNT} stickers off their face`;
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
