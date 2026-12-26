import { pace } from './scramblePace';

/**
 * The scramble card of the side panel, the same for every puzzle: the listed moves scroll inside a
 * box of fixed height, start out dimmed and light up one by one as they are played.
 */
export interface ScrambleBox {
  /**
   * Lists a scramble, or hides the card for null. A list that is already shown is left alone, so pass
   * the same array until the scramble changes. A new list starts dimmed, unless `played` says otherwise.
   */
  show(moves: readonly string[] | null, played?: number): void;
  /** How many of the listed moves have been played so far. */
  setPlayed(count: number): void;
  /** One more move has been played. Does nothing once the whole scramble has. */
  step(): void;
}

/** The card's markup. `tag` is the small print beside the title, `note` an optional line under the moves. */
export function scrambleCard(tag = '', note = ''): string {
  return /* html */ `
  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag" data-ref="scrambleTag">${tag}</span></div>
    <code class="scramble__text" data-ref="scrambleText" tabindex="0"></code>${
      note ? `\n    <p class="hint hint--tight">${note}</p>` : ''
    }
  </section>`;
}

/** Drives the card that `scrambleCard` put into `host`. */
export function createScrambleBox(host: HTMLElement): ScrambleBox {
  const card = host.querySelector<HTMLElement>('[data-ref="scrambleBox"]')!;
  const list = host.querySelector<HTMLElement>('[data-ref="scrambleText"]')!;
  let shown: readonly string[] | null = null;
  let spans: HTMLElement[] = [];
  let played = 0;

  const setPlayed = (count: number) => {
    const next = Math.max(0, Math.min(count, spans.length));
    if (next === played) return;
    for (let i = Math.min(played, next); i < Math.max(played, next); i++) {
      spans[i].classList.toggle('is-ahead', i >= next);
    }
    played = next;
    pace.at(played);
    // Keep the last played move in sight, unless the list is being read or scrolled by hand.
    if (!played || list.matches(':hover')) return;
    const last = spans[played - 1];
    const bottom = last.offsetTop + last.offsetHeight;
    if (bottom > list.scrollTop + list.clientHeight || last.offsetTop < list.scrollTop) {
      list.scrollTop = bottom - list.clientHeight / 2;
    }
  };

  return {
    show(moves, count) {
      if (moves !== shown) {
        shown = moves;
        played = 0;
        spans = (moves ?? []).map((move) => {
          const el = document.createElement('span');
          el.className = 'is-ahead';
          el.textContent = move;
          return el;
        });
        list.replaceChildren(...spans.flatMap((s) => [s, document.createTextNode(' ')]));
        card.hidden = !moves;
        pace.begin(spans.length);
        list.scrollTop = 0;
      }
      if (count !== undefined) setPlayed(count);
    },
    setPlayed,
    step: () => setPlayed(played + 1),
  };
}
