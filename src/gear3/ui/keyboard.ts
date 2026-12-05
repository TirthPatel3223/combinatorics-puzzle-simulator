import { FACES, type Face } from '../geometry';

export interface Gear3KeyboardHandlers {
  onFace(face: Face, ccw: boolean): void;
  onUndo(): void;
  onRedo(): void;
  onStepPuzzle(delta: -1 | 1): void;
}

const KEY_FACE = new Map<string, Face>(FACES.map((f) => [f.toLowerCase(), f]));

export function bindGear3Keyboard(h: Gear3KeyboardHandlers): void {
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

    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'z') {
        e.preventDefault();
        if (e.shiftKey) h.onRedo();
        else h.onUndo();
      } else if (k === 'y') {
        e.preventDefault();
        h.onRedo();
      }
      return;
    }

    if (e.altKey) return;
    if (e.key === '[') {
      e.preventDefault();
      h.onStepPuzzle(-1);
      return;
    }
    if (e.key === ']') {
      e.preventDefault();
      h.onStepPuzzle(1);
      return;
    }

    const face = KEY_FACE.get(e.key.toLowerCase());
    if (face) {
      e.preventDefault();
      h.onFace(face, e.shiftKey);
    }
  });
}
