export type TurnMode = 'half' | 'jumble';

export interface ButterflowerKeyHandlers {
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Keyboard bindings: J toggles 180° / Jumble mode for edges, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindButterflowerKeyboard(h: ButterflowerKeyHandlers): void {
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
