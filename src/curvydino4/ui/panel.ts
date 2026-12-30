import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO, TIMING } from '../config';
import { AXIS_FACES, FACE_NAMES, type Layer, type Move } from '../geometry';
import { formatMove } from '../notation';
import { MOVING_COUNT, STICKER_COUNT } from '../pieces';

export type DinominxView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The moves of the current scramble, or null. */
  readonly scramble: readonly string[] | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

export interface PanelHandlers {
  onTurn(move: Move): void;
  onHover(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: DinominxView): void;
  onLayer(mode: Layer): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  setView(view: DinominxView): void;
  setLayer(mode: Layer): void;
}

/** What each example does is checked in tests/curvydino4/engine.test.ts. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Three wings', text: '[A, 2B]' },
  { name: 'Three edges', text: '[2A, 2B]' },
  { name: 'Both layers', text: 'Aw Bw' },
];

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  puzzle: svg('<path d="M12 2.6 21 9.2l-3.4 10.6H6.4L3 9.2Z"/><path d="m12 8.2 4.4 3.2-1.7 5.2H9.3l-1.7-5.2Z"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

/** The four rings of five corners, from the top of the solved puzzle down. */
const RINGS = ['Top', 'Upper', 'Lower', 'Base'] as const;

const LAYER_BUTTONS: readonly (readonly [layer: Layer, name: string, title: string])[] = [
  ['outer', 'Outer', 'A: the outer layer alone'],
  ['inner', 'Inner', '2A: the inner layer alone'],
  ['both', 'Both', 'Aw: both layers together'],
];

const buttonLabel = (axis: number, layer: Layer): string => formatMove({ axis, layer, k: 1 });

function template(): string {
  const rows = RINGS.map((label, ring) => {
    const buttons = [0, 1, 2, 3, 4]
      .map((i) => {
        const a = 5 * ring + i;
        const faces = AXIS_FACES[a].map((f) => FACE_NAMES[f]).join(', ');
        return `<button type="button" class="mv mv--slice" data-axis="${a}" title="Corner of faces ${faces}. Shift-click or right-click turns it back">${buttonLabel(a, 'outer')}</button>`;
      })
      .join('');
    return `<div class="edge-row" style="grid-template-columns:54px repeat(5,minmax(0,1fr))"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  }).join('');
  const layers = LAYER_BUTTONS.map(
    ([layer, name, title]) => `<button type="button"${layer === 'outer' ? ' class="is-on"' : ''} data-layer="${layer}" title="${title}">${name}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>Corner-turning</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.designer} · ${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm edge · ${MOVING_COUNT} moving pieces · ${STICKER_COUNT} stickers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(`${TIMING.scrambleTurns} turns`, `Random outer (<code>A</code>) and inner
      (<code>2A</code>) turns, played from solved, so these turns alone make this position.`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    <div class="seg seg--sm" role="group" aria-label="Layer to turn" style="margin-bottom:12px">${layers}</div>
    <div class="edge-grid">${rows}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Pick a layer, then click near a corner to turn it a third of a circle clockwise;
      Shift-click or right-click turns it back. Drag or two-finger swipe to rotate the view, pinch to zoom.
      Keys <kbd>A</kbd>–<kbd>T</kbd> turn their corner (Shift reverses), <kbd>1</kbd> <kbd>2</kbd>
      <kbd>3</kbd> pick the layer.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="A B 2A' Bw (C D')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">The 20 corners are <code>A</code> to <code>T</code>, each turning a third of a
      circle clockwise seen from outside; <code>'</code> turns it back. <code>2A</code> is the inner layer alone,
      <code>Aw</code> both layers. <code>(…)2</code> repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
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
      <span>Show corner letters</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    A dodecahedron that turns on its 20 corners, with two round cuts at each: a Dino Cube grown to twelve
    faces and one more layer. The outer and the inner layer turn separately or together, always by thirds, and
    nothing ever blocks. The pentagon in the middle of a face never moves, so it shows the face's colour. The
    three small rectangles round a corner are one piece, joined under the corner piece.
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

  let mode: Layer = 'outer';
  const buttons = [...host.querySelectorAll<HTMLButtonElement>('[data-axis]')];
  buttons.forEach((b, axis) => {
    b.addEventListener('click', (e) => h.onTurn({ axis, k: e.shiftKey ? -1 : 1, layer: mode }));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurn({ axis, k: -1, layer: mode });
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover(axis));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });

  const setLayer = (m: Layer) => {
    mode = m;
    host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) => b.classList.toggle('is-on', b.dataset.layer === m));
    buttons.forEach((b, axis) => {
      b.textContent = buttonLabel(axis, m);
    });
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-layer]')
    .forEach((b) => b.addEventListener('click', () => h.onLayer(b.dataset.layer as Layer)));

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

  const setView = (view: DinominxView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as DinominxView)));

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
