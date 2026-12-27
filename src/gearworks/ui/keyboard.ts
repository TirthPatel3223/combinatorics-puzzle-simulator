import type { Move } from '../machine';

export interface KeyHandlers {
  onTurn(m: Move): void;
  onUndo(): void;
  onRedo(): void;
}

/** The names of the turns on their own letters, or 1 to 8 for corners (Shift = the other way); Ctrl+Z / Ctrl+Y undo and redo. */
export function bindKeyboard(names: readonly string[], h: KeyHandlers): void {
  const letters = names.every((n) => n.length === 1);
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const k = e.key.toUpperCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const redo = k === 'Y' || (k === 'Z' && e.shiftKey);
      if (!redo && k !== 'Z') return;
      e.preventDefault();
      if (redo) h.onRedo();
      else h.onUndo();
      return;
    }
    if (e.altKey || e.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const name = letters ? names.find((n) => n === k) : digit ? names[Number(digit[1]) - 1] : undefined;
    if (name) h.onTurn({ name, n: e.shiftKey ? -1 : 1 });
  });
}
