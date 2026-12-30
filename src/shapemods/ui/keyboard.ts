export interface KeyHandlers {
  onUndo(): void;
  onRedo(): void;
  /** The Squares: U and D turn a layer, S slices, W and A along the other cuts; C and V turn the circles or the inner layers, where there are any. */
  onKey?: (grip: 'U' | 'D' | '/' | '|' | '\\' | 'u' | 'd', anticlockwise: boolean) => void;
}

/** Ctrl+Z / Ctrl+Y undo and redo; `/` opens the puzzle library, so the slice is S. */
export function bindKeyboard(h: KeyHandlers): void {
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.altKey) return;
    const k = e.key.toLowerCase();
    if (!e.ctrlKey && !e.metaKey) {
      const grip = ({ u: 'U', d: 'D', s: '/', w: '|', a: '\\', c: 'u', v: 'd' } as const)[k];
      if (grip && h.onKey) {
        e.preventDefault();
        h.onKey(grip, e.shiftKey);
      }
      return;
    }
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault();
      h.onUndo();
    } else if (k === 'y' || k === 'z') {
      e.preventDefault();
      h.onRedo();
    }
  });
}
