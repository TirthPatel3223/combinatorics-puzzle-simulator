export type StopChoice = '1' | '2';

export interface SunflowerKeyHandlers {
  onStop(choice: StopChoice): void;
  onToggle(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Keyboard bindings: keys 1 / 2 or J pick shallow (~62.8°) vs deep (~148.6°), Ctrl+Z / Ctrl+Y undo and redo. */
export function bindSunflowerKeyboard(h: SunflowerKeyHandlers): void {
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
    if (e.key === '1' || e.key === '2') h.onStop(e.key);
    else if (e.key.toLowerCase() === 'j') h.onToggle();
  });
}
