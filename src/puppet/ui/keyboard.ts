import { type TurnAxisId } from '../config';

export interface PuppetKeyHandlers {
  onAxis(axis: TurnAxisId, alternate: boolean): void;
  onStepMode(step: 1 | 2): void;
  onToggleWide(): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_AXIS: Readonly<Record<string, TurnAxisId>> = {
  U: 'U',
  D: 'D',
  F: 'F',
  B: 'B',
  R: 'R',
  L: 'L',
  M: 'M',
  E: 'E',
  S: 'S',
};

export function bindPuppetKeyboard(h: PuppetKeyHandlers): void {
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

    if (e.key === '1' || e.key === '2') {
      e.preventDefault();
      h.onStepMode(Number(e.key) as 1 | 2);
      return;
    }
    const upper = e.key.toUpperCase();
    if (upper === 'W') {
      e.preventDefault();
      h.onToggleWide();
      return;
    }
    const ax = KEY_TO_AXIS[upper];
    if (ax) {
      e.preventDefault();
      h.onAxis(ax, e.shiftKey);
    }
  });
}
