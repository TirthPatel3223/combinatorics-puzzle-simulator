import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO } from '../config';
import { FACE_LETTERS, type Face, type Move, TILES, turn } from '../state';

export type OsCubeView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  /** Tiles standing out, of 24. */
  readonly raised: number;
  /** Every face shows one colour. */
  readonly coloursMatch: boolean;
  /** The moves made, as typed in the notation. */
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The moves of the current scramble, or null. */
  readonly scramble: readonly string[] | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

export interface PanelHandlers {
  onMove(move: Move): void;
  /** The move a button would make, to light up its pieces; null when the pointer leaves. */
  onHover(move: Move | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: OsCubeView): void;
  onSpeed(factor: number): void;
  onPoles(on: boolean): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress (called after every one of its moves). */
  progress(done: number, total: number): void;
  setView(view: OsCubeView): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  tiles: svg('<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M8 9V5h8v4"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'All tiles out (from the start)', text: 'R U2 F2' },
  { name: 'Twist four corners', text: "(R' D' R D)2" },
  { name: 'Twist two corners', text: "(R' D' R D)2 U (D' R' D R)2 U'" },
];

const pretty = (move: string) => move.replace(/'/g, '′');

function template(): string {
  const button = (letter: string, face: number, ccw: boolean) => {
    const what = `Turn the ${letter} layer a quarter ${ccw ? 'counter-clockwise' : 'clockwise'}`;
    return `<button type="button" class="mv mv--face" data-face="${face}" data-ccw="${ccw ? 1 : 0}" aria-label="${what}" title="${what}">${letter}${ccw ? '′' : ''}</button>`;
  };
  const row = (ccw: boolean) => FACE_LETTERS.map((l, f) => button(l, f, ccw)).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.tiles}<span>2×2×2 with magnets</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">Ilya Osipov · Calvin's Puzzle · ${PUZZLE_INFO.sizeMm} mm · 8 corners · 24 tiles that move in and out</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('every move is played', `<code>R</code> turns the right layer a quarter clockwise, <code>R′</code> back,
      <code>R2</code> a half.`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    <div class="face-grid" aria-label="layer buttons">${row(false)}${row(true)}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <label class="switch">
      <input type="checkbox" data-ref="poles" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Mark the north poles</span>
    </label>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Behind every tile sits a magnet that meets the one of the tile on the opposite face. Unlike poles pull
      both tiles in, like poles push both out. There are two ways to solve it: every tile in, or every tile out. Click a
      layer's face to turn it (Shift-click or right-click for the other way). Drag to rotate the view, pinch to zoom. Keys
      <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd> turn layers (Shift reverses).</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="(R U R' U')2 F2" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    Ilya Osipov's cube, one of the ten vote winners of the 2021 Nob Yoshigahara Puzzle Design Competition. Four corners
    show two north poles and one south, four the opposite. The colours are extra: the tiles can lie flat while the
    colours are still mixed.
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
  const moveButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-face]')];

  const moveOf = (b: HTMLButtonElement, reverse = false): Move =>
    turn(Number(b.dataset.face) as Face, (b.dataset.ccw === '1') !== reverse ? 3 : 1);
  for (const b of moveButtons) {
    b.addEventListener('click', (e) => h.onMove(moveOf(b, e.shiftKey)));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onMove(moveOf(b, true));
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover(moveOf(b)));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  }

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

  const setView = (view: OsCubeView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as OsCubeView)));

  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const poles = ref<HTMLInputElement>('poles');
  poles.addEventListener('change', () => h.onPoles(poles.checked));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… move ${done} of ${total}`;
    scrambleBox.setPlayed(done);
  };

  return {
    setView,
    progress,
    update(r: PanelReport) {
      const colours = r.coloursMatch ? 'colours match' : 'colours mixed';
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.raised === 0
          ? `Solved: every tile is in · ${colours}`
          : r.raised === TILES
            ? 'Solved the other way: every tile is out'
            : `${r.raised} of ${TILES} tiles out`;
      for (const b of moveButtons) b.disabled = r.loading || !!r.scrambling;
      undoBtn.disabled = r.loading || !r.canUndo || !!r.scrambling;
      redoBtn.disabled = r.loading || !r.canRedo || !!r.scrambling;

      scrambleBox.show(r.scramble, r.scrambling ? r.scrambling.done : r.scramble?.length);
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
