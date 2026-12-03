import type { MoveToken } from '../moves';

export interface CrazyBadKeyHandlers {
  onMove(token: MoveToken, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_TOKEN: Readonly<Record<string, MoveToken>> = {
  U: 'U',
  W: 'Uw',
  D: 'D',
  R: 'R',
  L: 'L',
  F: 'F',
  B: 'B',
};

/**
 * Keyboard bindings:
 *   U D R L F B -> face turns (W -> Uw top 2 layers); add Shift for CCW (').
 *   M           -> toggle 90° / 180° step mode.
 *   Ctrl+Z / Y  -> undo / redo.
 */
export function bindCrazyBadKeyboard(h: CrazyBadKeyHandlers): void {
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
      h.onToggleMode();
      return;
    }
    const token = KEY_TO_TOKEN[upper];
    if (token) {
      e.preventDefault();
      h.onMove(token, e.shiftKey);
    }
  });
}
