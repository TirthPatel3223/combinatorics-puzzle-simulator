import type { EdgeName } from '../geometry';

export interface DecethKeyHandlers {
  onEdge(edge: EdgeName, alternate: boolean): void;
  onToggleMode(): void;
  onToggleLayer(): void;
  onUndo(): void;
  onRedo(): void;
}

/** Physical key positions mirror the three rows of edge buttons (layout independent). */
const KEY_EDGES: Record<string, EdgeName> = {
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
};

export function bindDecethKeyboard(h: DecethKeyHandlers): void {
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
    const edge = KEY_EDGES[e.code];
    if (edge) h.onEdge(edge, e.shiftKey);
    else if (e.code === 'KeyJ') h.onToggleMode();
    else if (e.code === 'KeyM') h.onToggleLayer();
    else return;
    e.preventDefault();
  });
}
