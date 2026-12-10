import { type SliceId } from '../geometry';

export interface MixupKeyHandlers {
  onSlice(slice: SliceId, alternate: boolean): void;
  onCycleClickMode(): void;
  onPrevNext(delta: -1 | 1): void;
  onUndo(): void;
  onRedo(): void;
}

const KEY_TO_SLICE: Readonly<Record<string, SliceId>> = {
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

export function bindMixupKeyboard(h: MixupKeyHandlers): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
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
    if (e.key === '[') {
      e.preventDefault();
      h.onPrevNext(-1);
      return;
    }
    if (e.key === ']') {
      e.preventDefault();
      h.onPrevNext(1);
      return;
    }

    const upper = e.key.toUpperCase();
    if (upper === 'X') {
      e.preventDefault();
      h.onCycleClickMode();
      return;
    }
    const slice = KEY_TO_SLICE[upper];
    if (slice) {
      e.preventDefault();
      h.onSlice(slice, e.shiftKey);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
