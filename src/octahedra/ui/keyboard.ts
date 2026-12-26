export interface OctaKeyHandlers {
  /** U D F B R L: the face of that name, where the puzzle has one that turns. */
  onFace(letter: string, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** U D F B R L turn faces (Shift = anticlockwise), J switches what clicks turn, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindOctaKeyboard(h: OctaKeyHandlers): void {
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
    if (e.altKey || e.repeat || k.length !== 1) return;
    if (k === 'J') h.onToggleMode();
    else if ('UDFBRL'.includes(k)) h.onFace(k, e.shiftKey);
  });
}
