import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { EXAMPLES } from '../examples';
import type { Layer } from '../state';

export type Square1View = 'corner' | 'top' | 'front' | 'back' | 'bottom';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cubeShape: boolean;
  /** Of the 16 top and bottom pieces. */
  readonly outOfPlace: number;
  readonly middleFlipped: boolean;
  /** No corner lies across the slice. */
  readonly canSlash: boolean;
  /** The moves made, as WCA turns and slashes with neighbouring turns joined. */
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The moves of the current scramble, or null. */
  readonly scramble: readonly string[] | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
  /** A scramble has been asked for and is still being made. */
  readonly preparing: boolean;
}

export interface PanelHandlers {
  onSlash(): void;
  /** Turn a layer to the next position that frees the slice. */
  onCut(layer: Layer, dir: 1 | -1): void;
  /** Turn a layer by 30°. */
  onStep(layer: Layer, dir: 1 | -1): void;
  /** The pieces a button would move, to light them up; null when the pointer leaves. */
  onHover(move: 'slash' | Layer | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: Square1View): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress (called after every one of its moves). */
  progress(done: number, total: number): void;
  setView(view: Square1View): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/-/g, '−');

function template(): string {
  const row = (label: string, layer: Layer) => {
    const button = (kind: 'cut' | 'step', dir: 1 | -1) => {
      const arrow = dir > 0 ? '↻' : '↺';
      const way = dir > 0 ? 'clockwise' : 'counter-clockwise';
      const text = kind === 'cut' ? arrow : `${arrow} 30°`;
      const what = kind === 'cut' ? 'to the next cut' : 'by 30 degrees';
      return `<button type="button" class="mv mv--slice" data-layer="${layer}" data-kind="${kind}" data-dir="${dir}" aria-label="${label} ${way} ${what}" title="${label} ${way} ${what}">${text}</button>`;
    };
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${button('cut', -1)}${button('cut', 1)}${button('step', -1)}${button('step', 1)}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>Shape-shifter</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · 8 corners · 8 edges · a middle in two halves</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
    </div>
    <button type="button" class="btn btn--primary sq1-slash" data-ref="slash">Slice <kbd>S</kbd></button>
    <div class="edge-grid">
      ${row('Top', 0)}
      ${row('Bottom', 1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">The plain arrows turn a layer to the next place where the slice is free; the 30°
      arrows move it one step. Click a top or bottom piece to turn its layer (Shift-click or
      right-click for the other way), or a middle piece to slice. Drag to rotate the view, pinch to
      zoom. Keys <kbd>U</kbd> and <kbd>D</kbd> turn to the next cut, <kbd>E</kbd> and <kbd>C</kbd> turn
      30° (Shift reverses), and <kbd>S</kbd> slices.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">random state, from solved</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight">WCA notation: <code>(x,y)</code> turns the top x and the bottom y
      steps of 30°, each clockwise seen from its own face; <code>/</code> is the slice. Start with
      yellow up and red in front.</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="(1,0) / (-1,-1) / (0,1)" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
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
    <div class="seg sq1-views" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="top">Top</button>
      <button type="button" data-view="front">Front</button>
      <button type="button" data-view="back">Back</button>
      <button type="button" data-view="bottom">Bottom</button>
    </div>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    Invented around 1990 by Karel Hršel and Vojtěch Kopský. Slicing a layer that is not square
    scatters corners and edges, so the cube loses its shape until they are brought back.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const slash = ref<HTMLButtonElement>('slash');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  const hoverable = (button: HTMLButtonElement, move: 'slash' | Layer) => {
    for (const type of ['pointerenter', 'focus'] as const) button.addEventListener(type, () => h.onHover(move));
    for (const type of ['pointerleave', 'blur'] as const) button.addEventListener(type, () => h.onHover(null));
  };
  slash.addEventListener('click', () => h.onSlash());
  hoverable(slash, 'slash');
  host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) => {
    const layer = Number(b.dataset.layer) as Layer;
    const dir = Number(b.dataset.dir) as 1 | -1;
    b.addEventListener('click', () => (b.dataset.kind === 'cut' ? h.onCut(layer, dir) : h.onStep(layer, dir)));
    hoverable(b, layer);
  });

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

  const setView = (view: Square1View) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as Square1View)));

  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  /** The scramble's moves, marking how many have been played. */
  const markScramble = (done: number) => {
    scrambleText.querySelectorAll('span').forEach((s, i) => s.classList.toggle('is-ahead', i >= done));
  };
  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… move ${done} of ${total}`;
    markScramble(done);
  };

  return {
    setView,
    progress,
    update(r: PanelReport) {
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.preparing
          ? 'Making a scramble…'
          : r.solved
            ? 'Solved'
            : [
                r.cubeShape ? 'Cube shape' : 'Shape-shifted',
                `${r.outOfPlace} of 16 pieces out of place`,
                ...(r.middleFlipped ? ['middle turned over'] : []),
                ...(r.canSlash ? [] : ['slice blocked']),
              ].join(' · ');
      slash.disabled = r.loading || !r.canSlash || !!r.scrambling || r.preparing;
      slash.title = r.canSlash ? 'Slice (S)' : 'Blocked: a corner lies across the slice';
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;

      scrambleBox.hidden = !r.scramble;
      if (r.scramble) {
        const text = r.scramble.map((m) => `<span>${pretty(m)}</span>`).join(' ');
        if (scrambleText.innerHTML !== text) scrambleText.innerHTML = text;
        markScramble(r.scrambling ? r.scrambling.done : r.scramble.length);
      }
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
