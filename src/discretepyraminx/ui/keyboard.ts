import { EDGE_NAMES } from '../geometry';

export interface DiscreteKeyHandlers {
  onMove(label: string): void;
  onUndo(): void;
  onRedo(): void;
}

/** Physical key positions: the home-row-ish keys turn the six bars, the bottom row the six core halves. */
const BAR_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD'];
const CORE_KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN'];

export function bindDiscreteKeyboard(h: DiscreteKeyHandlers): void {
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
    const bar = BAR_KEYS.indexOf(e.code);
    if (bar >= 0) {
      e.preventDefault();
      h.onMove(EDGE_NAMES[bar] + (e.shiftKey ? '-' : '+'));
      return;
    }
    const core = CORE_KEYS.indexOf(e.code);
    if (core >= 0) {
      e.preventDefault();
      h.onMove('*' + EDGE_NAMES[core] + (e.shiftKey ? "'" : ''));
    }
  });
}
