export type TurnMode = 'half' | 'jumble';

export interface FlowerCopterKeyHandlers {
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Keyboard bindings: J toggles Normal / Jumble mode, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindFlowerCopterKeyboard(h: FlowerCopterKeyHandlers): void {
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
    if (e.key.toLowerCase() === 'j') h.onToggleMode();
  });
}
