import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO, TIMING } from '../config';
import { FACE_NAMES, MASK, type Move } from '../geometry';
import type { Part } from '../pick';
import { PIECE_COUNT, STICKER_COUNT } from '../pieces';
import { MOVES_PER_LINE } from '../scramble';

export type GigaminxView = 'corner' | 'face' | 'edge';

/** Which layers the face buttons, clicks and keys turn. */
export type LayerMode = 'face' | 'slice' | 'wide';
export const LAYER_MASK: Readonly<Record<LayerMode, number>> = { face: MASK.face, slice: MASK.slice, wide: MASK.wide };

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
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
  onTurn(move: Move): void;
  onHover(part: Part | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: GigaminxView): void;
  onLayer(mode: LayerMode): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  setView(view: GigaminxView): void;
  setLayer(mode: LayerMode): void;
}

/** What each example does is checked in tests/gigaminx/engine.test.ts. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Sexy move', text: "R U R' U'" },
  { name: 'Wide sexy ×6', text: "(r u r' u')6" },
  { name: 'Slice commutator', text: "[2R, U]" },
  { name: 'csTimer line', text: "R++ d-- r+ D++ R-- d+ r++ D- R+ d++ y2'" },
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

const PREFIX: Readonly<Record<LayerMode, (name: string) => string>> = {
  face: (n) => n,
  slice: (n) => `2${n}`,
  wide: (n) => n.toLowerCase(),
};

function faceLabel(f: number, k: 1 | -1, mode: LayerMode): string {
  return PREFIX[mode](FACE_NAMES[f]) + (k < 0 ? '′' : '');
}

function template(): string {
  const row = (label: string, faces: readonly number[], k: 1 | -1) => {
    const buttons = faces
      .map(
        (f) =>
          `<button type="button" class="mv mv--slice" data-face="${f}" data-k="${k}">${faceLabel(f, k, 'face')}</button>`,
      )
      .join('');
    return `<div class="edge-row edge-row--faces"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };
  const whole = (label: string, moves: readonly string[], what: (m: string) => string) =>
    `<div class="edge-row"><span class="edge-row__label">${label}</span>${moves
      .map((m) => `<button type="button" class="mv mv--slice" data-seq="${m}" aria-label="${m}: ${what(m)}">${m.replace(/'/g, '′')}</button>`)
      .join('')}</div>`;
  const poch = (m: string) =>
    `hold ${m[0] === 'R' || m[0] === 'r' ? 'L' : 'U'}'s ${m[0] === m[0].toLowerCase() ? 'two outer layers' : 'outer layer'}, turn the rest ${m.includes('+') ? 'clockwise' : 'counter-clockwise'} two fifths`;

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.puzzle}<span>face-turning</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · 12 faces, 5 layers each</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    <div class="seg seg--layers" role="group" aria-label="Layers to turn">
      <button type="button" class="is-on" data-layer="face" title="R: the outer layer">Face</button>
      <button type="button" data-layer="slice" title="2R: the second layer alone">Slice</button>
      <button type="button" data-layer="wide" title="r: the outer two layers">Wide</button>
    </div>
    <div class="edge-grid">
      ${row('Top ↻', ROWS[0], 1)}
      ${row('Top ↺', ROWS[0], -1)}
      ${row('Bot ↻', ROWS[1], 1)}
      ${row('Bot ↺', ROWS[1], -1)}
      ${whole('Hold L', ['R++', 'R--', 'r++', 'r--'], poch)}
      ${whole('Hold U', ['D++', 'D--', 'd++', 'd--'], poch)}
      ${whole('Whole', ['y', "y'", 'y2', "y2'"], () => 'turn the whole puzzle like U')}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Pick Face, Slice or Wide, then click a sticker to turn that face's layers a fifth
      clockwise; Shift-click or right-click turns them back. Drag or two-finger swipe to rotate the view,
      pinch to zoom. Keys <kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd>, <kbd>-</kbd>, <kbd>=</kbd> turn the faces
      in the order of the buttons (Shift reverses), <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> pick Face, Slice,
      Wide. <code>R++</code> holds <code>L</code>'s outer layer and turns the rest two fifths;
      <code>r++</code> holds its two outer layers.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">csTimer · ${TIMING.scrambleLines} lines</span></div>
    <code class="scramble__text scramble__text--long scramble__text--lines" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight">csTimer's Gigaminx format: ${TIMING.scrambleLines} lines of ${MOVES_PER_LINE}
      turns, <code>R</code> or <code>r</code> then <code>D</code> or <code>d</code>, each <code>+ ++ - --</code>,
      and a <code>y</code> turn. Played from solved, so these turns alone make this position.</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="r U 2R' u' (BR L')2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">Faces are <code>U F R BR BL L D DR DBR B DBL DL</code>, each turning a fifth
      clockwise seen from outside; <code>'</code> turns it back and <code>2</code>, <code>3</code>,
      <code>4</code> turn it that many fifths. <code>2R</code> is the second layer alone, <code>r</code> or
      <code>Rw</code> the outer two, <code>y</code> the whole puzzle. Write <code>B R</code> and
      <code>d r</code> with spaces. <code>(…)2</code> repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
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
    The Gigaminx, Tyler Fox's 5-layer Megaminx (2006): two cuts parallel to every face, so each face
    shows 31 stickers: a centre, ten small centre pieces, five middle edges, ten wings and five
    corners. It never blocks. The scramble turns the whole puzzle too, so a solved puzzle may end up
    held any of its 60 ways.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let mode: LayerMode = 'face';
  const faceButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-face]')];
  const labelFaces = () => {
    for (const b of faceButtons) {
      const f = Number(b.dataset.face);
      const k = Number(b.dataset.k) as 1 | -1;
      b.textContent = faceLabel(f, k, mode);
      b.setAttribute('aria-label', `${faceLabel(f, k, mode).replace('′', "'")}: ${mode === 'face' ? 'outer layer' : mode === 'slice' ? 'second layer' : 'outer two layers'} of ${FACE_NAMES[f]}, ${k > 0 ? 'clockwise' : 'counter-clockwise'}`);
    }
  };
  labelFaces();
  faceButtons.forEach((b) => {
    const face = Number(b.dataset.face);
    const k = Number(b.dataset.k);
    b.addEventListener('click', () => h.onTurn({ face, k, mask: LAYER_MASK[mode] }));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover({ face }));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });
  host.querySelectorAll<HTMLButtonElement>('[data-seq]').forEach((b) => {
    const text = b.dataset.seq!;
    b.addEventListener('click', () => h.onAlgorithm(text));
  });
  const setLayer = (m: LayerMode) => {
    mode = m;
    host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) => b.classList.toggle('is-on', b.dataset.layer === m));
    labelFaces();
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

  const setView = (view: GigaminxView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as GigaminxView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… turn ${done} of ${total}`;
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
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
