import { CALVINS, CRAZYBAD, DISCLAIMER_HTML, TOM } from '../../ui/credits';
import { CAP_TOKEN_FOR_FACE, MOVE_SPECS, type MoveToken } from '../moves';
import { formatMove } from '../notation';
import type { CrazyBadReport, Move } from '../state';

export type TurnStepMode = 'quarter' | 'half';
export type CrazyBadView = 'corner' | 'face' | 'edge';

export interface CrazyBadPanelHandlers {
  onMode(mode: TurnStepMode): void;
  /** A slice button; `alternate` = Shift-click or right-click (CCW in 90° mode). */
  onMoveButton(token: MoveToken, alternate: boolean): void;
  onHoverMove(token: MoveToken | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was applied. */
  onAlgorithm(text: string): string | null;
  onView(view: CrazyBadView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface CrazyBadPanelView {
  readonly mode: TurnStepMode;
  readonly moves: readonly Move[];
  readonly redoable: readonly Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
  readonly report: CrazyBadReport;
}

export interface CrazyBadPanel {
  update(view: CrazyBadPanelView): void;
  setView(view: CrazyBadView): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cuboid: svg('<path d="M12 2 20 6.2v11.6L12 22l-8-4.2V6.2Z"/><path d="M4.2 6.4 12 10.6l7.8-4.2M12 10.6V22"/><path d="M4.2 10.2 12 14.4l7.8-4.2"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const Y_TOKENS: readonly MoveToken[] = ['U', '2U', 'Uw', '3U', '2D', 'D'];
const X_TOKENS: readonly MoveToken[] = ['L', '2L', '2R', 'R'];
const Z_TOKENS: readonly MoveToken[] = ['F', '2F', '2B', 'B'];

function btn(token: MoveToken): string {
  return `<button type="button" class="mv mv--slice" data-token="${token}" title="${token} — ${MOVE_SPECS[token].label}">${token}</button>`;
}

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cuboid}<span>${CALVINS} · ${CRAZYBAD}</span></p>
    <h1 class="brand__title">CrazyBad 4×4×5</h1>
    <p class="brand__meta">2018 · 60 × 60 × 75 mm · 72 pieces · center-shifted</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">
        <button type="button" data-mode="quarter" title="Click = 90° CW, Shift-click / right-click = 90° CCW">90°</button>
        <button type="button" data-mode="half" title="Each turn is a 180° half-turn (M)">180°</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>

    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">Top – Bottom (5 layers)</span><span class="tag" data-ref="capTag">U free</span></div>
      <div class="face-grid">${Y_TOKENS.map(btn).join('')}</div>
    </div>
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">Left – Right (4 layers)</span></div>
      <div class="face-grid face-grid--4">${X_TOKENS.map(btn).join('')}</div>
    </div>
    <div class="slice-group">
      <div class="slice-group__head"><span class="edge-row__label">Front – Back (4 layers)</span></div>
      <div class="face-grid face-grid--4">${Z_TOKENS.map(btn).join('')}</div>
    </div>
    <div class="slice-group" data-ref="altCapRow" hidden>
      <div class="slice-group__head"><span class="edge-row__label">Unlocked cap layer</span></div>
      <div class="btn-row"><button type="button" class="mv mv--slice" data-ref="altCapBtn"></button></div>
    </div>

    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a face to turn it (Shift-click or right-click for ′).
      The 4×5 side axes pass through the 4×4×4 core centre (between layers 2 and 3), so turning <code>R</code> or <code>R2</code>
      swings the 5th top layer out of the puzzle and bandages <code>U</code> and <code>2U</code>.
      Keys <kbd>U</kbd> <kbd>W</kbd>(Uw) <kbd>D</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>F</kbd> <kbd>B</kbd>, <kbd>M</kbd> toggles 90°/180°.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">cap-swap algs · 4×4×4 shape-shift</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="R2 D R2 D2 F2 D R2 U" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">Supports <code>U 2U Uw 3U 3Uw 2D Dw D</code>, <code>R 2R Rw 2L Lw L</code>,
      <code>F 2F Fw 2B Bw B</code>, plus <code>Dc Rc Lc Fc Bc</code> when all 16 caps gather on that face.
      Try <code>R2</code> to protrude the top layer below the bottom face and bandage <code>U</code>,
      <code>R2 D R2 D2 F2 D R2 U</code> to swap adjacent cap corners/edges while keeping cuboid shape, or
      <code>2R2 D 2R2 D2 2F2 D 2R2 U</code> to split wing pairs and swap inner cap centers.</p>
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
      <span>Show face labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">Designed by ${CRAZYBAD} and mass-produced by ${CALVINS} (2018) on ${TOM}’s 4×4×6 cuboid
    mechanism with one outer 4×4 layer removed. The 4×4×4 core turns freely on all 12 slices while the 16 extended cap
    pieces lock to their core hosts whenever fewer than all 16 form a complete 4×4 outer layer.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createCrazyBadPanel(host: HTMLElement, h: CrazyBadPanelHandlers): CrazyBadPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const status = ref('status');
  const modeNote = ref('modeNote');
  const capTag = ref('capTag');
  const altCapRow = ref('altCapRow');
  const altCapBtn = ref<HTMLButtonElement>('altCapBtn');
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
  let altToken: MoveToken | null = null;

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as TurnStepMode)),
  );

  const wireMoveBtn = (b: HTMLButtonElement, getToken: () => MoveToken | null) => {
    b.addEventListener('click', (e) => {
      const t = getToken();
      if (t) h.onMoveButton(t, e.shiftKey);
    });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const t = getToken();
      if (t) h.onMoveButton(t, true);
    });
    b.addEventListener('pointerenter', () => {
      const t = getToken();
      if (t) h.onHoverMove(t);
    });
    b.addEventListener('pointerleave', () => h.onHoverMove(null));
    b.addEventListener('focus', () => {
      const t = getToken();
      if (t) h.onHoverMove(t);
    });
    b.addEventListener('blur', () => h.onHoverMove(null));
  };

  host.querySelectorAll<HTMLButtonElement>('[data-token]').forEach((b) => {
    const token = b.dataset.token as MoveToken;
    wireMoveBtn(b, () => token);
  });
  wireMoveBtn(altCapBtn, () => altToken);

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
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
    b.addEventListener('click', () => h.onView(b.dataset.view as CrazyBadView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: CrazyBadView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (r: CrazyBadReport): string => {
    if (r.solved) return 'Solved ✓ · U cap layer free';
    if (r.cuboidShape) {
      if (r.activeCapFace === 'U') return '4×4×5 cuboid shape ✓ · U cap layer free';
      const capTok = CAP_TOKEN_FOR_FACE[r.activeCapFace!];
      return `4×4×5 cuboid shape ✓ (caps on ${r.activeCapFace}) · ${capTok} unlocked`;
    }
    return `Shape-shifted: ${r.capsOffTop} cap${r.capsOffTop === 1 ? '' : 's'} off top (${r.capFacesUsed} faces) · U & 2U bandaged`;
  };

  return {
    setView,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = lastStatus;
        status.classList.remove('is-alert');
      }, 2800);
    },
    update(v: CrazyBadPanelView) {
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
        b.classList.toggle('is-on', b.dataset.mode === v.mode),
      );
      modeNote.textContent =
        v.mode === 'quarter'
          ? 'Click any slice for 90° CW; Shift-click or right-click for 90° CCW (′).'
          : 'Click any slice for a 180° half-turn (great for seeing R2 shift the top layer to the bottom).';

      const suf = v.mode === 'half' ? '2' : '';
      const r = v.report;
      capTag.textContent = r.topBandaged ? 'U bandaged' : 'U free';
      capTag.classList.toggle('tag--danger', r.topBandaged);

      host.querySelectorAll<HTMLButtonElement>('[data-token]').forEach((b) => {
        const t = b.dataset.token as MoveToken;
        const blocked = (t === 'U' || t === '2U') && r.topBandaged;
        b.classList.toggle('is-blocked', blocked);
        b.textContent = `${t}${suf}`;
        b.title = blocked
          ? `${t} — bandaged (${r.capsOffTop} of 16 caps off top)`
          : `${t}${suf} — ${MOVE_SPECS[t].label}`;
      });

      if (r.activeCapFace && r.activeCapFace !== 'U') {
        altToken = CAP_TOKEN_FOR_FACE[r.activeCapFace];
        altCapRow.hidden = false;
        altCapBtn.textContent = `${altToken}${suf}`;
        altCapBtn.title = `${altToken}${suf} — ${MOVE_SPECS[altToken].label} (all 16 caps on ${r.activeCapFace})`;
      } else {
        altToken = null;
        altCapRow.hidden = true;
      }

      lastStatus = statusText(r);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', r.solved || r.cuboidShape);

      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.hidden = !v.scramble;
      scrambleText.textContent = v.scramble ?? '';
      count.textContent = String(v.moves.length);
      history.replaceChildren(
        ...v.moves.map((m) => chip(formatMove(m), false)),
        ...v.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Try R2 to see the center-shifted protrusion and U bandaging!';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}
