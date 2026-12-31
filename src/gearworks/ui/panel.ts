import { markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { type Machine, type Move, invertMove } from '../machine';
import type { GearworkSpec } from '../specs';
import type { GearworkView } from '../views';

export interface PanelHandlers {
  onTurn(m: Move): void;
  onHover(m: Move | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was accepted. */
  onAlgorithm(text: string): string | null;
  onView(view: GearworkView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  /** The line under the buttons while the puzzle is not solved. */
  readonly line: string;
  /** Names of the turns that cannot be made now. */
  readonly blocked: readonly string[];
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: GearworkView): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  sun: svg('<circle cx="12" cy="12" r="4.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const words = (m: Move): string => {
  const way = m.n > 0 ? 'clockwise' : 'anticlockwise';
  return m.name === 'G' ? `run all the gears by one tooth, the large ones ${way}` : `turn ${m.name} ${way}`;
};
const button = (k: Machine, m: Move): string =>
  `<button type="button" class="mv mv--slice" data-turn="${m.name}" data-n="${m.n}" title="${k.format(m)}: ${words(m)}">${k.format(m)}</button>`;
const groups = (k: Machine): string => k.groups.map((g) => `
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">${g.label}</span><span class="tag tag--muted">${g.tag}</span></div>
      <div class="face-grid${g.rows[0].length % 3 ? ' face-grid--4' : ''}">${g.rows.flat().map((m) => button(k, m)).join('')}</div>
    </div>`).join('');

function template(spec: GearworkSpec, k: Machine): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.sun}<span>${spec.maker}</span></p>
    <h1 class="brand__title">${spec.title}</h1>
    <p class="brand__meta">${spec.mm} mm · ${spec.meta}</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(k.scrambleTag, 'Every turn is played.')}

  <section class="card" aria-labelledby="h-turn"${spec.body.kind === 'shift' ? ' data-spins' : ''}>
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
    </div>
    ${groups(k)}
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag to rotate, scroll or pinch to zoom. ${spec.hint}</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${spec.example}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>'</code> turns anticlockwise. <code>(${spec.example.split(' ')[0]})3</code> repeats, <code>[A, B]</code> plays A B A' B'.</p>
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

  <footer class="about">${spec.about}</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, spec: GearworkSpec, k: Machine, h: PanelHandlers): Panel {
  host.innerHTML = template(spec, k);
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

  all('turn').forEach((b) => {
    const m: Move = { name: b.dataset.turn!, n: Number(b.dataset.n) };
    b.addEventListener('click', (e) => h.onTurn(e.shiftKey ? invertMove(m) : m));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurn(invertMove(m));
    });
    b.addEventListener('pointerenter', () => h.onHover(m));
    b.addEventListener('pointerleave', () => h.onHover(null));
    b.addEventListener('focus', () => h.onHover(m));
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
  all('view').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as GearworkView)));
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  const setView = (view: GearworkView) => all('view').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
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
      line = r.loading ? 'Cutting the gears…' : r.solved ? 'Solved ✓' : r.line;
      status.classList.toggle('is-good', r.solved && !r.loading);
      if (!status.classList.contains('is-alert')) status.textContent = line;
      all('turn').forEach((b) => {
        b.disabled = r.loading;
        markBlocked(b, r.blocked.includes(b.dataset.turn!));
      });
      host.querySelector<HTMLButtonElement>('[data-action="scramble"]')!.disabled = r.loading;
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
