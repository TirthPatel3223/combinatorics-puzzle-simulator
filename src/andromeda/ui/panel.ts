import { DAVID_PITCHER, DISCLAIMER_HTML, LANLAN } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { AXIS_COUNT, AXIS_NAMES } from '../geometry';
import type { StopChoice } from './keyboard';

export type AndromedaView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cube: boolean;
  /** Pieces not in a cube-shaped place. */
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
  /** Returns why the algorithm could not run, or null. */
  onAlgorithm(text: string): string | null;
  onView(view: AndromedaView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  setStop(choice: StopChoice): void;
  setView(view: AndromedaView): void;
  flash(message: string): void;
}

const STOP_NOTES: Record<StopChoice, string> = {
  '1': 'Stop 1: the first place where two or more neighbouring axes line up (65° on a solved cube).',
  '2': 'Stop 2: the second such place (130° on a solved cube).',
  '3': 'Stop 3: the third such place (164° on a solved cube).',
  star: 'The in-between stop (99° on a solved cube), where only one neighbour lines up. Written ✱.',
};

/** PeteTheGeek196's three-piece cycle and two-piece twist, from the "Andromeda Cube Companion" video. */
const THREE_CYCLE = "(Ufl' Ful Ufl Ful') Ufr (Ful Ufl' Ful' Ufl) Ufr'";
const TWIST = "[Ufl' Ful Ufl Ful'] X 2 Ufr [Ful Ufl' Ful' Ufl] X 2 Ufr'";

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′').replace(/\*/g, '✱');

function template(): string {
  const stopButtons = (['1', '2', '3', 'star'] as const)
    .map((s) => {
      const title = s === 'star' ? 'In-between stop (key 4)' : `Stop ${s} (key ${s})`;
      return `<button type="button" data-stop="${s}" title="${title}">${s === 'star' ? '✱' : s}</button>`;
    })
    .join('');
  // Four axes on each face, in the order of AXIS_NAMES.
  const rows: string[] = [];
  for (let i = 0; i < AXIS_COUNT; i += 4) {
    const buttons = AXIS_NAMES.slice(i, i + 4)
      .map((name, k) => `<button type="button" class="mv mv--edge" data-axis="${i + k}">${name}</button>`)
      .join('');
    rows.push(`<div class="edge-row"><span class="edge-row__label">${AXIS_NAMES[i][0]} face</span>${buttons}</div>`);
  }

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${LANLAN} · design by ${DAVID_PITCHER}</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.movingPieces} moving pieces · ${PUZZLE_INFO.axes} turning axes</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn to stop</h2>
      <div class="seg seg--sm" role="group" aria-label="Stop">${stopButtons}</div>
    </div>
    <p class="mode-note" data-ref="stopNote"></p>
    <div class="edge-grid">${rows.join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a piece to turn the axis under
      the pointer; Shift-click or right-click turns the other way. Keys <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>
      <kbd>4</kbd> choose the stop.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">cycles, then jumbling</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="Ufr Ful2' (Fur Ufr')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      <button type="button" class="btn btn--ghost" data-example="${THREE_CYCLE}">3-cycle</button>
      <button type="button" class="btn btn--ghost" data-example="${TWIST}">Twist two pieces</button>
    </div>
    <p class="hint hint--tight">
      An axis is a face and a corner of that face (<code>Ufr</code> = Up face, front right).
      <code>Ufr</code> turns clockwise to stop 1, <code>Ufr2'</code> anticlockwise to stop 2,
      <code>Ufr*</code> to the in-between stop. Brackets group, <code>(…)2</code> repeats. The two examples
      are PeteTheGeek196's. On a solved cube the first cycles a corner and two two-colour wedge pieces and
      the second twists two such wedges; all 24 axes stay free.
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
    24 axes, laid out like the faces of a pentagonal icositetrahedron, each cut by a sphere that carries a
    five-sided cap of 10 pieces. The puzzle only jumbles: a turn leaves it out of cube shape until later turns
    bring it back, and an axis is blocked whenever a piece lies across its cut.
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

  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  host
    .querySelectorAll<HTMLButtonElement>('[data-action]')
    .forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

  /** Run what is typed; the text stays in the box if it could not run. */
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

  const setView = (view: AndromedaView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as AndromedaView)));
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  setStop('1');
  setView('corner');

  const describe = (r: PanelReport): string => {
    if (r.loading) return 'Building the pieces…';
    if (r.solved) return 'Solved ✓ · all 24 axes free';
    const shape = r.cube ? 'Cube shape ✓' : `Jumbled · ${r.outOfShape} pieces out of shape`;
    return `${shape} · ${r.freeAxes.size} of 24 axes free`;
  };

  return {
    setStop,
    setView,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-alert');
        statusEl.textContent = statusText;
      }, 2200);
    },
    update(r: PanelReport) {
      statusText = describe(r);
      statusEl.classList.toggle('is-good', !r.loading && (r.solved || r.cube));
      if (!statusEl.classList.contains('is-alert')) statusEl.textContent = statusText;

      axisButtons.forEach((b, axis) => {
        const blocked = !r.freeAxes.has(axis);
        b.classList.toggle('is-blocked', blocked);
        b.title = blocked ? `${AXIS_NAMES[axis]} is blocked` : `Turn ${AXIS_NAMES[axis]}`;
      });

      count.textContent = String(r.moves.length);
      const chip = (name: string, redo: boolean) => {
        const el = document.createElement('span');
        el.className = redo ? 'chip chip--redo' : 'chip';
        el.textContent = pretty(name);
        return el;
      };
      history.replaceChildren(...r.moves.map((m) => chip(m.name, false)), ...r.redoable.map((m) => chip(m.name, true)));
      if (r.moves.length + r.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn an axis, or type an algorithm above.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);
    },
  };
}
