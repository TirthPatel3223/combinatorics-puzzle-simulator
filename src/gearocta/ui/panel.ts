import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { SCRAMBLE_LENGTH } from '../config';
import { CORNERS, type CornerId } from '../geometry';
import { PIECES, STICKER_COUNT } from '../pieces';
import type { GearOctaView } from '../views';

export interface GearOctaPanelHandlers {
  onTurn(corner: CornerId, amount: number): void;
  onHover(corner: CornerId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was accepted. */
  onAlgorithm(text: string): string | null;
  onView(view: GearOctaView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface GearOctaReport {
  readonly loading: boolean;
  readonly solved: boolean;
  /** Gears that do not lie flush. */
  readonly askew: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface GearOctaPanel {
  update(report: GearOctaReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: GearOctaView): void;
  flash(message: string): void;
}

const NAMES: Record<CornerId, string> = { U: 'at the top', D: 'at the bottom', F: 'in front', B: 'at the back', R: 'on the right', L: 'on the left' };

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  gem: svg('<path d="M12 2.5 21 12l-9 9.5L3 12Z"/><path d="M3 12l7 2.5L21 12M12 2.5l-2 12 2 7"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const AMOUNTS = [
  [1, '', '90°'],
  [-1, "'", '90° anticlockwise'],
  [2, '2', '180°'],
] as const;

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gem}<span>Timur Evbatyrov · Meffert's · 2013</span></p>
    <h1 class="brand__title">Timur Corner-Turning Gear Octahedron</h1>
    <p class="brand__meta">Geared octahedron · 76 mm edges · ${PIECES.length} pieces · ${STICKER_COUNT} stickers</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a corner</h2>
    </div>
    ${AMOUNTS.map(([n, mark, what]) => `
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">${n === 1 ? 'Clockwise' : n === -1 ? 'Anticlockwise' : 'Half turn'}</span><span class="tag tag--muted">${Math.abs(n) * 90}°</span></div>
      <div class="face-grid cuboid-slice-grid">${CORNERS.map(
        (c) => `<button type="button" class="mv mv--slice" data-corner="${c}" data-amount="${n}" title="${c}${mark}: turn the corner ${NAMES[c]} by ${what}">${c}${mark}</button>`,
      ).join('')}</div>
    </div>`).join('')}
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag to rotate, scroll or pinch to zoom. Click near a corner to turn it clockwise; Shift-click or
      right-click turns it anticlockwise. Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd> turn the corners.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(`${SCRAMBLE_LENGTH} random turns`)}

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="F2 D' F2 U4" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">A letter turns that corner by 90° clockwise, <code>'</code> anticlockwise; <code>2</code> <code>3</code> <code>4</code> are that many quarter turns. <code>(F D)2</code> repeats, <code>[F, D]</code> is a commutator.</p>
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
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show names on the puzzle</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">A 3x3x3 seen from its corners, with gears. A quarter turn rolls the four edge gears around the teeth that stand
    still, five eighths of a turn each, and drives the corner gear seven eighths round. All eighteen gears have eight teeth, so the same turn
    eight times brings everything back, and four times flips the edges.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createGearOctaPanel(host: HTMLElement, h: GearOctaPanelHandlers): GearOctaPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (attr: string) => host.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`);
  const status = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const history = ref('history');
  const undo = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redo = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  let flashTimer = 0;
  let line = '';

  all('corner').forEach((b) => {
    const c = b.dataset.corner as CornerId;
    const n = Number(b.dataset.amount);
    b.addEventListener('click', (e) => h.onTurn(c, e.shiftKey ? -n : n));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurn(c, -n);
    });
    b.addEventListener('pointerenter', () => h.onHover(c));
    b.addEventListener('pointerleave', () => h.onHover(null));
    b.addEventListener('focus', () => h.onHover(c));
    b.addEventListener('blur', () => h.onHover(null));
  });
  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  all('action').forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));
  ref<HTMLFormElement>('algForm').addEventListener('submit', (e) => {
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
  all('view').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as GearOctaView)));
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  const setView = (view: GearOctaView) => all('view').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  setView('corner');

  let listed: readonly string[] = [];
  let listedRedo: readonly string[] = [];
  return {
    scrambleStep: scrambleBox.step,
    setView,
    flash(message) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = line;
        status.classList.remove('is-alert');
      }, 2400);
    },
    update(r) {
      line = r.loading ? 'Cutting the gears…' : r.solved ? 'Solved ✓' : r.askew ? `${r.askew} of 18 gears stand askew` : 'Every gear lies flush';
      status.classList.toggle('is-good', r.solved && !r.loading);
      if (!status.classList.contains('is-alert')) status.textContent = line;
      host.querySelectorAll<HTMLButtonElement>('[data-corner], [data-action="scramble"]').forEach((b) => (b.disabled = r.loading));
      undo.disabled = !r.canUndo;
      redo.disabled = !r.canRedo;
      scrambleBox.show(r.scramble);
      ref('count').textContent = String(r.moves.length);
      if (r.moves.join() === listed.join() && r.redoable.join() === listedRedo.join() && history.childNodes.length) return;
      [listed, listedRedo] = [r.moves, r.redoable];
      const chip = (text: string, cls: string) => {
        const el = document.createElement('span');
        el.className = cls;
        el.textContent = text;
        return el;
      };
      history.replaceChildren(
        ...(r.moves.length + r.redoable.length
          ? [...r.moves.map((m) => chip(m, 'move')), ...r.redoable.map((m) => chip(m, 'move is-undone'))]
          : [chip('No moves yet', 'history__empty')]),
      );
      history.scrollTop = history.scrollHeight;
    },
  };
}
