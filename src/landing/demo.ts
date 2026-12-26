import { type Demo, DEMOS } from './content';

/**
 * The live puzzle in the hero: a real puzzle page in an iframe (`&embed=1` hides everything but the
 * puzzle), so switching puzzles throws the old one away completely. It is same-origin, so the buttons
 * here press the hidden panel's own buttons.
 */

export type DemoStep = 'look' | 'turn' | 'back';

interface DemoOptions {
  readonly base: string;
  /** The visitor did one of the things the hero explains. */
  onStep(step: DemoStep): void;
}

const DRAG_PX = 24;
const POLL_MS = 100;
const GIVE_UP_MS = 30_000;

export function mountDemo(host: HTMLElement, { base, onStep }: DemoOptions): void {
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-demo="${name}"]`)!;
  const stage = ref('stage');
  const poster = ref<HTMLImageElement>('poster');
  const status = ref('status');
  const name = ref('name');
  const openLink = ref<HTMLAnchorElement>('open');
  const actions = [...host.querySelectorAll<HTMLButtonElement>('[data-press]')];
  const picks = [...host.querySelectorAll<HTMLButtonElement>('[data-pick]')];
  let frame: HTMLIFrameElement | null = null;

  const press = (action: string) =>
    frame?.contentDocument?.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)?.click();

  function show(demo: Demo): void {
    frame?.remove();
    const f = document.createElement('iframe');
    frame = f;
    f.className = 'lp-demo__frame';
    f.title = `${demo.name}, a 3D puzzle you can turn`;
    f.src = `?${demo.query}&embed=1&theme=${document.documentElement.dataset.theme}`;
    stage.classList.remove('is-ready');
    stage.append(f);
    poster.src = `${base}landing/${demo.picture}.webp`;
    status.textContent = `Loading the ${demo.name}…`;
    name.textContent = demo.name;
    openLink.href = `?${demo.query}`;
    actions.forEach((b) => (b.disabled = true));
    picks.forEach((b) => b.setAttribute('aria-pressed', String(DEMOS[Number(b.dataset.pick)] === demo)));

    const started = performance.now();
    const poll = () => {
      if (frame !== f) return; // the visitor picked another one
      const doc = f.contentDocument;
      if (doc && isBuilt(doc)) {
        // Give the 3D view two frames to draw before it replaces the picture.
        f.contentWindow!.requestAnimationFrame(() => f.contentWindow?.requestAnimationFrame(() => ready(f, doc)));
      } else if (performance.now() - started < GIVE_UP_MS) {
        setTimeout(poll, POLL_MS);
      } else {
        status.textContent = `The ${demo.name} didn’t load. Its own page may still work.`;
      }
    };
    poll();
  }

  /**
   * True once the puzzle can be turned. The page appears before some puzzles have built their pieces;
   * until then the algorithm box answers "Still building…", so ask it with an empty algorithm.
   */
  function isBuilt(doc: Document): boolean {
    const form = doc.querySelector<HTMLInputElement>('[data-ref="alg"]')?.form;
    if (!form || !doc.querySelector('.stage-canvas')) return false;
    form.requestSubmit();
    return !doc.querySelector('[role="alert"]')?.textContent?.startsWith('Still');
  }

  function ready(f: HTMLIFrameElement, doc: Document): void {
    if (frame !== f) return;
    stage.classList.add('is-ready');
    status.textContent = '';
    actions.forEach((b) => (b.disabled = false));
    syncTheme();
    watchGestures(doc);
    // There is no panel beside it here, so bring the puzzle closer (the same as a trackpad pinch).
    // Some puzzles listen on the canvas and some on the stage around it, so let the event bubble.
    doc
      .querySelector('.stage-canvas')
      ?.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, ctrlKey: true, cancelable: true, bubbles: true }));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) playExample(doc);
  }

  /** A few opening turns: the example the panel suggests in its algorithm box. */
  function playExample(doc: Document): void {
    const input = doc.querySelector<HTMLInputElement>('[data-ref="alg"]');
    if (!input?.form || !input.placeholder) return;
    input.value = input.placeholder;
    input.form.requestSubmit();
  }

  function watchGestures(doc: Document): void {
    const target = doc.getElementById('stage');
    if (!target) return;
    const moves = () => doc.querySelector('[data-ref="count"]')?.textContent;
    let down: { x: number; y: number; alternate: boolean; moves: string | null | undefined } | null = null;
    // Capture phase: runs before the puzzle's own handlers.
    target.addEventListener(
      'pointerdown',
      (e) => (down = { x: e.clientX, y: e.clientY, alternate: e.shiftKey || e.button === 2, moves: moves() }),
      { capture: true },
    );
    target.addEventListener(
      'pointermove',
      (e) => {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > DRAG_PX) {
          down = null;
          onStep('look');
        }
      },
      { capture: true },
    );
    target.addEventListener(
      'pointerup',
      () => {
        const tap = down;
        down = null;
        if (!tap) return;
        // The puzzle handles the tap after this; a turn shows up in its move count.
        setTimeout(() => {
          if (moves() !== tap.moves) onStep(tap.alternate ? 'back' : 'turn');
        }, 60);
      },
      { capture: true },
    );
  }

  function syncTheme(): void {
    frame?.contentWindow?.postMessage({ type: 'theme', theme: document.documentElement.dataset.theme }, location.origin);
  }
  new MutationObserver(syncTheme).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  actions.forEach((b) => b.addEventListener('click', () => press(b.dataset.press!)));
  picks.forEach((b) => b.addEventListener('click', () => show(DEMOS[Number(b.dataset.pick)])));
  show(DEMOS[0]);
}
