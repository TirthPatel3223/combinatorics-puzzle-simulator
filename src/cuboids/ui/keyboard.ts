export interface CuboidKeyHandlers {
  onMove(token: string, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
  onStepCuboid(delta: -1 | 1): void;
}

const FACE_KEYS = new Set(['U', 'D', 'R', 'L', 'F', 'B']);

/**
 * Keyboard shortcuts for the Cuboids gallery:
 *   U D R L F B  -> outer face turns (if present on current cuboid); hold Shift for CCW (').
 *   M            -> toggle 90° / 180° turn step mode.
 *   [ / ]        -> previous / next cuboid model in the catalog.
 *   Ctrl+Z / Y   -> undo / redo.
 */
export function bindCuboidKeyboard(h: CuboidKeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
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
    if (e.key === '[') {
      e.preventDefault();
      h.onStepCuboid(-1);
      return;
    }
    if (e.key === ']') {
      e.preventDefault();
      h.onStepCuboid(1);
      return;
    }
    const upper = e.key.toUpperCase();
    if (upper === 'M') {
      e.preventDefault();
      h.onToggleMode();
      return;
    }
    if (FACE_KEYS.has(upper)) {
      e.preventDefault();
      h.onMove(upper, e.shiftKey);
    }
  });
}
