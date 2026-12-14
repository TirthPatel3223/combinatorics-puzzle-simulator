import { CORNERS, type TurnName } from '../geometry';

export interface ExtremeKeyHandlers {
  onTurn(turn: TurnName, alternate: boolean): void;
  onToggleMode(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Physical key positions mirror the rows of turn buttons (layout independent). */
const KEY_TURNS: Record<string, TurnName> = {
  KeyQ: 'UF',
  KeyW: 'UR',
  KeyE: 'UB',
  KeyR: 'UL',
  KeyA: 'FR',
  KeyS: 'FL',
  KeyD: 'BR',
  KeyF: 'BL',
  KeyZ: 'DF',
  KeyX: 'DR',
  KeyC: 'DB',
  KeyV: 'DL',
  ...Object.fromEntries(CORNERS.map((c, i) => [`Digit${i + 1}`, c])),
};

export function bindExtremeKeyboard(h: ExtremeKeyHandlers): void {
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
    const turn = KEY_TURNS[e.code];
    if (turn) {
      e.preventDefault();
      h.onTurn(turn, e.shiftKey);
    }
  });
}
