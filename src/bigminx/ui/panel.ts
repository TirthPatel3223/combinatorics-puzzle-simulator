import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { FACE_NAMES, type Move } from '../../petaminx/geometry';
import type { Part } from '../../petaminx/pick';
import type { BigminxModel } from '../model';
import { scrambleLength } from '../scramble';

export type BigminxView = 'corner' | 'face' | 'edge';

const ORDINAL = ['', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The lines of the current scramble, or null. */
  readonly scramble: readonly string[] | null;
  /** How far the scramble has played, or null when it is not playing. */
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
  onView(view: BigminxView): void;
  onLayer(layer: number): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  setView(view: BigminxView): void;
  setLayer(layer: number): void;
}

/** What each example does is checked in tests/bigminx.test.ts. */
export const examples = (cuts: number): readonly { readonly name: string; readonly text: string }[] => [
  { name: 'Sexy move', text: "R U R' U'" },
  { name: 'Sexy ×6', text: "(R U R' U')6" },
  { name: 'Commutator', text: '[R, U]' },
  { name: 'Slice commutator', text: '[2R, U]' },
  { name: 'Deepest slice', text: `[${cuts}R, U]` },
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

/** Faces in the order of the buttons: top and the ring around it, then bottom and the ring around it. */
const ROWS: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10, 11],
];

const faceLabel = (f: number, k: number, layer: number): string => `${layer ? layer + 1 : ''}${FACE_NAMES[f]}${k < 0 ? '′' : ''}`;
const faceAria = (f: number, k: number, layer: number): string => `${layer ? `${ORDINAL[layer]} layer of ` : ''}${FACE_NAMES[f]} ${k > 0 ? 'clockwise' : 'counter-clockwise'}`;

function template(model: BigminxModel): string {
  const { spec } = model;
  const n = spec.cuts.length;
  const row = (label: string, faces: readonly number[], k: 1 | -1) => {
    const buttons = faces
      .map((f) => `<button type="button" class="mv mv--slice" data-face="${f}" data-k="${k}" aria-label="${faceAria(f, k, 0)}">${faceLabel(f, k, 0)}</button>`)
      .join('');
    return `<div class="edge-row edge-row--faces"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };
  const size = `edge ${spec.edgeNote ? `${spec.edgeNote} ` : ''}${spec.edgeMm} mm`;
  const view = /* html */ `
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
    ${n ? '<label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>' : ''}
  </section>

  <footer class="about">${spec.about}</footer>
  ${DISCLAIMER_HTML}`;
  const header = (facts: string) => /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>${spec.maker} · ${spec.year}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${facts}</p>
  </header>`;
  if (!n) return /* html */ `${header(`${size} · 1 piece · 12 stickers`)}
  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <p class="status" data-ref="status" role="status">Always solved</p>
    <p class="hint">There is nothing to turn: the puzzle is one solid piece, so it cannot be scrambled. Drag or two-finger swipe to look at it from any side, pinch to zoom.</p>
  </section>
  ${view}`;

  return /* html */ `${header(`${size} · ${model.pieces.length} pieces · ${spec.layers} layers · 12 faces, fifth turns`)}

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(`${scrambleLength(n)} turns`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    <div class="seg seg--layers seg--many" role="group" aria-label="Layer to turn">
      ${Array.from({ length: n }, (_, i) => `<button type="button"${i ? '' : ' class="is-on"'} data-layer="${i}" title="${i ? `${i + 1}R: the ${ORDINAL[i]} layer alone` : 'R: the outer layer'}">${i ? i + 1 : 'Face'}</button>`).join('')}
    </div>
    <div class="edge-grid">
      ${row('Top ↻', ROWS[0], 1)}
      ${row('Top ↺', ROWS[0], -1)}
      ${row('Bot ↻', ROWS[1], 1)}
      ${row('Bot ↺', ROWS[1], -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Pick a layer, then click a tile to turn that layer of its face a fifth clockwise; Shift-click or
      right-click turns it back. Drag or two-finger swipe to rotate the view, pinch to zoom. Keys <kbd>1</kbd>–<kbd>9</kbd>,
      <kbd>0</kbd>, <kbd>-</kbd>, <kbd>=</kbd> turn the faces in the order of the buttons (Shift reverses), <kbd>[</kbd> and
      <kbd>]</kbd> change the layer.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="R U 3R' U' (BR L')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${examples(n).map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">Faces are <code>U F R BR BL L D DR DBR B DBL DL</code>, each turning a fifth
      clockwise seen from outside; <code>'</code> turns it back and <code>2</code> turns two fifths. <code>2R</code> to
      <code>${n}R</code> are the slices below the face, <code>${n + 1}R</code> the thick middle layer. Write <code>B R</code> with a space for
      the faces B and R. <code>(…)2</code> repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
  </section>

${view}
`;
}

export function createPanel(host: HTMLElement, model: BigminxModel, h: PanelHandlers): Panel {
  host.innerHTML = template(model);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const setView = (view: BigminxView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as BigminxView)));
  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  if (!model.spec.cuts.length) return { setView, setLayer: () => {}, progress: () => {}, update: () => {} };

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let layer = 0;
  const faceButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-face]')];
  faceButtons.forEach((b) => {
    const face = Number(b.dataset.face);
    const k = Number(b.dataset.k);
    b.addEventListener('click', () => h.onTurn({ face, k, layer }));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover({ face }));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });

  const setLayer = (l: number) => {
    layer = l;
    host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.layer) === l));
    for (const b of faceButtons) {
      const f = Number(b.dataset.face);
      const k = Number(b.dataset.k);
      b.textContent = faceLabel(f, k, l);
      b.setAttribute('aria-label', faceAria(f, k, l));
    }
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-layer]')
    .forEach((b) => b.addEventListener('click', () => h.onLayer(Number(b.dataset.layer))));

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
    .forEach((b) => b.addEventListener('click', () => run(examples(model.spec.cuts.length)[Number(b.dataset.example)].text)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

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
          : `Scrambled · ${r.wrongStickers} of ${model.stickers} tiles off their face`;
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
