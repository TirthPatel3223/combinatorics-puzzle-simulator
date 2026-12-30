import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { PUZZLE_INFO } from '../config';
import { EXAMPLES } from '../examples';
import { formatMove, parseSequence } from '../notation';
import { FACES, type FaceName, type Move, RINGS, type Ring, half, ringTurn } from '../state';

export type CamoView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  /** The outline is the 2×2×6 again. */
  readonly cuboid: boolean;
  /** The sides whose rings are whole. */
  readonly free: readonly FaceName[];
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
  /** What a button would move, to light it up; null when the pointer leaves. */
  onHover(move: Move | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: CamoView): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress (called after every one of its steps). */
  progress(done: number, total: number): void;
  setView(view: CamoView): void;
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

const SIDE: Readonly<Record<FaceName, string>> = { U: 'top', D: 'bottom', R: 'right', L: 'left', F: 'front', B: 'back' };
const RING_NAME: Readonly<Record<Ring, string>> = { o: 'outer ring', i: 'inner ring' };

const data = (m: Move) => `data-move="${formatMove(m)}"`;

function halfRow(face: FaceName): string {
  const button = (amount: 1 | 2 | -1) => {
    const m = half(face, amount);
    const what = `${SIDE[face]} half ${amount === 2 ? 'by 180 degrees' : amount > 0 ? 'clockwise' : 'counter-clockwise'}`;
    return `<button type="button" class="mv mv--slice" ${data(m)} aria-label="${what}" title="${what}">${formatMove(m)}</button>`;
  };
  return `<div class="edge-row"><span class="edge-row__label">${SIDE[face]}</span>${button(-1)}${button(1)}${button(2)}</div>`;
}

function ringRow(face: FaceName, ring: Ring): string {
  const button = (steps: number) => {
    const m = ringTurn(face, ring, steps);
    const what = `${SIDE[face]} ${RING_NAME[ring]} ${steps > 0 ? 'clockwise' : 'counter-clockwise'} by ${Math.abs(steps) * 22.5} degrees`;
    return `<button type="button" class="mv mv--slice" ${data(m)} aria-label="${what}" title="${what}">${formatMove(m)}</button>`;
  };
  return `<div class="edge-row"><span class="edge-row__label">${SIDE[face]} ${RING_NAME[ring]}</span>${button(-4)}${button(-1)}${button(1)}${button(4)}</div>`;
}

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>Shape-shifter</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">A 2×2×2 with two Square-2s · 8 corners · 64 wedges</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('random turns, from solved', `<code>U</code> <code>R'</code> <code>F2</code> turn halves by 90° or 180°.
      <code>Uo3</code> turns the outer ring on top three steps of 22.5°, <code>Ui3</code> the inner one,
      each clockwise seen from its own side. Turns of different rings play together.`)}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Halves</h2>
    </div>
    <div class="edge-grid">${FACES.map(halfRow).join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
  </section>

  <section class="card" aria-labelledby="h-rings">
    <div class="card__head">
      <h2 id="h-rings" class="eyebrow eyebrow--flush">Rings of wedges</h2>
    </div>
    <div class="edge-grid" data-ref="rings"></div>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">One step is 22.5°. A ring turns while the four corners on its side point outwards.
      Click a wedge to turn its ring one step, or a brick to turn the half on that side (Shift-click or
      right-click for the other way). Drag to rotate the view, pinch to zoom. Keys <kbd>U</kbd>
      <kbd>D</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>F</kbd> <kbd>B</kbd> turn halves and <kbd>1</kbd> to
      <kbd>4</kbd> the rings in the order above (Shift reverses).</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="Uo2 R2 Di3' F" />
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
    Six layers: the first, third, fourth and sixth are cut into sixteen wedges, the second and fifth into
    four bricks. By Ji for TheCubicle's Camouflage series.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const rings = ref('rings');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  const moveOf = (e: Event): Move | null => {
    const text = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-move]')?.dataset.move;
    return text ? parseSequence(text)[0] : null;
  };
  host.addEventListener('click', (e) => {
    const m = moveOf(e);
    if (m) h.onMove(m);
  });
  // On the way down, as these do not bubble: the rows of the rings are drawn anew after a turn.
  for (const type of ['pointerenter', 'focus'] as const) {
    host.addEventListener(type, (e) => {
      const m = moveOf(e);
      if (m) h.onHover(m);
    }, true);
  }
  for (const type of ['pointerleave', 'blur'] as const) {
    host.addEventListener(type, (e) => {
      if (moveOf(e)) h.onHover(null);
    }, true);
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

  const setView = (view: CamoView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as CamoView)));

  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    statusEl.textContent = `Scrambling… move ${done} of ${total}`;
    scrambleBox.setPlayed(done);
  };

  let shownRings = '';
  return {
    setView,
    progress,
    update(r: PanelReport) {
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : [r.cuboid ? 'Cuboid shape' : 'Shape-shifted', r.free.length ? `rings whole on ${r.free.map((f) => SIDE[f]).join(' and ')}` : 'no ring is whole'].join(' · ');
      const key = r.free.join();
      if (key !== shownRings) {
        shownRings = key;
        // From one end of the puzzle to the other. At most two sides can have their rings at a time.
        rings.innerHTML =
          r.free.flatMap((f, i) => (i ? [...RINGS].reverse() : RINGS).map((ring) => ringRow(f, ring))).join('') ||
          '<p class="hint">No ring is whole now: turn halves until four corners point the same way.</p>';
      }
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;

      scrambleBox.show(r.scramble, r.scrambling ? r.scrambling.done : r.scramble?.length);
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${m}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${m}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
