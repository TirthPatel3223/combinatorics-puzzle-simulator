export interface KeyHandlers {
  onUndo(): void;
  onRedo(): void;
  /** Turns the grip of this key, if it has one. */
  onKey(code: string, anticlockwise: boolean): boolean;
}

/** Ctrl+Z / Ctrl+Y undo and redo; plain keys turn (turns.ts), Shift the other way. */
export function bindKeyboard(h: KeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.altKey) return;
    if (!e.ctrlKey && !e.metaKey) {
      if (!e.repeat && h.onKey(e.code, e.shiftKey)) e.preventDefault();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault();
      h.onUndo();
    } else if (k === 'y' || k === 'z') {
      e.preventDefault();
      h.onRedo();
    }
  });
}
