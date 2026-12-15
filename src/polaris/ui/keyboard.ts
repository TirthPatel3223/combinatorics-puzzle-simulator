import { CORNERS, type CornerDef } from '../geometry';

export interface PolarisKeyHandlers {
  onCornerKey(corner: CornerDef, alternate: boolean): void;
  onCycleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

const DIGIT_CORNER: Readonly<Record<string, CornerDef>> = Object.fromEntries(
  CORNERS.map((c, i) => [`Digit${i + 1}`, c]),
);

export function bindPolarisKeyboard(h: PolarisKeyHandlers): void {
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

    if (e.code === 'KeyM') {
      e.preventDefault();
      h.onCycleMode();
      return;
    }

    const corner = DIGIT_CORNER[e.code];
    if (corner) {
      e.preventDefault();
      h.onCornerKey(corner, e.shiftKey);
    }
  });
}
