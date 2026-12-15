import type { SliceId } from '../geometry';

export interface HexKeyHandlers {
  onSlice(slice: SliceId, alternate: boolean): void;
  onUndo(): void;
  onRedo(): void;
}

/**
 * Keyboard: 1–6 turn the six middle slices M1–M6 (Shift for anticlockwise),
 * Ctrl+Z / Ctrl+Y undo and redo.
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
    if (e.code >= 'Digit1' && e.code <= 'Digit6') {
      e.preventDefault();
      const idx = Number(e.code.slice(5));
      h.onSlice(`M${idx}` as SliceId, e.shiftKey);
    }
  });
}
