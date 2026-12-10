import { type FaceId } from '../config';

export interface SunKeyHandlers {
  onFace(face: FaceId, alternate: boolean): void;
  onCycleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_FACE: Readonly<Record<string, FaceId>> = {
  U: 'U',
  D: 'D',
  F: 'F',
  B: 'B',
  R: 'R',
  L: 'L',
};

/**
 * Keyboard bindings for mf8 Sun Cube / Bandaged Sun Cube:
 *   U D F B R L -> turn face using active step mode (add Shift for CCW)
 *   M           -> cycle 45° / 90° / 180° step mode
 *   Ctrl+Z / Y  -> undo / redo
 */
export function bindSunKeyboard(h: SunKeyHandlers): void {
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
    const upper = e.key.toUpperCase();
    if (upper === 'M') {
      e.preventDefault();
      h.onCycleMode();
      return;
    }
    const face = KEY_TO_FACE[upper];
    if (face) {
      e.preventDefault();
      h.onFace(face, e.shiftKey);
    }
  });
}
