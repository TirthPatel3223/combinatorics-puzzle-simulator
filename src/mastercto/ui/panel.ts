import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO, TIMING } from '../config';
import { type Move, type Part, VERTEX_NAMES } from '../geometry';
import { partName } from '../notation';
import { LAYER_RANGE, type LayerMode } from '../pick';
import { STICKER_COUNT, SURFACE_PIECE_COUNT } from '../pieces';
import { MOVES_PER_LINE } from '../scramble';

export type MasterCtoView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

export interface PanelHandlers {
  onTurn(move: Move): void;
  onHover(part: Part | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: MasterCtoView): void;
  onLayer(mode: LayerMode): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  progress(done: number, total: number): void;
  setView(view: MasterCtoView): void;
  setLayer(mode: LayerMode): void;
}

/** What each example does is checked in tests/mastercto/engine.test.ts. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Wide sledgehammer', text: "Rw' Fw Rw Fw'" },
  { name: 'Corner & wing', text: "Rw' F Rw F'" },
  { name: 'Centre 3-cycle', text: '[3U, Rw]' },
  { name: 'Slice commutator', text: '[2U, Rw]' },
];

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  puzzle: svg('<path d="M12 2 21 12 12 22 3 12Z"/><path d="M12 2v20M3 12h18"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

const buttonRange = (mode: LayerMode) => (mode === 'auto' ? LAYER_RANGE.corner : LAYER_RANGE[mode]);

const btnLabel = (v: number, k: 1 | -1, mode: LayerMode): string =>
  `${partName({ v, ...buttonRange(mode) })}${k < 0 ? '′' : ''}`;

const btnAria = (v: number, k: 1 | -1, mode: LayerMode): string => {
  const depth =
    mode === 'wide' ? 'wide 3-layer ' : mode === 'slice2' ? '2nd slice ' : mode === 'slice3' ? '3rd slice ' : '2-layer ';
  return `${depth}${VERTEX_NAMES[v]} ${k > 0 ? 'clockwise' : 'counter-clockwise'}`;
};

function template(): string {
  const row = (label: string, k: 1 | -1) => {
    const buttons = VERTEX_NAMES.map(
      (_, v) =>
        `<button type="button" class="mv mv--slice" data-v="${v}" data-k="${k}" aria-label="${btnAria(v, k, 'auto')}">${btnLabel(v, k, 'auto')}</button>`,
    ).join('');
    return `<div class="edge-row edge-row--six"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>corner-turning</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${SURFACE_PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · 6 corners, 7 layers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(`${TIMING.scrambleLines * MOVES_PER_LINE} corner turns + tips`, `Random 2- and 3-layer corner turns from solved, then random tip twists.`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a corner</h2>
    </div>
    <div class="seg seg--five seg--depth" role="group" aria-label="Layer to turn">
      <button type="button" class="is-on" data-layer="auto" title="Click tip, 2nd or 3rd row to turn 1..3 layers">Auto</button>
      <button type="button" data-layer="corner" title="U: 2 outer layers">2-L</button>
      <button type="button" data-layer="wide" title="Uw: 3 outer layers (to face centre)">Wide</button>
      <button type="button" data-layer="slice2" title="2U: 2nd ring slice alone">2nd</button>
      <button type="button" data-layer="slice3" title="3U: 3rd ring slice alone">3rd</button>
    </div>
    <div class="edge-grid">
      ${row('Turn ↻', 1)}
      ${row('Turn ↺', -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">In Auto, click any sticker to turn 1, 2 or 3 layers from its nearest corner 90°
      clockwise; Shift-click or right-click turns back. Keys <kbd>U</kbd> <kbd>R</kbd> <kbd>F</kbd>
      <kbd>L</kbd> <kbd>B</kbd> <kbd>D</kbd> turn corners (Shift reverses); <kbd>A</kbd> <kbd>Q</kbd>
      <kbd>W</kbd> <kbd>E</kbd> <kbd>S</kbd> switch depth.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="Uw R' Fw L' [3U, R]" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight"><code>u..d</code> turn the tip; <code>U..D</code> two layers;
      <code>Uw..Dw</code> three layers; <code>2U</code>, <code>3U</code>, <code>4U</code> single slices;
      <code>'</code> turns back, <code>2</code> turns 180°. <code>(…)2</code> repeats, <code>[X, Y]</code> is X Y X′ Y′.</p>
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
    The Master CTO (ZePuzzles 7-layer Corner-Turning Octahedron): six four-fold corners cut in
    quarters, dividing every face into 16 triangles — 6 tips, 6 four-arm hubs, 24 wing edges, 12
    middle edges and 8 face centres (128 tiles).
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let mode: LayerMode = 'auto';
  const cornerButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-v]')];
  cornerButtons.forEach((b) => {
    const v = Number(b.dataset.v);
    const k = Number(b.dataset.k) as 1 | -1;
    b.addEventListener('click', () => h.onTurn({ v, ...buttonRange(mode), k }));
    for (const type of ['pointerenter', 'focus'] as const) {
      b.addEventListener(type, () => h.onHover({ v, ...buttonRange(mode) }));
    }
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });

  const setLayer = (m: LayerMode) => {
    mode = m;
    host
      .querySelectorAll<HTMLButtonElement>('[data-layer]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.layer === m));
    for (const b of cornerButtons) {
      const v = Number(b.dataset.v);
      const k = Number(b.dataset.k) as 1 | -1;
      b.textContent = btnLabel(v, k, m);
      b.setAttribute('aria-label', btnAria(v, k, m));
    }
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-layer]')
    .forEach((b) => b.addEventListener('click', () => h.onLayer(b.dataset.layer as LayerMode)));

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-action]')
    .forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

  function run(text: string) {
    const error = h.onAlgorithm(text);
    algError.hidden = !error;
    algError.textContent = error ?? '';
    alg.classList.toggle('is-invalid', !!error);
    alg.value = error ? text : '';
  }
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

  const setView = (view: MasterCtoView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as MasterCtoView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… turn ${done} of ${total}`;
    scrambleBox.setPlayed(done);
  };

  return {
    setView,
    setLayer,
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
      scrambleBox.show(r.scramble, r.scrambling ? r.scrambling.done : r.scramble?.length);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
