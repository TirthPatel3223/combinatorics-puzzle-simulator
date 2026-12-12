import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { FACE_LETTERS, type Face } from '../geometry';
import { type Move, dial, turn } from '../state';

export type TimeMachineView = 'corner' | 'top' | 'front' | 'back' | 'bottom';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  /** The 2x2 body alone is solved (the wheels may still be mixed). */
  readonly bodySolved: boolean;
  /** Ring sectors (of 72) that are on another colour's wheel. */
  readonly wrongWheel: number;
  /** Ring sectors on the right wheel but out of order. */
  readonly outOfOrder: number;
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
  onView(view: TimeMachineView): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress (called after every one of its moves). */
  progress(done: number, total: number): void;
  setView(view: TimeMachineView): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Turn a dial', text: '*U3' },
  { name: 'Layer turns', text: "R U R' U'" },
  { name: 'Dial between turns', text: "R *F3 R' *F3'" },
  { name: 'Half-turns', text: 'R2 L2 U2 D2' },
];

const pretty = (move: string) => move.replace(/'/g, '′');

function template(): string {
  const grid = (kind: 'turn' | 'dial') => {
    const label = kind === 'turn' ? 'layer' : 'dial';
    const button = (face: number, ccw: boolean) => {
      const letter = FACE_LETTERS[face];
      const way = ccw ? 'counter-clockwise' : 'clockwise';
      const what = kind === 'turn' ? `Turn the ${letter} layer a quarter ${way}` : `Turn the ${letter} dial one sector (30°) ${way}`;
      return `<button type="button" class="mv mv--face tm-btn" data-kind="${kind}" data-face="${face}" data-ccw="${ccw ? 1 : 0}" aria-label="${what}" title="${what}">${letter}${ccw ? '′' : ''}</button>`;
    };
    const faces = [0, 1, 2, 3, 4, 5];
    return `<div class="face-grid" aria-label="${label} buttons">${faces.map((f) => button(f, false)).join('')}${faces
      .map((f) => button(f, true))
      .join('')}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.clock}<span>2×2 with turning wheels</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">Li Chung Man · SMAZ · ${PUZZLE_INFO.sizeMm} mm · 8 corners · 6 dials of 12 numbers</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a layer</h2>
    </div>
    ${grid('turn')}
    <div class="card__head tm-gap">
      <h2 class="eyebrow eyebrow--flush">Turn a dial</h2>
    </div>
    ${grid('dial')}
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">A layer turn carries half of every side dial with it: six numbers move across to the next face.
      A dial turns by itself in steps of 30°. Click a number to turn its dial, or the plastic around it to turn that
      face's layer (Shift-click or right-click for the other way). Drag to rotate the view, pinch to zoom. Keys
      <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd> turn layers and
      <kbd>1</kbd>–<kbd>6</kbd> turn the dials of U D F B R L (Shift reverses).</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">every move is played</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight"><code>R</code> turns the right layer a quarter clockwise, <code>R′</code> back,
      <code>R2</code> a half; <code>*R3</code> turns the right dial three sectors clockwise, <code>*R3′</code> the other way.</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="(R U R' U')2 *F3" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${EXAMPLES.map((e, i) => `<button type="button" class="btn btn--ghost" data-example="${i}">${e.name}</button>`).join('')}
    </div>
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
    <div class="seg tm-views" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="top">Top</button>
      <button type="button" data-view="front">Front</button>
      <button type="button" data-view="back">Back</button>
      <button type="button" data-view="bottom">Bottom</button>
    </div>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    The stickered Time Machine, first made by Li Chung Man in 2009 and sold by SMAZ. It turns like a 2×2,
    but each face wears a wheel of twelve numbered sectors that slide round on their own. Solve the 2×2, then
    bring every number home to the wheel of its colour, in order.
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
  const moveButtons = [...host.querySelectorAll<HTMLButtonElement>('.tm-btn')];

  const moveOf = (b: HTMLButtonElement, reverse = false): Move => {
    const face = Number(b.dataset.face) as Face;
    const ccw = (b.dataset.ccw === '1') !== reverse;
    return b.dataset.kind === 'turn' ? turn(face, ccw ? 3 : 1) : dial(face, ccw ? -1 : 1);
  };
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

  const setView = (view: TimeMachineView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as TimeMachineView)));

  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  /** The scramble's moves, marking how many have been played. */
  const markScramble = (done: number) => {
    scrambleText.querySelectorAll('span').forEach((s, i) => s.classList.toggle('is-ahead', i >= done));
  };
  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… move ${done} of ${total}`;
    markScramble(done);
  };

  return {
    setView,
    progress,
    update(r: PanelReport) {
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : [
              r.bodySolved ? '2×2 solved' : '2×2 not solved',
              r.wrongWheel
                ? `${r.wrongWheel} of 72 numbers on the wrong dial`
                : r.outOfOrder
                  ? `${r.outOfOrder} numbers out of order`
                  : 'numbers on their own dials',
            ].join(' · ');
      for (const b of moveButtons) b.disabled = r.loading || !!r.scrambling;
      undoBtn.disabled = r.loading || !r.canUndo || !!r.scrambling;
      redoBtn.disabled = r.loading || !r.canRedo || !!r.scrambling;

      scrambleBox.hidden = !r.scramble;
      if (r.scramble) {
        const text = r.scramble.map((m) => `<span>${pretty(m)}</span>`).join(' ');
        if (scrambleText.innerHTML !== text) scrambleText.innerHTML = text;
        markScramble(r.scrambling ? r.scrambling.done : r.scramble.length);
      }
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
