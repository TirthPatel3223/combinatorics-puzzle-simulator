import { markAxis, markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { type PanelModel, groupHtml, hasModes, keysHint, roundDegrees, turnKeys, turnLayout } from './turns';

export type View = 'corner' | 'face' | 'edge' | 'front';
const VIEW_NAMES: Readonly<Record<View, string>> = { corner: 'Corner', face: 'Face-on', edge: 'Edge', front: 'Front' };

export interface PanelReport {
  readonly loading: boolean;
  /** A scramble is being found. */
  readonly seeking: boolean;
  readonly solved: boolean;
  readonly inShape: boolean;
  /** The grips that can turn. */
  readonly free: ReadonlySet<number>;
  /** Whether a click on a part that is free turns it that way round. */
  readonly open?: (grip: number, anticlockwise: boolean) => boolean;
  /** The moves of applied algorithms: neither the scramble nor single turns. */
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface PanelHandlers {
  onGrip(grip: number, anticlockwise: boolean): void;
  onHoverGrip(grip: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: View): void;
  onLabels(on: boolean): void;
  /** Whether a click turns to the next stop, on the jumbling puzzles that also have plain turns. */
  onStops(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: View): void;
  /** A key was pressed: turns or switches what it stands for. */
  key(code: string, anticlockwise: boolean): boolean;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  solid: svg('<path d="M12 2.500 20.500 7v10L12 21.500 3.500 17V7Z"/><path d="M3.500 7 12 11.500 20.500 7M12 11.500v10"/><path d="m7.700 4.800 8.600 14.400"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

interface Mode {
  readonly name: string;
  readonly title: string;
  readonly note: string;
  /** What stands beside the heading of the buttons. */
  readonly tag: (steps: string) => string;
}
/** Two ways a click can turn: whole turns or the next stop; on a puzzle with `strides` so many plain turns or one. */
export function modesOf({ jumbles, strides, grips }: PanelModel['spec']): { readonly full: Mode; readonly jumble: Mode } | null {
  if (strides) {
    const by = strides.map((n) => `${roundDegrees(n * grips[0].degrees)}°`);
    return {
      full: { name: by[0], title: `Turns of ${by[0]} (J)`, note: `Every click turns by ${by[0]}. While all circles stand like that, every one that shows can turn.`, tag: () => by[0] },
      jumble: { name: by[1], title: `Turns of ${by[1]} (J)`, note: `Every click turns by ${by[1]}, or on to the next angle at which another circle comes free. Circles beside it may be stuck then.`, tag: () => by[1] },
    };
  }
  if (!jumbles || !grips.some((g) => g.degrees > 0)) return null;
  return {
    full: { name: 'Full', title: 'Whole turns (J)', note: 'Full: every click makes the whole turn.', tag: (steps) => steps },
    jumble: { name: 'Jumble', title: 'Each turn goes to the next stop (J)', note: 'Jumble: every click turns to the next angle where a cut lines up.', tag: () => 'next stop' },
  };
}
/** Where no layer has plain turns there is nothing to choose. */
const STOPS_NOTE = 'Every click turns to the next angle where a cut lines up.';

function legend(model: PanelModel): string {
  if (model.spec.legend) return model.spec.legend;
  const { grips, jumbles } = model.spec;
  const code = (x: string) => `<code>${x}</code>`;
  const parts = [...new Set(grips.map((g) => g.degrees))].filter(Boolean).map((degrees) => {
    const own = grips.filter((g) => g.degrees === degrees);
    const names = own.length > 6 ? `${code(own[0].name)}, ${code(own[1].name)} …` : own.map((g) => code(g.name)).join(' ');
    return `${names} = ${roundDegrees(degrees)}°${degrees < 180 || own.some((g) => g.drags) ? ' clockwise' : ''}.`;
  });
  if (grips.some((g) => g.degrees && (g.degrees < 180 || g.drags))) parts.push(`${code("'")} = anticlockwise.`);
  if (grips.some((g) => g.drags)) parts.push('The middle layer goes half as far, so both ways are different.');
  if (jumbles) {
    const [a, b] = grips;
    parts.push(`${code(`${a.name}+`)} / ${code(`${a.name}-`)} = clockwise / anticlockwise to the next angle where a cut lines up, ${code(`${b.name}2+`)} = to the second one.`);
  }
  parts.push(`${code('(…) x 3')} repeats.`);
  return parts.join(' ');
}

function template(model: PanelModel, views: readonly View[]): string {
  const { spec } = model;
  const layout = turnLayout(model);
  const modes = modesOf(spec);
  const groups = layout.groups
    .map((g, k) => {
      const head = layout.switched ? '' : `<div class="field-label">${g.name} <span class="tag"${g.degrees ? ` data-steps="${g.steps}"` : ''}>${g.degrees ? g.steps : 'next stop'}</span></div>`;
      return `<div class="move-group" data-group="${k}"${layout.switched && k ? ' hidden' : ''}>${head}${groupHtml(model, g)}</div>`;
    })
    .join('');
  const chooser = layout.switched
    ? `<div class="seg seg--five seg--depth" role="group" aria-label="Which layers">${layout.groups.map((g, k) => `<button type="button"${k ? '' : ' class="is-on"'} data-show="${k}" title="${g.degrees ? `${roundDegrees(g.degrees)}° turns` : 'Turns to stops'}">${g.name}</button>`).join('')}</div>`
    : '';
  const tag = spec.halving ? 'Searched to split every piece, then jumbling' : spec.jumbles ? (spec.algorithms ? 'Algorithms, then jumbling' : 'Random turns, then jumbling') : spec.opening ? `${spec.opening} first, then random turns` : spec.slice ? 'Random layers, then the slice' : spec.wheels ? 'Lines up the cuts, then turns a half' : spec.bandaged ? 'Turns that free the seldom layers' : 'Random turns';
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.solid}<span>${spec.kind}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${spec.meta} · ${model.count} pieces</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(tag)}

  <section class="card" aria-labelledby="h-turn">
    ${
      modes
        ? `<div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn mode">
        <button type="button"${spec.strides ? ' class="is-on"' : ''} data-mode="full" title="${modes.full.title}">${modes.full.name}</button>
        <button type="button"${spec.strides ? '' : ' class="is-on"'} data-mode="jumble" title="${modes.jumble.title}">${modes.jumble.name}</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote">${modes[spec.strides ? 'full' : 'jumble'].note}</p>`
        : `<h2 id="h-turn" class="eyebrow">Turn</h2>${spec.jumbles ? `
    <p class="mode-note">${STOPS_NOTE}</p>` : ''}`
    }
    ${chooser}${groups}
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">${spec.clickHint ?? 'Click a piece to turn its part clockwise'}, Shift-click or right-click for anticlockwise.
      Drag or two-finger swipe to rotate the view, pinch to zoom. ${keysHint(model, layout)}</p>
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
    <p class="hint hint--tight">${legend(model)}</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      ${views.map((v, i) => `<button type="button"${i ? '' : ' class="is-on"'} data-view="${v}">${VIEW_NAMES[v]}</button>`).join('')}
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">${spec.about}</footer>
  ${DISCLAIMER_HTML}
`;
}

/** `views` are the views to choose from; the page opens with the first. */
export function createPanel(host: HTMLElement, model: PanelModel, h: PanelHandlers, views: readonly View[] = ['corner', 'face', 'edge']): Panel {
  host.innerHTML = template(model, views);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (selector: string) => [...host.querySelectorAll<HTMLButtonElement>(selector)];

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const gripButtons = all('[data-grip]');
  const { grips } = model.spec;

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  gripButtons.forEach((b) => {
    const grip = Number(b.dataset.grip);
    markAxis(b, model.spec.grips[grip].axis);
    const back = b.hasAttribute('data-anticlockwise');
    b.addEventListener('click', (e) => h.onGrip(grip, e.shiftKey !== back));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onGrip(grip, !back);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverGrip(grip));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverGrip(null));
  });

  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  all('[data-action]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

  ref<HTMLFormElement>('algForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = h.onAlgorithm(alg.value);
    algError.hidden = !error;
    algError.textContent = error ?? '';
    alg.classList.toggle('is-invalid', !!error);
    if (!error) alg.value = '';
  });
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: View) => all('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  all('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as View)));
  const layout = turnLayout(model);
  let shown = 0;
  const show = (group: number) => {
    shown = group;
    all('[data-show]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.show) === group));
    host.querySelectorAll<HTMLElement>('[data-group]').forEach((el) => (el.hidden = Number(el.dataset.group) !== group));
  };
  all('[data-show]').forEach((b) => b.addEventListener('click', () => show(Number(b.dataset.show))));

  const modes = modesOf(model.spec);
  let jumble = hasModes(model);
  const setMode = (on: boolean) => {
    if (!modes) return;
    jumble = on;
    const mode = modes[on ? 'jumble' : 'full'];
    all('[data-mode]').forEach((b) => b.classList.toggle('is-on', (b.dataset.mode === 'jumble') === on));
    host.querySelectorAll<HTMLElement>('[data-steps]').forEach((el) => (el.textContent = mode.tag(el.dataset.steps!)));
    ref('modeNote').textContent = mode.note;
    h.onStops(on);
  };
  all('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode === 'jumble')));
  // Where plain turns do most of the work they come first.
  if (modes) setMode(jumble && !model.spec.halving);
  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    scrambleStep: scrambleBox.step,
    setView,
    key(code, anticlockwise) {
      if (code === 'KeyJ' && modes) {
        setMode(!jumble);
        return true;
      }
      const grip = turnKeys(model, layout, shown).get(code);
      if (grip === undefined) return false;
      h.onGrip(grip, anticlockwise);
      return true;
    },
    flash(message) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-flash');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-flash');
        statusEl.textContent = statusText;
      }, 1800);
    },
    update(r) {
      const n = r.moves.length;
      const turnable = r.free.size;
      const can = turnable < grips.length ? ` · ${turnable}/${grips.length} can turn` : '';
      statusText = r.loading ? 'Building the pieces…' : r.seeking ? 'Finding a scramble…' : r.solved ? `Solved${can}` : `${r.inShape ? 'Scrambled' : 'Shape-shifted'}${can}`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;
      gripButtons.forEach((b) => {
        const back = b.hasAttribute('data-anticlockwise');
        const stuck = (anticlockwise: boolean) => !r.loading && !(r.free.has(Number(b.dataset.grip)) && (r.open?.(Number(b.dataset.grip), anticlockwise) ?? true));
        markBlocked(b, stuck(back), stuck(!back));
      });
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.show(r.scramble);
      count.textContent = String(n);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m.name)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m.name)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
