export interface AjMorphixKeyHandlers {
  onUndo(): void;
  onRedo(): void;
}

/** Ctrl+Z / Ctrl+Y undo and redo. */
export function bindAjMorphixKeyboard(h: AjMorphixKeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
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
