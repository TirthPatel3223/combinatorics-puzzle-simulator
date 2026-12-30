import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO, TIMING } from '../config';
import { FACE_NAMES, type Move, type Part } from '../geometry';
import { partName } from '../notation';
import { LAYER_RANGE, type LayerMode } from '../pick';
import { STICKER_COUNT, SURFACE_PIECE_COUNT } from '../pieces';
import { MOVES_PER_LINE } from '../scramble';

export type MasterFtoView = 'corner' | 'face' | 'edge';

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
  onView(view: MasterFtoView): void;
  onLayer(mode: LayerMode): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  progress(done: number, total: number): void;
  setView(view: MasterFtoView): void;
  setLayer(mode: LayerMode): void;
}

/** What each example does is checked in tests/masterfto/engine.test.ts. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Sledgehammer', text: "R' L R L'" },
  { name: 'Corner 3-cycle', text: "(R' L R L')2" },
  { name: 'Wide mid-cycle', text: '[Uw, Fw]' },
  { name: 'Slice commutator', text: '[2U, R]' },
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

/** Front four faces (U, F, R, L), then back four faces (B, D, BR, BL). */
const ROWS: readonly (readonly number[])[] = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
];

const faceLabel = (f: number, k: 1 | -1, mode: LayerMode): string =>
  `${partName({ face: f, ...LAYER_RANGE[mode] })}${k < 0 ? '′' : ''}`;

const faceAria = (f: number, k: 1 | -1, mode: LayerMode): string => {
  const depth = mode === 'wide' ? 'wide ' : mode === 'slice' ? 'inner slice ' : '';
  return `${depth}${FACE_NAMES[f]} ${k > 0 ? 'clockwise' : 'counter-clockwise'}`;
};

function template(): string {
  const row = (label: string, faces: readonly number[], k: 1 | -1) => {
    const buttons = faces
      .map(
        (f) =>
          `<button type="button" class="mv mv--slice" data-face="${f}" data-k="${k}" aria-label="${faceAria(f, k, 'face')}">${faceLabel(f, k, 'face')}</button>`,
      )
      .join('');
    return `<div class="edge-row edge-row--corners"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>face-turning</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${SURFACE_PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · 8 faces, 4 layers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(`${TIMING.scrambleLines * MOVES_PER_LINE} turns`, `Random outer face (<code>U</code>–<code>BL</code>) and wide (<code>Uw</code>–<code>Lw</code>) turns from solved.`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    <div class="seg seg--layers" role="group" aria-label="Layer to turn">
      <button type="button" class="is-on" data-layer="face" title="U: outer face layer">Face</button>
      <button type="button" data-layer="wide" title="Uw: two outer layers (half puzzle)">Wide</button>
      <button type="button" data-layer="slice" title="2U: inner slice alone">Slice</button>
    </div>
    <div class="edge-grid">
      ${row('Front ↻', ROWS[0], 1)}
      ${row('Front ↺', ROWS[0], -1)}
      ${row('Back ↻', ROWS[1], 1)}
      ${row('Back ↺', ROWS[1], -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Pick Face, Wide or Slice, then click a sticker to turn that face a third clockwise;
      Shift-click or right-click turns it back. Drag or two-finger swipe to rotate the view, pinch to zoom.
      Keys <kbd>1</kbd>–<kbd>8</kbd> (<kbd>U</kbd> <kbd>F</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>B</kbd>
      <kbd>D</kbd> too; Shift reverses) turn faces; <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> switch Face, Wide, Slice.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="Rw' L Rw L' [2U, R]" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight"><code>U F R L B D BR BL</code> turn one outer layer a third clockwise;
      <code>'</code> (or <code>2</code>) turns back. <code>Uw</code>/<code>u</code> turns two layers,
      <code>2U</code> the second slice. <code>(…)2</code> repeats, <code>[X, Y]</code> is X Y X′ Y′.</p>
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
    The Master Face-Turning Octahedron (mf8 Master FTO, designed by Tom van der Zanden): eight faces cut
    four layers deep into 16 triangles each — 6 corners, 24 split edges, and 56 centre triangles across
    tip, wing and middle orbits. Every move is a third turn and nothing ever blocks.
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

  let mode: LayerMode = 'face';
  const faceButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-face]')];
  faceButtons.forEach((b) => {
    const face = Number(b.dataset.face);
    const k = Number(b.dataset.k) as 1 | -1;
    b.addEventListener('click', () => h.onTurn({ face, ...LAYER_RANGE[mode], k }));
    for (const type of ['pointerenter', 'focus'] as const) {
      b.addEventListener(type, () => h.onHover({ face, ...LAYER_RANGE[mode] }));
    }
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });

  const setLayer = (m: LayerMode) => {
    mode = m;
    host
      .querySelectorAll<HTMLButtonElement>('[data-layer]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.layer === m));
    for (const b of faceButtons) {
      const f = Number(b.dataset.face);
      const k = Number(b.dataset.k) as 1 | -1;
      b.textContent = faceLabel(f, k, m);
      b.setAttribute('aria-label', faceAria(f, k, m));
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

  const setView = (view: MasterFtoView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as MasterFtoView)));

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
