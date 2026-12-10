export type StopChoice = '1' | '2' | '3';

export interface ShuangFeiYanKeyHandlers {
  onStop(choice: StopChoice): void;
  onUndo(): void;
  onRedo(): void;
}

/** Keyboard bindings: keys 1 2 3 pick the stop index, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindShuangFeiYanKeyboard(h: ShuangFeiYanKeyHandlers): void {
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
  });
}
