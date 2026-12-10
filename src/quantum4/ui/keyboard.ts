import { type FaceId } from '../config';

export interface QuantumKeyHandlers {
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
 * Keyboard bindings for mf8 Quantum Cube V4:
 *   U D F B R L -> turn face using active step mode (add Shift for CCW)
 *   M           -> cycle 45°/70.5° · 90° · 135°/109.5° · 180° step mode
 *   Ctrl+Z / Y  -> undo / redo
 */
export function bindQuantumKeyboard(h: QuantumKeyHandlers): void {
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
