export type TurnMode = 'half' | 'jumble';
export type LayerMode = 'outer' | 'wide';

export interface MasterCloverKeyHandlers {
  onToggleMode(): void;
  onToggleLayer(): void;
  onUndo(): void;
  onRedo(): void;
}

/** J toggles 180° / jumble turns, W toggles outer / wide layer, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindMasterCloverKeyboard(h: MasterCloverKeyHandlers): void {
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
    else if (e.key.toLowerCase() === 'w') h.onToggleLayer();
  });
}
