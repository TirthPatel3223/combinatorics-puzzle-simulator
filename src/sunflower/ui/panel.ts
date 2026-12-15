import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { AXIS_NAMES } from '../geometry';
import type { StopChoice } from './keyboard';

export type SunflowerView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cube: boolean;
  readonly outOfShape: number;
  readonly freeAxes: ReadonlySet<number>;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface PanelHandlers {
  onStop(choice: StopChoice): void;
  onAxis(axis: number, alternate: boolean): void;
  onHoverAxis(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: SunflowerView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  setStop(choice: StopChoice): void;
  setView(view: SunflowerView): void;
  flash(message: string): void;
}

const STOP_NOTES: Record<StopChoice, string> = {
  '1': 'Shallow ~62.8° jumble turn: frees 1 adjacent corner-side axis and shape-shifts immediately.',
  '2': 'Deep ~148.6° turn: frees the edge-mate and 1 corner-side neighbour (required for cube-shape 3-cycles).',
};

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

function template(): string {
  const stopLabels: Record<StopChoice, string> = {
    '1': '62.8° Shallow',
    '2': '148.6° Deep',
  };
  const stopButtons = (['1', '2'] as const)
    .map((s) => `<button type="button" data-stop="${s}" title="${stopLabels[s]} (key ${s} or J)">${stopLabels[s]}</button>`)
    .join('');

  const groups: ReadonlyArray<readonly [string, number, number]> = [
    ['Top 8', 0, 8],
    ['Mid 8', 8, 16],
    ['Bot 8', 16, 24],
  ];
  const rows = groups.map(([label, start, end]) => {
    const btns = AXIS_NAMES.slice(start, end)
      .map((name, k) => `<button type="button" class="mv mv--edge" data-axis="${start + k}">${name}</button>`)
      .join('');
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${btns}</div>`;
  });

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>LanLan · design by Runchuan Lan</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.movingPieces} moving pieces · ${PUZZLE_INFO.axes} turning axes</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn angle</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn stop">${stopButtons}</div>
    </div>
    <p class="mode-note" data-ref="stopNote"></p>
    <div class="edge-grid">${rows.join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a wing, edge, or leaf to turn the
      axis under the pointer; Shift-click or right-click turns counter-clockwise. Keys <kbd>1</kbd> <kbd>2</kbd> or
      <kbd>J</kbd> switch turn depth.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">3-cycles, orbit cross &amp; jumble</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="URF2' FLU2' UFR2' UFL2' UFR2 UFL2 FLU2 URF2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      <button type="button" class="btn btn--ghost" data-example="URF2' FLU2' UFR2' UFL2' UFR2 UFL2 FLU2 URF2">Edge 3-cycle</button>
      <button type="button" class="btn btn--ghost" data-example="URB2 FRD2' URF2 FRU2' URF2' FRU2 FRD2 URB2'">Leaf 3-cycle</button>
      <button type="button" class="btn btn--ghost" data-example="UFR2' UFL2' UFR2 UFL2">Orbit cross</button>
      <button type="button" class="btn btn--ghost" data-example="UFR FRU2 UFR'">Jumble swap</button>
    </div>
    <p class="hint hint--tight">
      Each edge carries 2 triakis axes at <code>(±(√2−1), ±1, ±1)</code>: e.g., <code>UFR</code> sits on <code>UF</code>
      toward <code>R</code>; <code>UFR2</code> turns ~148.6° (deep), <code>UFR</code> turns ~62.8° (shallow),
      <code>'</code> reverses.
    </p>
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
      <span>Show all axis names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    24 spherical-cut axes on the 12 cube edges at triakis-octahedron parameter <code>a = √2 − 1</code>:
    every turn moves 5 pieces (1 flared wing, 1 teardrop edge, 2 leaves, and 1 hidden internal corner wedge)
    around a fixed 6-armed center star, with 102 stickers (17 per face).
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const stopNote = ref('stopNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const axisButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-axis]')];

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  axisButtons.forEach((b, axis) => {
    b.addEventListener('click', (e) => h.onAxis(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxis(axis, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverAxis(axis));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverAxis(null));
  });

  const setStop = (choice: StopChoice) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-stop]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.stop === choice));
    stopNote.textContent = STOP_NOTES[choice];
  };
  host.querySelectorAll<HTMLButtonElement>('[data-stop]').forEach((b) =>
    b.addEventListener('click', () => {
      const choice = b.dataset.stop as StopChoice;
      setStop(choice);
      h.onStop(choice);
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
    .forEach((b) => b.addEventListener('click', () => run(b.dataset.example!)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: SunflowerView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as SunflowerView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    setStop,
    setView,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-flash');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-flash');
        statusEl.textContent = statusText;
      }, 1500);
    },
    update(r: PanelReport) {
      if (r.loading) {
        statusText = 'Building rounded 3D geometry…';
      } else if (r.solved) {
        statusText = 'Solved · all 24 axes free';
      } else if (r.cube) {
        statusText = `Cube shape · all 24 axes free · ${r.moves.length} moves`;
      } else {
        statusText = `Jumbled (${r.outOfShape} pieces overhanging) · ${r.freeAxes.size}/24 axes free`;
      }
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;

      axisButtons.forEach((b, axis) => {
        const free = !r.loading && r.freeAxes.has(axis);
        b.classList.toggle('is-blocked', !free && !r.loading);
      });

      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m.name)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m.name)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
