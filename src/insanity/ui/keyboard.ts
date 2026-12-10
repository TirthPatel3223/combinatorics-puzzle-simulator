import { type AxisFaceId } from '../config';

export interface InsanityKeyHandlers {
  onAxis(axis: AxisFaceId, alternate: boolean): void;
  onStopMode(stop: 1 | 2 | 3 | 4): void;
  onCycleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_AXIS: Readonly<Record<string, AxisFaceId>> = {
  L: 'L',
  U: 'U',
  F: 'F',
  B: 'B',
  D: 'D',
  R: 'R',
};

/**
 * Keyboard bindings for Pitcher Insanity Cube:
 *   L U F B D R -> turn axis to selected stop (add Shift for CCW)
 *   1 2 3 4     -> select stop ordinal 1..4
 *   M           -> cycle stop ordinal 1..4
 *   Ctrl+Z / Y  -> undo / redo
 */
export function bindInsanityKeyboard(h: InsanityKeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }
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

    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      e.preventDefault();
      h.onStopMode(Number(e.key) as 1 | 2 | 3 | 4);
      return;
    }
    const upper = e.key.toUpperCase();
    if (upper === 'M') {
      e.preventDefault();
      h.onCycleMode();
      return;
    }
    const ax = KEY_TO_AXIS[upper];
    if (ax) {
      e.preventDefault();
      h.onAxis(ax, e.shiftKey);
    }
  });
}
