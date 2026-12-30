import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO } from '../config';
import { AXIS_ENDS, AXIS_NAMES, VERTEX_NAMES } from '../geometry';
import { PIECE_COUNT, STICKER_COUNT } from '../pieces';
import { EXAMPLES } from '../scramble';

export type CloverOctView = 'corner' | 'face' | 'edge';
export type Step = 'half' | 'stop';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly inShape: boolean;
  readonly outOfShape: number;
  /** The discs that can turn. */
  readonly free: ReadonlySet<number>;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface PanelHandlers {
  onAxis(axis: number, alternate: boolean): void;
  onHoverAxis(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: CloverOctView): void;
  onLabels(on: boolean): void;
  onStep(step: Step): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: CloverOctView): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2 21 12 12 22 3 12Z"/><path d="M3 12l6 3 12-3"/><path d="M12 2 9 15l3 7"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

const WORDS: Readonly<Record<string, string>> = { U: 'Top', D: 'Bottom', R: 'Right', L: 'Left', F: 'Front', B: 'Back' };

function template(): string {
  const rows = VERTEX_NAMES.map((name, vertex) => {
    const btns = AXIS_ENDS.flatMap(([near, far], k) =>
      near === vertex
        ? [`<button type="button" class="mv mv--edge" data-axis="${k}" title="Disc near the ${WORDS[name].toLowerCase()} corner, on the edge to the ${WORDS[VERTEX_NAMES[far]].toLowerCase()} one">${AXIS_NAMES[k]}</button>`]
        : [],
    ).join('');
    return `<div class="edge-row edge-row--corners"><span class="edge-row__label">${WORDS[name]}</span>${btns}</div>`;
  });
  const examples = EXAMPLES.map(
    ([label, alg]) => `<button type="button" class="btn btn--ghost" data-example="${alg}">${label}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>Edge-turning · jumbling</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm edge · ${PIECE_COUNT} pieces · ${STICKER_COUNT} stickers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('Algorithms at every vertex · splitting algorithms · jumbling walk')}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <div class="seg seg--sm seg--depth" role="group" aria-label="How far a disc turns">
      <button type="button" class="is-on" data-step="half" aria-pressed="true">180°</button>
      <button type="button" data-step="stop" aria-pressed="false">Next stop</button>
    </div>
    <p class="mode-note">Every turn changes the shape and blocks some neighbours. The next stop is the next angle where
      cuts line up: 94.5°, 132.7° or 180° from solved.</p>
    <div class="edge-grid">${rows.join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click a disc to turn it clockwise, Shift-click or right-click for
      anticlockwise. Drag to rotate, pinch to zoom.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${EXAMPLES[1][1]}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">${examples}</div>
    <p class="hint hint--tight">
      A disc is named by its edge, the corner it is near first: <code>UF</code> is on the edge from U to F, near U.
      <code>UF</code> = 180°, <code>UF+</code>/<code>UF-</code> = to the next stop clockwise/anticlockwise,
      <code>UF2+</code> = to the second.
      Brackets group, <code>(…) X 3</code> repeats.
    </p>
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
      <span>Show disc names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    VeryPuzzle's Clover Octahedron with every piece cut up further. Two discs turn on each edge. The extra cuts let a
    disc stop at angles where the plain puzzle would block, so it can shape-shift and jumble. The eight star centres
    never move.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (selector: string) => [...host.querySelectorAll<HTMLButtonElement>(selector)];

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const axisButtons = all('[data-axis]');

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';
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
    axisButtons.forEach((b, axis) => b.classList.toggle('is-blocked', !!last && !last.loading && !last.free.has(axis)));
  };

  const stepButtons = all('[data-step]');
  stepButtons.forEach((b) =>
    b.addEventListener('click', () => {
      stepButtons.forEach((o) => {
        o.classList.toggle('is-on', o === b);
        o.setAttribute('aria-pressed', String(o === b));
      });
      h.onStep(b.dataset.step as Step);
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

  const setView = (view: CloverOctView) => {
    all('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  all('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as CloverOctView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    scrambleStep: scrambleBox.step,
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
        statusText = 'Solved · every disc free';
      } else if (r.inShape) {
        statusText = `Octahedron · every disc free`;
      } else {
        statusText = `Shape-shifted (${r.outOfShape} pieces out) · ${r.free.size}/24 discs free`;
      }
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;

      paintAxisButtons();
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.show(r.scramble);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m.name)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m.name)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
