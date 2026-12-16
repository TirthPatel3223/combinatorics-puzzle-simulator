import { CORNERS, LAYER_TURNS } from '../geometry';

export interface DreidelKeyHandlers {
  onTurn(turn: string, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/**
 * U D L R F B M E S turn the faces and slices (Shift = anticlockwise), 1-8 the corners in the order
 * UFR UFL UBR UBL DFR DFL DBR DBL, C toggles Face / Corner clicks, Ctrl+Z / Ctrl+Y undo and redo.
 */
export function bindDreidelKeyboard(h: DreidelKeyHandlers): void {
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
    const key = e.key.toUpperCase();
    if (key === 'C') h.onToggleMode();
    else if ((LAYER_TURNS as readonly string[]).includes(key)) h.onTurn(key, e.shiftKey);
    else if (/^[1-8]$/.test(e.key)) h.onTurn(CORNERS[Number(e.key) - 1].turn, e.shiftKey);
  });
}
