export interface KeyHandlers {
  onTurn(part: number, anticlockwise: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Four rows of five keys, like the rows of buttons (by position, whatever the keyboard layout). */
const KEYS = ['Digit1 Digit2 Digit3 Digit4 Digit5', 'KeyQ KeyW KeyE KeyR KeyT', 'KeyA KeyS KeyD KeyF KeyG', 'KeyZ KeyX KeyC KeyV KeyB'].join(' ').split(' ');

export function bindKeyboard(h: KeyHandlers): void {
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
    if (e.code === 'KeyJ') {
      e.preventDefault();
      h.onToggleMode();
      return;
    }
    const part = KEYS.indexOf(e.code);
    if (part < 0) return;
    e.preventDefault();
    h.onTurn(part, e.shiftKey);
  });
}
