import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { CORNERS } from '../geometry';
import type { ClickMode } from '../render/picking';

export type DreidelView = 'corner' | 'face' | 'edge';
export type CornerAngle = 60 | 120 | 180;

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cube: boolean;
  readonly outOfShape: number;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface PanelHandlers {
  onMode(mode: ClickMode): void;
  onAngle(angle: CornerAngle): void;
  onTurn(turn: string, alternate: boolean): void;
  onHoverTurn(turn: string | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: DreidelView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  setMode(mode: ClickMode): void;
  setAngle(angle: CornerAngle): void;
  setView(view: DreidelView): void;
  flash(message: string): void;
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

const pretty = (move: string) => move.replace(/'/g, '′');

const SOURCE = creditLink('LimCube', 'https://www.thecubicle.com/products/fangshi-limcube-3x3-dreidel');

const EXAMPLES: ReadonlyArray<readonly [string, string]> = [
  ['Twist all corners 60°', 'ufr ufl ubr ubl dfr dfl dbr dbl'],
  ['Shape-shift', 'ufr ufl ubr ubl dfr dfl dbr dbl F B'],
  ['R U R′ U′ ×6', "(R U R' U')6"],
  ['Corners 120°', 'ufr2 dbl2'],
];

const faceBtn = (t: string) => `<button type="button" class="mv mv--face" data-turn="${t}" title="${t}">${t}</button>`;
const cornerBtn = (c: (typeof CORNERS)[number]) =>
  `<button type="button" class="mv mv--edge" data-turn="${c.turn}" title="${c.name} corner">${c.name}</button>`;
const cornerRow = (label: string, cs: readonly (typeof CORNERS)[number][]) =>
  `<div class="edge-row"><span class="edge-row__label">${label}</span>${cs.map(cornerBtn).join('')}</div>`;

function template(): string {
  const examples = EXAMPLES.map(
    ([label, alg]) => `<button type="button" class="btn btn--ghost" data-example="${alg}">${label}</button>`,
  ).join('');
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${SOURCE} · face and corner turning</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.designer} · ${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.pieces} pieces · ${PUZZLE_INFO.stickers} stickers (${PUZZLE_INFO.stickersPerFace} per face)</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Click mode">
        <button type="button" data-mode="face" title="Clicking turns a face (C)">Face</button>
        <button type="button" data-mode="corner" title="Clicking turns a corner (C)">Corner</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${['U', 'D', 'L', 'R', 'F', 'B'].map(faceBtn).join('')}</div>
    <div class="face-grid face-grid--4" style="margin-top:8px">${['M', 'E', 'S'].map(faceBtn).join('')}</div>
    <div class="seg-row" style="margin:12px 0 8px">
      <div class="seg seg--sm" role="group" aria-label="Corner turn angle">
        <button type="button" data-angle="60" title="60° corner turns (shape-shifting)">60°</button>
        <button type="button" data-angle="120" title="120° corner turns (keep the shape)">120°</button>
        <button type="button" data-angle="180" title="180° corner turns (shape-shifting)">180°</button>
      </div>
    </div>
    <div class="edge-grid">
      ${cornerRow('Top', CORNERS.slice(0, 4))}
      ${cornerRow('Bottom', CORNERS.slice(4, 8))}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Click a piece to turn its face or, in Corner mode, its corner; Shift-click or right-click
      turns the other way. Drag to rotate, pinch to zoom. Keys: <kbd>U</kbd> <kbd>D</kbd> <kbd>L</kbd> <kbd>R</kbd>
      <kbd>F</kbd> <kbd>B</kbd> <kbd>M</kbd> <kbd>E</kbd> <kbd>S</kbd>, <kbd>1</kbd>–<kbd>8</kbd> for corners, <kbd>C</kbd> switches the click mode.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">face and 120° turns · then 60° shape shift</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="ufr ufl F B' ufr'" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">${examples}</div>
    <p class="hint hint--tight">
      <code>R</code> <code>L</code> <code>U</code> <code>D</code> <code>F</code> <code>B</code> and the slices
      <code>M</code> <code>E</code> <code>S</code> turn clockwise (<code>R′</code> back, <code>R2</code> half).
      Lowercase <code>ufr</code> is a corner turn of 60° (<code>ufr2</code> 120°, <code>ufr3</code> 180°).
      Brackets group, <code>(…)3</code> repeats, <code>[A, B]</code> is a commutator.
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
      <span>Show all face and corner names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    A 3x3x3 with a corner turn on every corner. Each corner turns inside a cone, in steps of 60°; a 120° step
    keeps the cube, a 60° step pushes the corner's pieces out of line so that the next face turn shape-shifts it.
    Turning is never blocked: cutting a face layer or a corner cone only ever moves whole pieces.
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

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  for (const b of all('[data-turn]')) {
    const turn = b.dataset.turn!;
    b.addEventListener('click', (e) => h.onTurn(turn, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurn(turn, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverTurn(turn));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverTurn(null));
  }

  const note = (mode: ClickMode) => {
    modeNote.textContent =
      mode === 'face'
        ? 'Click a piece to turn the face it is on. Slices turn from the M, E, S buttons.'
        : 'Click a piece to turn the corner it is in: the corner and the pieces of its cone turn together.';
  };
  const setMode = (mode: ClickMode) => {
    all('[data-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
    note(mode);
  };
  all('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      setMode(b.dataset.mode as ClickMode);
      h.onMode(b.dataset.mode as ClickMode);
    }),
  );
  const setAngle = (angle: CornerAngle) => {
    all('[data-angle]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.angle) === angle));
  };
  all('[data-angle]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = Number(b.dataset.angle) as CornerAngle;
      setAngle(a);
      h.onAngle(a);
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

  const setView = (view: DreidelView) => {
    all('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  all('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as DreidelView)));
  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    setMode,
    setAngle,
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
      if (r.loading) statusText = 'Building rounded 3D geometry…';
      else if (r.solved) statusText = 'Solved · every turn free';
      else if (r.cube) statusText = `Cube shape · ${r.moves.length} ${r.moves.length === 1 ? 'move' : 'moves'}`;
      else statusText = `Shape-shifted · ${r.outOfShape} pieces out of line`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;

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
