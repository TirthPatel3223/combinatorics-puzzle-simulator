import { CORNERS } from '../geometry';
import { SPIN } from '../notation';

export interface KeyHandlers {
  onTurn(corner: number, dir: 1 | -1): void;
  onUndo(): void;
  onRedo(): void;
}

/** 1 to 8 turn the corners in the order of the buttons, G runs the gears (Shift = the other way), Ctrl+Z / Ctrl+Y undo and redo. */
export function bindKeyboard(h: KeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const k = e.key.toUpperCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const redo = k === 'Y' || (k === 'Z' && e.shiftKey);
      if (!redo && k !== 'Z') return;
      e.preventDefault();
      if (redo) h.onRedo();
      else h.onUndo();
      return;
    }
    if (e.altKey || e.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    if (!digit && k !== 'G') return;
    h.onTurn(digit ? (Number(digit[1]) - 1) % CORNERS.length : SPIN, e.shiftKey ? -1 : 1);
  });
}
