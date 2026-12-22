import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO, SCRAMBLE } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECE_COUNT, STICKER_COUNT } from '../pieces';

export type SunminxView = 'corner' | 'face' | 'edge';
/** Tenths of a turn a button or click makes: 36° or 72°. */
export type Step = 1 | 2;

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly dodecahedron: boolean;
  readonly blocked: readonly number[];
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The lines of the current scramble, or null. */
  readonly scramble: string | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

export interface PanelHandlers {
  onTurn(face: number, direction: 1 | -1): void;
  onHover(face: number | null): void;
  onStep(step: Step): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: SunminxView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  /** Show a message in the status line until the next update. */
  note(text: string): void;
  setStep(step: Step): void;
  setView(view: SunminxView): void;
}

/** What each example does is checked in tests/sunminx/engine.test.ts. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Sexy move', text: "R U R' U'" },
  { name: 'Jumble', text: 'R+ U R-' },
  { name: 'Jumbled commutator', text: "[F+ U' F-, R]" },
  { name: 'Block', text: 'R+ U+' },
];

/** The most moves listed in the Moves card. */
const LISTED = 400;

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  puzzle: svg('<path d="M12 2.6 21 9.2l-3.4 10.6H6.4L3 9.2Z"/><path d="M12 7c.3 3 2 4.7 5 5-3 .3-4.700 2-5 5-.3-3-2-4.7-5-5 3-.3 4.700-2 5-5Z"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′').replace(/-/g, '−');

/** Faces in the order of the buttons: top and the ring around it, then bottom and the ring around it. */
const ROWS: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10, 11],
];

function template(): string {
  const row = (label: string, faces: readonly number[], d: 1 | -1) => {
    const buttons = faces
      .map((f) => {
        const turn = d > 0 ? 'clockwise' : 'counter-clockwise';
        return `<button type="button" class="mv mv--slice" data-face="${f}" data-d="${d}" aria-label="${FACE_NAMES[f]} ${turn}">${FACE_NAMES[f]}${d < 0 ? '′' : ''}</button>`;
      })
      .join('');
    return `<div class="edge-row edge-row--faces"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>face-turning · jumbling</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · 36° turns</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a face</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">
        <button type="button" data-step="1" title="Half a fifth: the jumbling turn">36°</button>
        <button type="button" class="is-on" data-step="2" title="A fifth of a revolution">72°</button>
      </div>
    </div>
    <div class="edge-grid">
      ${row('Top ↻', ROWS[0], 1)}
      ${row('Top ↺', ROWS[0], -1)}
      ${row('Bot ↻', ROWS[1], 1)}
      ${row('Bot ↺', ROWS[1], -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Click a sticker to turn its face clockwise; Shift-click or right-click turns it back.
      <kbd>M</kbd> switches between 36° and 72°. Drag or two-finger swipe to rotate the view, pinch to
      zoom. Keys <kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd>, <kbd>-</kbd>, <kbd>=</kbd> turn the faces in
      the order of the buttons (Shift reverses).</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">${SCRAMBLE.moves} turns</span></div>
    <code class="scramble__text scramble__text--long scramble__text--lines" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight">Played from solved, so these turns alone make this position. Each
      36° turn is followed by turns of its neighbours, so the shape changes.</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="R+ U R- (F U')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">Faces are <code>U F R BR BL L D DR DBR B DBL DL</code>, clockwise seen
      from outside: <code>R</code> is 72°, <code>R+</code> 36°, <code>R3+</code> 108°, <code>R2</code>
      144°, <code>R5+</code> 180°. <code>R'</code>, <code>R-</code>, <code>R3-</code>, <code>R2'</code>
      turn back. <code>(…)2</code> repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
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
      <span>Show all face names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    mf8's Sunminx (${PUZZLE_INFO.year}, designed by ${PUZZLE_INFO.designer}): a dodecahedron whose faces turn in
    36° steps on curved cuts. A 36° turn lets neighbouring faces reach new pieces and changes the
    shape; a face is blocked while a piece lies across its cut.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = <T extends HTMLElement>(selector: string) => [...host.querySelectorAll<T>(selector)];

  const statusEl = ref('status');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const faceButtons = all<HTMLButtonElement>('[data-face]');

  for (const b of faceButtons) {
    const face = Number(b.dataset.face);
    const d = Number(b.dataset.d) as 1 | -1;
    b.addEventListener('click', () => h.onTurn(face, d));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover(face));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  }

  const setStep = (step: Step) => {
    for (const b of all('[data-step]')) b.classList.toggle('is-on', Number(b.dataset.step) === step);
  };
  for (const b of all('[data-step]')) {
    b.addEventListener('click', () => {
      const step = Number(b.dataset.step) as Step;
      setStep(step);
      h.onStep(step);
    });
  }

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  for (const b of all('[data-action]')) b.addEventListener('click', () => actions[b.dataset.action!]());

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
  for (const b of all('[data-example]')) b.addEventListener('click', () => run(EXAMPLES[Number(b.dataset.example)].text));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: SunminxView) => {
    for (const b of all('[data-view]')) b.classList.toggle('is-on', b.dataset.view === view);
  };
  for (const b of all('[data-view]')) b.addEventListener('click', () => h.onView(b.dataset.view as SunminxView));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… turn ${done} of ${total}`;
  };

  return {
    setView,
    setStep,
    progress,
    note(text) {
      statusEl.textContent = text;
    },
    update(r: PanelReport) {
      const shape = r.dodecahedron ? '' : ' · shape-shifted';
      const blocked = r.blocked.length ? ` · ${r.blocked.length} faces blocked` : '';
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : `Scrambled · ${r.wrongStickers} of ${STICKER_COUNT} stickers off their face${shape}${blocked}`;
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);
      for (const b of faceButtons) {
        const off = r.blocked.includes(Number(b.dataset.face));
        b.classList.toggle('is-blocked', off);
        b.title = off ? 'Blocked: a piece lies across this face’s cut' : '';
      }
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);

      count.textContent = String(r.moves.length);
      const done = r.moves.slice(-LISTED).map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.slice(0, LISTED).map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
