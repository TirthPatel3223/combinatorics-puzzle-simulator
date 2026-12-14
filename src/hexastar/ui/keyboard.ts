import type { LayerId } from '../geometry';

export interface HexKeyHandlers {
  onLayer(layer: LayerId, alternate: boolean): void;
  onCycleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/**
 * Keyboard: U E D turn the top layer, the middle slice and the bottom layer (Shift for the other way),
 * M cycles the turn angle, Ctrl+Z / Ctrl+Y undo and redo.
 */
export function bindHexKeyboard(h: HexKeyHandlers): void {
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
    const upper = e.key.toUpperCase();
    if (upper === 'M') {
      e.preventDefault();
      h.onCycleMode();
    } else if (upper === 'U' || upper === 'E' || upper === 'D') {
      e.preventDefault();
      h.onLayer(upper, e.shiftKey);
    }
  });
}
