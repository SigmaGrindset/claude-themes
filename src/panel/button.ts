import type { Guard } from '../guard';
import { BELOW_BOX_FILLED, BOX_NOTICES, h, NEW_PAGE_BAR } from '../page/hooks';

/** Between the button or the panel and the edge of the window, in px. */
export const EDGE = 16;
/** Between the button and the message box. */
const ROOM = 8;
/** The text in the middle of a page. The button never lies over the messages, not even beside a short one. */
const COLUMN = [h.messageList, h.greeting].join();
/** The bar at the top of a chat or of New chat, which has buttons of its own. */
const TOP_BAR = [h.titleBar, NEW_PAGE_BAR.bar].join();
/** When the message box moves or grows, one of these changes its size. */
const SIZED = [h.composer, h.scroller, h.chatPage, h.newPage].join();

const boxOf = (selector: string, inside: ParentNode | null = document) => {
  const box = inside?.querySelector(selector)?.getBoundingClientRect();
  return box && box.width > 0 && box.height > 0 ? box : null;
};

/** A closed activity panel stays in the page, but hidden. */
const isOpen = (pane: Element) => pane.checkVisibility({ visibilityProperty: true }) && pane.getBoundingClientRect().width > 0;

/** How far from the bottom of the window the button goes: in the corner, or else right above the message box. Null if it has no place. */
function placeFor({ left, right, height }: DOMRect): number | null {
  if ([...document.querySelectorAll(h.sidePanes)].some(isOpen)) return null;
  const box = boxOf(h.composer) ?? boxOf(h.composerCard);
  // Looked up in two steps, because this selector is slow on a long chat, where there is no such section.
  const cards = boxOf(BELOW_BOX_FILLED, document.querySelector(h.belowBox));
  const bottom = innerHeight - EDGE;
  const touches = (part: DOMRect | null) => part && left - ROOM < part.right && right + ROOM > part.left && bottom - height - ROOM < part.bottom && bottom + ROOM > part.top;
  if (!touches(box) && !touches(cards)) return EDGE;
  if (!box) return null;
  const above = Math.min(box.top, boxOf(BOX_NOTICES)?.top ?? box.top) - ROOM;
  const column = boxOf(COLUMN);
  // In a very low window there may be no room left below the bar.
  if (above - height < (boxOf(TOP_BAR)?.bottom ?? 0) || (column && left < column.right && right > column.left)) return null;
  return innerHeight - above;
}

/** The Theme button. It is only hidden from view where it has no place, so its size is always known. */
export function createButton(guard: Guard, open: () => void) {
  const element = document.createElement('button');
  element.className = 'open';
  element.textContent = 'Theme';
  element.addEventListener('click', guard(open));
  let wanted = false;
  let observed: Element[] = [];

  const place = () => {
    if (!wanted) return;
    const sized = [...document.querySelectorAll(SIZED)];
    if (sized.length !== observed.length || sized.some((part, i) => part !== observed[i])) {
      sizes.disconnect();
      for (const part of sized) sizes.observe(part);
      observed = sized;
    }
    const bottom = placeFor(element.getBoundingClientRect());
    element.style.visibility = bottom === null ? 'hidden' : 'visible';
    if (bottom !== null) element.style.bottom = `${bottom}px`;
  };
  const sizes = new ResizeObserver(guard(place));

  const dispose = () => {
    sizes.disconnect();
    observed = [];
  };

  return {
    element,
    show(next: boolean) {
      wanted = next;
      if (wanted) return place();
      element.style.visibility = 'hidden';
      dispose();
    },
    /** Finds changes that no size tells, such as another page or a pane that opens over this one. */
    place,
    dispose,
  };
}
