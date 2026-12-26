import type { CornerId } from '../geometry';

export interface GearOctaKeyHandlers {
  onCorner(c: CornerId, anticlockwise: boolean): void;
  onUndo(): void;
  onRedo(): void;
}

/** U D F B R L turn corners (Shift = anticlockwise), Ctrl+Z / Ctrl+Y undo and redo. */
export function bindGearOctaKeyboard(h: GearOctaKeyHandlers): void {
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
    if (!e.altKey && !e.repeat && k.length === 1 && 'UDFBRL'.includes(k)) h.onCorner(k as CornerId, e.shiftKey);
  });
}
