import { DISCLAIMER_HTML } from '../../ui/credits';
import { PUZZLE_INFO } from '../config';
import { AXIS_NAMES } from '../geometry';
import type { TurnMode } from './keyboard';

export type FlowerCopterView = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly cube: boolean;
  readonly outOfShape: number;
  readonly freeAxes: ReadonlySet<number>;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface PanelHandlers {
  onMode(mode: TurnMode): void;
  onAxis(axis: number, alternate: boolean): void;
  onHoverAxis(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: FlowerCopterView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  setMode(mode: TurnMode): void;
  setView(view: FlowerCopterView): void;
  flash(message: string): void;
}

const MODE_NOTES: Record<TurnMode, string> = {
  half: 'Normal mode: edges turn 180°, corners turn 120° (or snap back to cube alignment; Shift/right-click = CCW).',
  jumble: 'Jumble mode: edges turn to ~70.5° stops, corners turn 60° midway to unlock equatorial edges (Shift/right-click = CCW).',
};

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');

function template(): string {
  const groups: ReadonlyArray<readonly [string, number, number]> = [
    ['Top E', 0, 4],
    ['Mid E', 4, 8],
    ['Bot E', 8, 12],
    ['Top C', 12, 16],
    ['Bot C', 16, 20],
  ];
  const rows = groups.map(([label, start, end]) => {
    const btns = AXIS_NAMES.slice(start, end)
      .map((name, k) => `<button type="button" class="mv mv--edge" data-axis="${start + k}">${name}</button>`)
      .join('');
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${btns}</div>`;
  });

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>LanLan · Minh Sanghsu</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.stickeredPieces} pieces · ${PUZZLE_INFO.axes} axes · ${PUZZLE_INFO.shapesPerFace} shapes/face</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn mode">
        <button type="button" data-mode="half" title="Normal: 180° edges, 120° corners">180° / 120°</button>
        <button type="button" data-mode="jumble" title="Jumble: ~70.5° edges, 60° midway corners (J)">Jumble</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">${rows.join('')}</div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a piece to turn its highlighted edge
      or corner; Shift-click or right-click turns counter-clockwise. <kbd>J</kbd> toggles Normal / Jumble mode.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">180°/120° · orbit combos · 60°/70.5° jumbling</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText" tabindex="0"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="UL- FR- UF FR+ UL+" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      <button type="button" class="btn btn--ghost" data-example="UL- FR- UF FR+ UL+">Orbit combo</button>
      <button type="button" class="btn btn--ghost" data-example="(UFR UF UFR' UF) X 6">Petal cycle</button>
      <button type="button" class="btn btn--ghost" data-example="UFR- DF UFR+ DF">Thorn 3-cycle</button>
      <button type="button" class="btn btn--ghost" data-example="UF+ UL UF-">Edge jumble</button>
    </div>
    <p class="hint hint--tight">
      2-letter edges (<code>UF</code> = 180°, <code>UF+</code>/<code>UF-</code> = ~70.5° stops);
      3-letter corners (<code>UFR</code> = 120° CW, <code>UFR'</code> = 120° CCW, <code>UFR+</code>/<code>UFR-</code> = 60° midway stops).
      Brackets group, <code>(…) X 6</code> repeats.
    </p>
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
      <span>Show all axis names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    20 turning axes with full octahedral symmetry: 12 deep Curvy-Copter spherical edge cuts and 8 deep
    Dino-style spherical corner cuts. Together they carve 92 pieces per cube (8 corners, 12 edges,
    24 tornados, and 48 chiral petals). Supports 70.5° edge jumbling plus 60° vertex-midway jumbling
    that unlocks equatorial edge turns to send petals protruding out of cube shape.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, h: PanelHandlers): Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const axisButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-axis]')];

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  axisButtons.forEach((b, axis) => {
    b.addEventListener('click', (e) => h.onAxis(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxis(axis, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverAxis(axis));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverAxis(null));
  });

  const setMode = (mode: TurnMode) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-mode]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
    modeNote.textContent = MODE_NOTES[mode];
  };
  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      const mode = b.dataset.mode as TurnMode;
      setMode(mode);
      h.onMode(mode);
    }),
  );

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
    .forEach((b) => b.addEventListener('click', () => run(b.dataset.example!)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: FlowerCopterView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as FlowerCopterView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    setMode,
    setView,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.className = 'status is-warn';
      flashTimer = window.setTimeout(() => {
        statusEl.textContent = statusText;
        statusEl.className = 'status';
      }, 1500);
    },
    update(r: PanelReport) {
      axisButtons.forEach((b, axis) => {
        const free = r.freeAxes.has(axis);
        b.classList.toggle('is-blocked', !free);
        b.setAttribute('aria-disabled', free ? 'false' : 'true');
        b.disabled = r.loading;
      });
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      host.querySelectorAll<HTMLButtonElement>('[data-action="scramble"], [data-action="reset"]').forEach((b) => {
        b.disabled = r.loading;
      });

      const status = r.loading
        ? 'Building the 92 curved pieces…'
        : r.solved
          ? 'Solved · all 20 axes free'
          : r.cube
            ? `Cube shape · ${r.moves.length} move${r.moves.length === 1 ? '' : 's'}`
            : `Out of shape (${r.outOfShape} straddling) · ${r.freeAxes.size}/20 axes free`;
      statusText = status;
      statusEl.textContent = status;
      statusEl.className = `status${r.solved && !r.loading ? ' is-solved' : ''}`;

      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = pretty(r.scramble);

      count.textContent = String(r.moves.length);
      history.innerHTML =
        r.moves.map((m) => `<span class="move">${pretty(m.name)}</span>`).join('') +
        r.redoable.map((m) => `<span class="move move--redo">${pretty(m.name)}</span>`).join('');
    },
  };
}
