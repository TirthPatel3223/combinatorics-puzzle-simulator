export type StopChoice = '1' | '2' | '3' | 'star';

export interface AndromedaKeyHandlers {
  onStop(choice: StopChoice): void;
  onUndo(): void;
  onRedo(): void;
}

/**
 * 1 2 3 choose the stop, 4 or * the in-between one; Ctrl+Z / Ctrl+Y undo and redo. (24 axes are
 * too many for single keys: turn them by clicking, with the buttons, or in the algorithm box.)
 */
export function bindAndromedaKeyboard(h: AndromedaKeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        h.onUndo();
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        h.onRedo();
      }
      return;
    }
    if (e.altKey || e.repeat) return;
    if (e.key === '1' || e.key === '2' || e.key === '3') h.onStop(e.key);
    else if (e.key === '4' || e.key === '*') h.onStop('star');
  });
}
