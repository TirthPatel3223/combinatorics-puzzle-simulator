import { markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { codeText } from '../crazy';
import { DODECA_FACES } from '../frames';
import type { DodecaModel } from '../model';
import type { DodecaView } from '../views';

/** What a click turns to: the next place where cuts line up, or a whole step. */
export type ClickMode = 'stop' | 'step';

export interface DodecaPanelHandlers {
  onMode(mode: ClickMode): void;
  onGrip(id: string, alternate: boolean): void;
  onHoverGrip(id: string | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was accepted. */
  onAlgorithm(text: string): string | null;
  onView(view: DodecaView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface DodecaReport {
  readonly mode: ClickMode | null;
  readonly solved: boolean;
  /** Pieces standing out of the solved shape. */
  readonly out: number;
  /** The parts that a click cannot turn, and those that cannot turn the other way round. */
  readonly blocked: ReadonlySet<string>;
  readonly blockedBack: ReadonlySet<string>;
  /** Colour of the centre on each face now, for `DodecaSpec.tinted`. */
  readonly tints: readonly number[] | null;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface DodecaPanel {
  update(report: DodecaReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: DodecaView): void;
  /** A message in place of the status line for a while; an empty one brings the line back at once. */
  flash(message: string, ms?: number): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  gem: svg('<path d="M8 3.5h8l5 6-9 11-9-11Z"/><path d="M3 9.5h18M8 3.5l4 6 4-6M12 9.5v11"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

/** Axes in rows under one heading: circles are grouped by their face or edge. */
function rowsHtml(model: DodecaModel): string {
  const { spec, grips } = model;
  if (spec.tinted) {
    const face = (id: string) => `<button type="button" class="mv mv--edge mv--tint" data-grip="${id}" title="${id}: turns clockwise (Shift-click or right-click: anticlockwise)">${id}</button>`;
    const rings = [['Top', 0, 1], ['Up', 1, 6], ['Low', 7, 12], ['Bot', 6, 7]] as const;
    return /* html */ `
    <p class="mode-note">The stripe is the colour of the centre on that face now. It moves along when you turn the puzzle’s halves.</p>
    <div class="edge-grid">${rings.map(([label, from, to]) => `<div class="edge-row edge-row--rings${to - from === 1 ? ' edge-row--cap' : ''}"><span class="edge-row__label">${label}</span>${DODECA_FACES.slice(from, to).map((f) => face(f.id)).join('')}</div>`).join('')}</div>`;
  }
  if (grips[0].code) return crazyHtml(model);
  const button = (id: string) => `<button type="button" class="mv mv--slice" data-grip="${id}" title="${id}: turns clockwise (Shift-click or right-click: anticlockwise)">${id}</button>`;
  const long = grips.some((g) => g.id.length > 4);
  // The faces in the order they are met going down the puzzle.
  const ids = grips.length === 12 && spec.group.length === 60 ? DODECA_FACES.map((f) => f.id) : grips.map((g) => g.id);
  const groups = [...new Set(grips.map((g) => g.group))];
  if (groups.length > 1) return groups.map((name) => {
    const own = grips.filter((g) => g.group === name);
    return /* html */ `
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">${name}</span><span class="tag tag--muted">${own[0].rare ? 'when they line up' : own[0].stops ? `${degrees(own[0].order)} or ${degrees(own[0].stops)}` : spec.grips.some((g) => g.stops) ? degrees(own[0].order) : spec.turnWord}</span></div>
      <div class="face-grid cuboid-slice-grid${own.length === 10 ? ' dodeca-grid dodeca-grid--5' : ''}">${own.map((g) => button(g.id)).join('')}</div>
    </div>`;
  }).join('');
  return /* html */ `
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">${spec.axisWord}</span><span class="tag tag--muted">${spec.turnWord}</span></div>
      <div class="face-grid cuboid-slice-grid${long ? ' face-grid--4 dodeca-grid' : grips.length > 12 ? ' dodeca-grid dodeca-grid--5' : ''}">${ids.map(button).join('')}</div>
    </div>`;
}

/** Crazy puzzles: a row for either direction, every button with the colour of its face, and which faces take their circles along. */
function crazyHtml({ spec, grips }: DodecaModel): string {
  const hue = (id: string) => `#${spec.colours[grips.findIndex((g) => g.id === id)].toString(16).padStart(6, '0')}`;
  const row = (label: string, from: number, back: boolean) => `<div class="edge-row edge-row--faces"><span class="edge-row__label">${label}</span>${DODECA_FACES.slice(from, from + 6).map(({ id }) => {
    const { code } = grips.find((g) => g.id === id)!;
    return `<button type="button" class="mv mv--slice mv--tint" style="--tint: ${hue(id)}" data-grip="${id}"${back ? ' data-back' : ''} title="${id}${back ? "'" : ''}: ${back ? 'anticlockwise' : 'clockwise'}, ${codeText(code!)}">${id}${back ? '′' : ''}</button>`;
  }).join('')}</div>`;
  const all = [...new Set(grips.map((g) => g.code!))].sort();
  const key = all.length === 1
    ? `<p class="mode-note">${codeText(all[0]).replace('circle ', 'The circle ')} on all twelve faces when its face turns.</p>`
    : `<dl class="ring-key" aria-label="What a face does with its circles">${all.map((c) => `<div><dt><span class="tag tag--muted">${c}</span>${codeText(c)}</dt><dd>${DODECA_FACES.filter((f) => grips.find((g) => g.id === f.id)!.code === c).map((f) => `<span style="--tint: ${hue(f.id)}">${f.id}</span>`).join('')}</dd></div>`).join('')}</dl>`;
  return /* html */ `
    <div class="edge-grid">${row('Top ↻', 0, false)}${row('Top ↺', 0, true)}${row('Bot ↻', 6, false)}${row('Bot ↺', 6, true)}</div>
    ${key}`;
}

const degrees = (parts: number) => `${360 / parts}°`;
function template(model: DodecaModel): string {
  const { spec } = model;
  /** A part that comes to rest in more places than it has steps. */
  const fine = model.grips.find((g) => g.stops);
  const stops = (spec.jumbles && model.grips[0].order > 1) || !!fine;
  const [step, stepOf] = model.grips[0].order === 2 ? ['Half', 'half a turn'] : ['Third', 'a third of a turn'];
  const modes = fine
    ? `<div class="seg seg--sm" role="group" aria-label="How far a click turns a hexagon"><button type="button" data-mode="step" title="A click turns a hexagon by a sixth, back in line with the same neighbour">${degrees(fine.order)}</button><button type="button" data-mode="stop" title="A click turns a hexagon on until it is in line with another neighbour">${degrees(fine.stops!)}</button></div>`
    : stops
    ? `<div class="seg seg--sm" role="group" aria-label="How far a click turns"><button type="button" data-mode="step" title="${stepOf[0].toUpperCase()}${stepOf.slice(1)}, which keeps the shape">${step}</button><button type="button" data-mode="stop" title="On to the next place where cuts line up">Jumble</button></div>`
    : '';
  const keys = (spec.group.length === 60 || fine) && spec.axisWord === 'Faces' ? ' Keys <kbd>U</kbd> <kbd>F</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>D</kbd> <kbd>B</kbd> turn those faces.' : '';
  const seen = model.pieces.slice(0, model.surface).filter((p) => model.kinds[p.kind].faces.length && !model.kinds[p.kind].pit).length;
  const notation = fine
    ? `<code>F</code> clockwise seen from outside, <code>F'</code> anticlockwise, <code>F2</code> two steps. <code>${fine.id}</code> is a sixth of a turn; <code>${fine.id}+</code> <code>${fine.id}-</code> go on by ${degrees(fine.stops!)}, <code>${fine.id}+7</code> by seven times that.`
    : spec.jumbles
    ? `<code>${spec.grips[0].id}+</code> <code>${spec.grips[0].id}-</code> on to the next stop, clockwise or anticlockwise; <code>${spec.grips[0].id}+2</code> to the second one.${stops ? ` <code>${spec.grips[0].id}</code> is ${stepOf}.` : ''}`
    : `<code>${spec.grips[0].id}</code> clockwise seen from outside, <code>${spec.grips[0].id}'</code> anticlockwise${spec.grips[0].order > 3 ? `, <code>${spec.grips[0].id}2</code> two steps` : ''}.`;
  const limit = spec.limit ? ` Every face stops ${spec.limit} step${spec.limit > 1 ? 's' : ''} either side of its place.` : '';
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gem}<span>${spec.maker} · ${spec.year}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${[spec.shape, spec.size, `${seen} pieces`].filter(Boolean).join(' · ')}</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard()}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      ${modes}
    </div>
    ${rowsHtml(model)}
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag to rotate, scroll or pinch to zoom. Click a piece to turn the part that lights up; Shift-click or
      right-click turns it anticlockwise.${limit}${keys}${stops ? ' <kbd>J</kbd> switches how far a click turns.' : ''}</p>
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
    <p class="hint hint--tight">${notation}</p>
  </section>

  <section class="card" aria-labelledby="h-about">
    <h2 id="h-about" class="eyebrow">About</h2>
    <p class="hint">${spec.about}</p>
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

  ${DISCLAIMER_HTML}
`;
}

export function createDodecaPanel(host: HTMLElement, model: DodecaModel, h: DodecaPanelHandlers): DodecaPanel {
  host.innerHTML = template(model);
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

  all('mode').forEach((b) => b.addEventListener('click', () => h.onMode(b.dataset.mode as ClickMode)));
  all('grip').forEach((b) => {
    const id = b.dataset.grip!;
    const back = b.dataset.back !== undefined;
    b.addEventListener('click', (e) => h.onGrip(id, e.shiftKey !== back));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onGrip(id, !back);
    });
    b.addEventListener('pointerenter', () => h.onHoverGrip(id));
    b.addEventListener('pointerleave', () => h.onHoverGrip(null));
    b.addEventListener('focus', () => h.onHoverGrip(id));
    b.addEventListener('blur', () => h.onHoverGrip(null));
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
  all('view').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as DodecaView)));
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  const setView = (view: DodecaView) => all('view').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  setView('corner');

  let listed: readonly string[] = [];
  let listedRedo: readonly string[] = [];
  return {
    scrambleStep: scrambleBox.step,
    setView,
    flash(message, ms = 2400) {
      window.clearTimeout(flashTimer);
      const calm = () => {
        status.textContent = line;
        status.classList.remove('is-alert');
      };
      if (!message) return calm();
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(calm, ms);
    },
    update(r) {
      const shape = r.solved ? 'Solved ✓' : r.out ? `Out of shape: ${r.out} piece${r.out === 1 ? '' : 's'}` : 'Shape intact';
      line = `${shape} · ${r.blocked.size ? `${model.grips.length - r.blocked.size} of ${model.grips.length} parts can turn` : 'every part can turn'}`;
      status.classList.toggle('is-good', r.solved);
      if (!status.classList.contains('is-alert')) status.textContent = line;
      all('mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === r.mode));
      all('grip').forEach((b) => {
        const [there, back] = [r.blocked, r.blockedBack].map((set) => set.has(b.dataset.grip!));
        if (b.hasAttribute('data-back')) markBlocked(b, back, there);
        else markBlocked(b, there, back);
      });
      r.tints?.forEach((c, i) => host.querySelector<HTMLElement>(`[data-grip="${DODECA_FACES[i].id}"]`)!.style.setProperty('--tint', `#${c.toString(16).padStart(6, '0')}`));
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
