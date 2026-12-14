import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { CORNERS, EDGES, type TurnName, isEdge } from '../geometry';
import type { AppliedTurn } from '../notation';

export type TurnMode = 'full' | 'jumble';
export type ExtremeView = 'corner' | 'face' | 'edge';

export interface ExtremePanelHandlers {
  onMode(mode: TurnMode): void;
  /** A turn button; `alternate` = Shift-click or right-click (anticlockwise). */
  onTurnButton(turn: TurnName, alternate: boolean): void;
  onHoverTurn(turn: TurnName | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was applied. */
  onAlgorithm(text: string): string | null;
  onView(view: ExtremeView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface ExtremeStatus {
  readonly loading?: boolean;
  readonly cube: boolean;
  readonly solved: boolean;
  readonly displaced: number;
  readonly blocked: readonly TurnName[];
}

export interface ExtremePanelView {
  readonly mode: TurnMode;
  readonly moves: readonly AppliedTurn[];
  readonly redoable: readonly AppliedTurn[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly status: ExtremeStatus;
}

export interface ExtremePanel {
  update(view: ExtremePanelView): void;
  /** How many scramble moves have been played so far. */
  setPlayed(count: number): void;
  setView(view: ExtremeView): void;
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

const LIMCUBE = creditLink('LimCube', 'https://www.thecubicle.com/products/fangshi-limcube-skewby-copter-extreme');

const turnButton = (t: TurnName) =>
  `<button type="button" class="mv mv--edge" data-turn="${t}" title="${t} ${isEdge(t) ? 'edge' : 'corner'}">${t}</button>`;

const row = (label: string, turns: readonly TurnName[]) =>
  `<div class="edge-row"><span class="edge-row__label">${label}</span>${turns.map(turnButton).join('')}</div>`;

const template = /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${LIMCUBE} · design by Guan Yang</span></p>
    <h1 class="brand__title">LimCube Skewby Copter Extreme</h1>
    <p class="brand__meta">Morpho Aureola, 2019 · 66 mm · 134 pieces · 29 stickers per face</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn mode">
        <button type="button" data-mode="full" title="Edges turn 180°, corners 120°">Full</button>
        <button type="button" data-mode="jumble" title="Each turn goes to the next stop (J)">Jumble</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">
      ${row('Top', EDGES.slice(0, 4))}
      ${row('Middle', EDGES.slice(4, 8))}
      ${row('Bottom', EDGES.slice(8, 12))}
      ${row('Skewb', CORNERS.slice(0, 4))}
      ${row('', CORNERS.slice(4, 8))}
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a piece near an edge to turn that
      edge, near a corner to turn that half; Shift-click or right-click turns anticlockwise. Keys
      <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> · <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> ·
      <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd><kbd>V</kbd> are the edges, <kbd>1</kbd>–<kbd>8</kbd> the corners,
      <kbd>J</kbd> toggles Jumble.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">flush turns · algorithms · shape shift</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="UF+71 UBR UL UBR' UF-71" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>UF</code> = edge 180°, <code>UFR</code> / <code>UFR'</code> = corner 120°.
      <code>+</code> clockwise, <code>-</code> anticlockwise to the next stop; add degrees for a particular stop
      (<code>UF+71</code>, <code>UFR+60</code>).</p>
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
      <button type="button" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show turn labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <section class="card" aria-labelledby="h-weird">
    <h2 id="h-weird" class="eyebrow">Unusual turns to try</h2>
    <p class="hint hint--tight">Jumbling: an edge also stops at 70.5° and 109.5° (<code>UF+71</code>), where
      neighbouring edges line up.</p>
    <p class="hint hint--tight">The twin cut: at 54.7° or 125.3° the split middle pieces lie on a skewb cut, so a
      half can turn (<code>UF+55 UBL</code>).</p>
    <p class="hint hint--tight">Middle turn: stop a skewb turn half way (<code>UFR+60</code>) and the six edges on
      that cut still turn (<code>UFR+60 UL UFR-60</code>).</p>
  </section>

  <footer class="about">A shallow Curvy Copter and a Skewb in one cube: 12 jumbling edges with 37.5° cuts that leave a small
    square at each face centre, 8 deep-cut corners, and one more cut that halves the middle edge pieces.</footer>
  ${DISCLAIMER_HTML}
`;

export function createExtremePanel(host: HTMLElement, h: ExtremePanelHandlers): ExtremePanel {
  host.innerHTML = template;
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const status = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  let flashTimer = 0;
  let lastStatus = '';
  let shownScramble: readonly string[] | null = null;
  let spans: HTMLElement[] = [];
  let played = 0;

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as TurnMode)),
  );
  host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
    const turn = b.dataset.turn as TurnName;
    b.addEventListener('click', (e) => h.onTurnButton(turn, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurnButton(turn, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverTurn(turn));
    b.addEventListener('pointerleave', () => h.onHoverTurn(null));
    b.addEventListener('focus', () => h.onHoverTurn(turn));
    b.addEventListener('blur', () => h.onHoverTurn(null));
  });
  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  host.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => actions[b.dataset.action!]()),
  );
  algForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = h.onAlgorithm(alg.value);
    algError.hidden = !err;
    algError.textContent = err ?? '';
    alg.classList.toggle('is-invalid', !!err);
    if (!err) alg.value = '';
  });
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as ExtremeView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: ExtremeView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (s: ExtremeStatus): string => {
    if (s.loading) return 'Building the pieces…';
    const parts: string[] = [];
    if (s.solved) parts.push('Solved ✓');
    else if (s.cube) parts.push('Cube shape ✓');
    else parts.push(`Shape-shifted: ${s.displaced} pieces out of place`);
    parts.push(s.blocked.length ? `${20 - s.blocked.length} of 20 turns free` : 'every turn is free');
    return parts.join(' · ');
  };

  /** Played scramble moves are shaded. */
  const paint = () => spans.forEach((s, i) => (s.style.opacity = i < played ? '1' : '0.35'));

  return {
    setView,
    setPlayed(n: number) {
      played = n;
      paint();
    },
    flash(message: string) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = lastStatus;
        status.classList.remove('is-alert');
      }, 2600);
    },
    update(v: ExtremePanelView) {
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
        b.classList.toggle('is-on', b.dataset.mode === v.mode),
      );
      modeNote.textContent =
        v.mode === 'full'
          ? 'Edges turn 180°, corners 120°. Shift-click: the other way.'
          : 'Each click goes to the next stop where something else lines up. Shift-click: anticlockwise.';
      const blocked = new Set(v.status.blocked);
      host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
        const t = b.dataset.turn as TurnName;
        b.classList.toggle('is-blocked', blocked.has(t));
        b.title = `${t} ${isEdge(t) ? 'edge' : 'corner'}${blocked.has(t) ? ' (blocked)' : ''}`;
      });
      lastStatus = statusText(v.status);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', !v.status.loading && (v.status.solved || v.status.cube));
      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.hidden = !v.scramble;
      if (v.scramble !== shownScramble) {
        shownScramble = v.scramble;
        spans = (v.scramble ?? []).map((m) => {
          const el = document.createElement('span');
          el.textContent = m;
          return el;
        });
        scrambleText.replaceChildren(...spans.flatMap((s) => [s, document.createTextNode(' ')]));
        paint();
      }
      count.textContent = String(v.moves.length);
      history.replaceChildren(
        ...v.moves.map((m) => chip(m.label, false)),
        ...v.redoable.map((m) => chip(m.label, true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn an edge or a corner, or type an algorithm above.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace('-', '−');
  return el;
}
