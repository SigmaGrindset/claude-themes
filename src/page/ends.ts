import { runAll, type Guard } from '../guard';
import { floats } from '../material';
import type { Look } from '../settings';
import { h } from './hooks';

/** The height between the title bar and the message box, where the messages show. */
export const ENDS = '--ct-ends';
const NAME = 'ct-ends';
/** The messages fade in and out over this much, in px. */
const FADE = { top: 16, bottom: 22 };
/** The mask is this much wider than the messages on each side, for what reaches out of them. */
const BESIDE = 100;

/**
 * On a screen with many pixels, Chrome scrolls ahead of the page, and the messages would show without their mask until the page catches up, which takes long while a reply streams.
 * It waits for the page where a background stays in place while the rest scrolls. Not with a single such background, which it can handle alone, but with two.
 */
const IN_STEP = Array(2).fill('linear-gradient(transparent, transparent) fixed').join();

/** Messages can't go on behind a part that shows what is behind it, or between the cards of the title bar, or their text would be behind other text. */
export const endsEarly = (look: Look) => look.material !== 'solid' || floats(look);

/**
 * Cuts the messages off at the title bar and the message box. The mask lies on the list of the messages and moves against the scrolling, in the browser and without script.
 * At the end of a chat it reaches past the last message, so nothing of that one is faded. At the start there is room above the first one.
 * A chat too short to scroll has no such animation, and needs no mask.
 */
export function endsStyle(list: string, { titleAbove }: { titleAbove: boolean }): string[] {
  const top = titleAbove ? `transparent, #000 ${FADE.top}px` : '#000, #000';
  const mask = (y: string, height: string) => `mask:linear-gradient(${top}, #000 calc(100% - ${FADE.bottom}px), transparent) -${BESIDE}px ${y}/calc(100% + ${2 * BESIDE}px) ${height} no-repeat no-clip`;
  return [
    // Registered, because the animation starts before there is a height, and an unregistered one that comes later brings no mask anymore.
    // Not inherited, because otherwise every line more in the message box would take Chrome a tenth of a second in a long chat.
    `@property ${ENDS}{syntax:"<length>";inherits:false;initial-value:99999px}`,
    `@keyframes ${NAME}{from{${mask('0', `var(${ENDS})`)}}to{${mask(`calc(100% + ${FADE.bottom}px)`, `calc(var(${ENDS}) + ${FADE.bottom}px)`)}}}`,
    `${list}{background:${IN_STEP} !important;animation:${NAME} linear both !important;animation-duration:auto !important;animation-timeline:scroll(nearest block) !important}`,
  ];
}

/** Calls `apply` with that height, and again each time it changes. */
export function createEnds(guard: Guard, apply: (height: number) => void) {
  let stop: (() => void) | null = null;

  const start = () => {
    const listening = new AbortController();
    let scroller: Element | null = null;
    let holder: HTMLElement | null = null;

    const measure = guard(() => {
      if (!scroller?.isConnected) return;
      const above = parseFloat(getComputedStyle(scroller).paddingTop);
      apply(scroller.clientHeight - above - (holder?.isConnected ? holder.offsetHeight : 0));
    });
    // Before the next paint, in the same frame.
    const sizes = new ResizeObserver(measure);
    const findHolder = guard(() => {
      if (!scroller) return;
      holder = scroller.querySelector<HTMLElement>(h.composerHolder);
      sizes.disconnect();
      for (const part of [scroller, holder]) if (part) sizes.observe(part);
    });
    /** The message box can come after the messages, and be replaced. It is next to their list. */
    const parts = new MutationObserver(findHolder);

    // The browser says by itself when a list of messages gets our animation, so nothing has to look for one.
    const onStart = guard((event: AnimationEvent) => {
      if (event.animationName !== NAME) return;
      event.stopImmediatePropagation();
      const next = (event.target as Element).closest(h.scroller);
      if (!next) return;
      parts.disconnect();
      parts.observe(next, { childList: true });
      scroller = next;
      findHolder();
    });
    addEventListener('animationstart', onStart, { capture: true, signal: listening.signal });
    return () =>
      runAll(
        () => listening.abort(),
        () => sizes.disconnect(),
        () => parts.disconnect(),
      );
  };

  return {
    watch(on: boolean) {
      if (on === (stop !== null)) return;
      const end = stop;
      stop = on ? start() : null;
      end?.();
    },
  };
}
