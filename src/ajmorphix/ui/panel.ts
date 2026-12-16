import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { PIECES } from '../pieces';
import { AXIS_NAMES } from '../geometry';
import { EXAMPLE_SEQUENCES } from '../scramble';
import type { LayerMode, TurnMode } from './keyboard';

const STICKERS = PIECES.reduce((n, p) => n + p.colors.length, 0);

export type AjMorphixView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cube: boolean;
  readonly outOfShape: number;
  /** Free cuts: indices 0–11 are the outer layer, 12–23 the wide turns. */
  readonly freeCuts: ReadonlySet<number>;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface PanelHandlers {
  onMode(mode: TurnMode): void;
  onLayer(layer: LayerMode): void;
  onAxis(axis: number, alternate: boolean): void;
  onHoverAxis(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: AjMorphixView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  setMode(mode: TurnMode): void;
  setLayer(layer: LayerMode): void;
  setView(view: AjMorphixView): void;
  flash(message: string): void;
}

const MODE_NOTES: Record<TurnMode, string> = {
  half: '180° turns swing the turned part through the body: pieces stick out where the shape no longer fits.',
  jumble: 'Jumble turns go to the next stop (70.5°, then 109.5°). Shift or right-click goes anticlockwise.',
};

const LAYER_NOTES: Record<LayerMode, string> = {
  outer: 'Outer: the shallow cut around the edge. Clicking deeper pieces turns wide.',
  wide: 'Wide: both layers of the edge together.',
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

const EXAMPLES: ReadonlyArray<readonly [string, string]> = [
  ['Outer turn', EXAMPLE_SEQUENCES[0]],
  ['Inner ring', EXAMPLE_SEQUENCES[1]],
  ['Inner layer only', 'UFw UF'],
];

function template(): string {
  const groups: ReadonlyArray<readonly [string, number, number]> = [
    ['Top', 0, 4],
    ['Middle', 4, 8],
    ['Bottom', 8, 12],
  ];
  const rows = groups.map(([label, start, end]) => {
    const btns = AXIS_NAMES.slice(start, end)
      .map((name, k) => `<button type="button" class="mv mv--edge" data-axis="${start + k}">${name}</button>`)
      .join('');
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${btns}</div>`;
  });
  const examples = EXAMPLES.map(
    ([label, alg]) => `<button type="button" class="btn btn--ghost" data-example="${alg}">${label}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>AJ · Clover edge turner</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.designer} · ${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.axes} edges, ${PUZZLE_INFO.layers} layers each · ${STICKERS} stickers</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <div class="seg-row">
      <div class="seg seg--sm" role="group" aria-label="Layer">
        <button type="button" data-layer="outer" title="Outer layer of the edge (W)">Outer</button>
        <button type="button" data-layer="wide" title="Both layers of the edge (W)">Wide</button>
      </div>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">
        <button type="button" data-mode="half" title="180° flips">180°</button>
        <button type="button" data-mode="jumble" title="Next jumble stop (J)">Jumble</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">${rows.join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Click a piece to turn the highlighted edge; drag to rotate, pinch to zoom.
      <kbd>W</kbd> toggles Outer / Wide, <kbd>J</kbd> toggles 180° / Jumble.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">180° mix · jumble swaps · shape shift</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${EXAMPLE_SEQUENCES[2]}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">${examples}</div>
    <p class="hint hint--tight">
      <code>UF</code> = outer 180°, <code>UFw</code> = wide 180°. <code>UF+</code>/<code>UF-</code> = jumble
      clockwise/anticlockwise, <code>UF2+</code> = second stop. Brackets group, <code>(…) X 3</code> repeats.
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
      <span>Show all edge names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    A rounded tetrahedron with the Clover-cube mechanism: each of the 12 cube-edge axes has a shallow
    and a deep spherical cut, and the unbandaged pieces give every face a triquetra of petals and
    lenses. 180° and jumbling turns carry pieces out of the tetrahedron, so the shape shifts.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (selector: string) => [...host.querySelectorAll<HTMLButtonElement>(selector)];

  const statusEl = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const axisButtons = all('[data-axis]');

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';
  let mode: TurnMode = 'half';
  let layer: LayerMode = 'outer';
  let last: PanelReport | null = null;

  axisButtons.forEach((b, axis) => {
    b.addEventListener('click', (e) => h.onAxis(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxis(axis, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverAxis(axis));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverAxis(null));
  });

  const paintAxisButtons = () => {
    axisButtons.forEach((b, axis) => {
      const cut = layer === 'wide' ? axis + AXIS_NAMES.length : axis;
      b.classList.toggle('is-blocked', !!last && !last.loading && !last.freeCuts.has(cut));
      b.textContent = layer === 'wide' ? `${AXIS_NAMES[axis]}w` : AXIS_NAMES[axis];
    });
  };

  const note = () => {
    modeNote.textContent = `${LAYER_NOTES[layer]} ${MODE_NOTES[mode]}`;
  };
  const setMode = (next: TurnMode) => {
    mode = next;
    all('[data-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === next));
    note();
  };
  const setLayer = (next: LayerMode) => {
    layer = next;
    all('[data-layer]').forEach((b) => b.classList.toggle('is-on', b.dataset.layer === next));
    note();
    paintAxisButtons();
  };
  all('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      setMode(b.dataset.mode as TurnMode);
      h.onMode(mode);
    }),
  );
  all('[data-layer]').forEach((b) =>
    b.addEventListener('click', () => {
      setLayer(b.dataset.layer as LayerMode);
      h.onLayer(layer);
    }),
  );

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  all('[data-action]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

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
  all('[data-example]').forEach((b) => b.addEventListener('click', () => run(b.dataset.example!)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: AjMorphixView) => {
    all('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  all('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as AjMorphixView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    setMode,
    setLayer,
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
      last = r;
      if (r.loading) {
        statusText = 'Building rounded 3D geometry…';
      } else if (r.solved) {
        statusText = 'Solved · every layer free';
      } else if (r.cube) {
        statusText = `Tetrahedron shape · every layer free · ${r.moves.length} ${r.moves.length === 1 ? 'move' : 'moves'}`;
      } else {
        statusText = `Shape-shifted (${r.outOfShape} pieces out) · ${r.freeCuts.size}/24 layers free`;
      }
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;

      paintAxisButtons();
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
