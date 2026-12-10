import type { MechFace } from '../geometry';

export interface DuoKeyHandlers {
  onFace(face: MechFace, counterClockwise: boolean): void;
  /** Whole face -> thin outer -> thin inner. */
  onCycleLayer(): void;
  /** Quarter turns <-> half turns. */
  onToggleHalf(): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_FACE: Readonly<Record<string, MechFace>> = { U: 'U', D: 'D', R: 'R', L: 'L', F: 'F', B: 'B' };

export function bindDuoKeyboard(h: DuoKeyHandlers): void {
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
    const face = KEY_TO_FACE[upper];
    if (face) {
      e.preventDefault();
      h.onFace(face, e.shiftKey);
    } else if (upper === 'M') {
      e.preventDefault();
      h.onCycleLayer();
    } else if (upper === 'H') {
      e.preventDefault();
      h.onToggleHalf();
    }
  });
}
