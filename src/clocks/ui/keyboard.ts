export interface KeyHandlers {
  onUndo(): void;
  onRedo(): void;
  /** Turns the chosen wheel, clockwise for 1. */
  onTurn(direction: 1 | -1): void;
  onWheel(wheel: number): void;
  onFlip(): void;
}

/** Ctrl+Z and Ctrl+Y; the arrows turn the chosen wheel, a number chooses it, F turns the clock over. */
export function bindKeyboard(h: KeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.altKey) return;
    const k = e.key.toLowerCase();
    let run: (() => void) | null = null;
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') run = e.shiftKey ? h.onRedo : h.onUndo;
      else if (k === 'y') run = h.onRedo;
    } else if (k === 'arrowright') run = () => h.onTurn(1);
    else if (k === 'arrowleft') run = () => h.onTurn(-1);
    else if (k === 'f') run = h.onFlip;
    else if (/^[1-9]$/.test(k)) run = () => h.onWheel(+k - 1);
    if (!run) return;
    e.preventDefault();
    run();
  });
}
