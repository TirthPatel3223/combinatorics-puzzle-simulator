/** What a panel tells about its turn buttons, for the tiles (turnTiles.ts) to show. */

type Triple = readonly [number, number, number];

/**
 * Red where a click cannot turn anything now. `back`: whether that holds for the other way round (Shift-click), which has a
 * button of its own in the tile.
 */
export function markBlocked(button: HTMLElement, blocked: boolean, back = blocked): void {
  button.classList.toggle('is-blocked', blocked);
  const other = back ? 'blocked' : 'open';
  if (button.dataset.other !== other) button.dataset.other = other;
}

/** The line a button's part turns about, outwards, and a point of it if it misses the middle of the puzzle. */
export function markAxis(button: HTMLElement, axis: Triple, centre?: Triple): void {
  button.dataset.about = [...axis, ...(centre ?? [])].join(' ');
}

export function axisOf(button: HTMLElement): { axis: Triple; centre?: Triple } | undefined {
  const n = button.dataset.about?.split(' ').map(Number);
  return n && { axis: [n[0], n[1], n[2]], centre: n.length > 3 ? [n[3], n[4], n[5]] : undefined };
}
