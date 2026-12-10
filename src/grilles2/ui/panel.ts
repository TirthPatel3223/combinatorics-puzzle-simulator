import { DISCLAIMER_HTML } from '../../ui/credits';
import { FACE_IDS, type FaceId, PUZZLE_INFO } from '../config';
import { CORNERS, type Move, type TurnDir } from '../geometry';
import { STICKER_COUNT, VISIBLE_PIECE_COUNT } from '../pieces';
import { ALGORITHMS } from '../notation';

export type GrillesView = 'corner' | 'top' | 'front' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly wrongStickers: number;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** The current scramble, or null. */
  readonly scramble: readonly ScrambleRun[] | null;
  /** How far the scramble has played, or null when it is not playing. */
  readonly scrambling: { readonly done: number; readonly total: number } | null;
}

/** A run of scramble turns: random ones, or one named algorithm. */
export interface ScrambleRun {
  readonly algorithm: string | null;
  readonly moves: readonly string[];
}

export interface PanelHandlers {
  onTurn(move: Move): void;
  onHover(move: Move | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: GrillesView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** Update only the scramble's progress line (called after every one of its turns). */
  progress(done: number, total: number): void;
  setView(view: GrillesView): void;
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

const pretty = (move: string) => move.replace(/'/g, '′');

function template(): string {
  const faceButtons = (dir: TurnDir) =>
    FACE_IDS.map((f) => {
      const turn = dir > 0 ? 'clockwise' : 'counter-clockwise';
      return `<button type="button" class="mv" data-face="${f}" data-dir="${dir}" aria-label="${f} face ${turn}">${f}${dir < 0 ? '′' : ''}</button>`;
    }).join('');

  const cornerRow = (label: string, first: number, dir: TurnDir) => {
    const buttons = CORNERS.slice(first, first + 4)
      .map((c, k) => {
        const turn = dir > 0 ? 'clockwise' : 'counter-clockwise';
        return `<button type="button" class="mv mv--slice" data-corner="${first + k}" data-dir="${dir}" data-name="${c.name}" aria-label="${c.name} deep ${turn}">${c.name}${dir < 0 ? '′' : ''}</button>`;
      })
      .join('');
    return `<div class="edge-row"><span class="edge-row__label">${label}</span>${buttons}</div>`;
  };

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>MF8</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.sizeMm} mm · ${VISIBLE_PIECE_COUNT} pieces · ${STICKER_COUNT} stickers · face and corner turns</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn a face</h2>
    </div>
    <div class="edge-grid">
      <div class="edge-row edge-row--six"><span class="edge-row__label">Face ↻</span>${faceButtons(1)}</div>
      <div class="edge-row edge-row--six"><span class="edge-row__label">Face ↺</span>${faceButtons(-1)}</div>
    </div>
  </section>

  <section class="card" aria-labelledby="h-corner">
    <div class="card__head">
      <h2 id="h-corner" class="eyebrow eyebrow--flush">Turn a corner</h2>
    </div>
    <div class="seg seg--depth" role="group" aria-label="Turn depth">
      <button type="button" class="is-on" data-depth="deep">Deep (UFR)</button>
      <button type="button" data-depth="tip">Tip (ufr)</button>
    </div>
    <div class="edge-grid">
      ${cornerRow('Top ↻', 0, 1)}
      ${cornerRow('Top ↺', 0, -1)}
      ${cornerRow('Bot ↻', 4, 1)}
      ${cornerRow('Bot ↺', 4, -1)}
    </div>
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <p class="hint">Click a piece to turn the face or corner nearest to it; Shift-click or right-click turns
      it back. Drag or two-finger swipe to rotate the view, pinch to zoom. Turns are clockwise as seen from
      the face or corner.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag" data-ref="scrambleCount"></span></div>
    <code class="scramble__text scramble__text--long scramble__text--groups" data-ref="scrambleText" tabindex="0"></code>
    <p class="hint hint--tight">These turns, from solved, give exactly this position. Shaded groups in
      brackets are solving algorithms aimed at random places; the rest are random turns. Capitals are face
      turns or deep corner turns, small letters turn a corner tip.</p>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="R U R′ U′ (UFR ufr)3" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div class="btn-row">
      ${ALGORITHMS.map((a, i) => `<button type="button" class="btn btn--ghost" data-example="${i}" title="${a.text.replace(/'/g, '′')}: ${a.effect}">${a.name}</button>`).join('')}
    </div>
    <p class="hint hint--tight">A face turn is one letter (<code>R</code>, <code>U2</code>, <code>F′</code>).
      A corner is named by its three faces (<code>UFR</code> deep, <code>ufr</code> tip). <code>(…)3</code>
      repeats, <code>[X, Y]</code> means X Y X′ Y′.</p>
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
      <button type="button" data-view="top">Top</button>
      <button type="button" data-view="front">Front</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show all corner names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    A 3×3 cube whose eight corners also turn, at two depths. The cut lines are fitted to photos of the
    real puzzle. The algorithms are the ones solvers use for it, from twistypuzzling’s tutorial.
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
  const scrambleCount = ref('scrambleCount');
  /** One element per scramble turn, with the name of its algorithm. */
  let turns: { el: HTMLElement; algorithm: string | null }[] = [];
  let shown: readonly ScrambleRun[] | null = null;

  const showScramble = (runs: readonly ScrambleRun[]) => {
    shown = runs;
    turns = [];
    scrambleText.replaceChildren();
    for (const run of runs) {
      const group = document.createElement('span');
      if (run.algorithm) {
        group.className = 'scramble__alg';
        group.title = run.algorithm;
        group.append('(');
      }
      run.moves.forEach((m, i) => {
        const el = document.createElement('span');
        el.className = 'scramble__turn';
        el.textContent = pretty(m);
        if (i) group.append(' ');
        group.append(el);
        turns.push({ el, algorithm: run.algorithm });
      });
      if (run.algorithm) group.append(')');
      scrambleText.append(group, ' ');
    }
    scrambleCount.textContent = `${turns.length} turns from solved`;
    scrambleText.scrollTop = 0;
  };

  /** Mark the turn being played (-1 for none) and keep it in sight inside the list's own box. */
  let lit: HTMLElement | null = null;
  const markTurn = (index: number) => {
    lit?.classList.remove('is-now');
    lit = turns[index]?.el ?? null;
    if (!lit) return;
    lit.classList.add('is-now');
    const box = scrambleText.getBoundingClientRect();
    const at = lit.getBoundingClientRect();
    if (at.bottom > box.bottom || at.top < box.top) scrambleText.scrollTop += at.top - box.top - box.height / 2;
  };
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let depth: 'tip' | 'deep' = 'deep';

  host.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => {
    const face = b.dataset.face as FaceId;
    const dir = Number(b.dataset.dir) as TurnDir;
    const move: Move = { kind: 'face', face, dir };
    b.addEventListener('click', () => h.onTurn(move));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover(move));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });

  const turnButtons = host.querySelectorAll<HTMLButtonElement>('[data-corner]');
  turnButtons.forEach((b) => {
    const corner = Number(b.dataset.corner);
    const dir = Number(b.dataset.dir) as TurnDir;
    const move = (): Move => ({ kind: 'corner', corner, depth, dir });
    b.addEventListener('click', () => h.onTurn(move()));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHover(move()));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHover(null));
  });
  const depthButtons = host.querySelectorAll<HTMLButtonElement>('[data-depth]');
  depthButtons.forEach((b) =>
    b.addEventListener('click', () => {
      depth = b.dataset.depth as 'tip' | 'deep';
      depthButtons.forEach((other) => other.classList.toggle('is-on', other === b));
      turnButtons.forEach((t) => {
        const name = depth === 'tip' ? t.dataset.name!.toLowerCase() : t.dataset.name!;
        const back = Number(t.dataset.dir) < 0;
        t.textContent = name + (back ? '′' : '');
        t.setAttribute('aria-label', `${t.dataset.name} ${depth} ${back ? 'counter-clockwise' : 'clockwise'}`);
      });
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
    .forEach((b) => b.addEventListener('click', () => run(ALGORITHMS[Number(b.dataset.example)].text)));
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: GrillesView) => {
    host
      .querySelectorAll<HTMLButtonElement>('[data-view]')
      .forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  };
  host
    .querySelectorAll<HTMLButtonElement>('[data-view]')
    .forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as GrillesView)));

  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  const progress = (done: number, total: number) => {
    // `done` turns are finished: the next one is in motion.
    const algorithm = turns[done]?.algorithm;
    statusEl.textContent = `Scrambling… turn ${Math.min(done + 1, total)} of ${total}${algorithm ? ` · ${algorithm}` : ''}`;
    markTurn(done);
  };

  return {
    setView,
    progress,
    update(r: PanelReport) {
      statusEl.textContent = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : `Scrambled · ${r.wrongStickers} of ${STICKER_COUNT} stickers off their face`;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble && r.scramble !== shown) showScramble(r.scramble);
      if (r.scrambling) progress(r.scrambling.done, r.scrambling.total);
      else markTurn(-1);
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;

      count.textContent = String(r.moves.length);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
