export interface DodecaKeyHandlers {
  /** The face of that name. */
  onFace(letter: string, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** U F R L D B turn faces (Shift = anticlockwise), J switches how far a click turns, Ctrl+Z / Ctrl+Y undo and redo. */
export function bindDodecaKeyboard(h: DodecaKeyHandlers): void {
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
    else if ('UFRLDB'.includes(k)) h.onFace(k, e.shiftKey);
  });
}
