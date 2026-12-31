import type { Guard } from '../guard';
import { BELOW_BOX_FILLED, BOX_NOTICES, h, MESSAGE, MESSAGE_BOX, NEW_PAGE_BAR } from '../page/hooks';

/** Between the button or the panel and the edge of the window, in px. */
export const EDGE = 16;
/** Between the button and the message box. */
const ROOM = 8;
/** The text in the middle of a page. The button never lies over the messages, not even beside a short one. Without their list, the first one says where they are. */
const COLUMN = [h.messageList, MESSAGE, h.greeting].join();
/** The bar at the top of a chat or of New chat, which has buttons of its own. */
const TOP_BAR = [h.titleBar, NEW_PAGE_BAR.bar].join();
/** What the message box is in. When the box moves without a change of its own size, one of these changes. */
const AROUND_BOX = [h.scroller, h.chatPage, h.newPage];

const visibleBox = (part: Element | null | undefined) => {
  const box = part?.getBoundingClientRect();
  return box && box.width > 0 && box.height > 0 ? box : null;
};
const boxOf = (selector: string, inside: ParentNode | null = document) => visibleBox(inside?.querySelector(selector));

function findMessageBox(): Element | null {
  for (const selector of MESSAGE_BOX) {
    const part = document.querySelector(selector);
    if (visibleBox(part)) return part;
  }
  return null;
}

/** A closed activity panel stays in the page, but hidden. */
const isOpen = (pane: Element) => pane.checkVisibility({ visibilityProperty: true }) && pane.getBoundingClientRect().width > 0;

/** How far from the bottom of the window the button goes: in the corner, or else right above the message box. Null if it has no place. */
function placeFor({ left, right, height }: DOMRect, box: DOMRect | null): number | null {
  if ([...document.querySelectorAll(h.sidePanes)].some(isOpen)) return null;
  // Looked up in two steps, because this selector is slow on a long chat, where there is no such section.
  const cards = boxOf(BELOW_BOX_FILLED, document.querySelector(h.belowBox));
  const bottom = innerHeight - EDGE;
  const covers = (part: DOMRect | null, room: number) => part && left - room < part.right && right + room > part.left && bottom - height - room < part.bottom && bottom + room > part.top;
  if (!covers(box, ROOM) && !covers(cards, 0)) return EDGE;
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
    const messageBox = findMessageBox();
    // One by one, because a single selector for all of them takes 10ms on a long chat.
    const sized = [messageBox, ...AROUND_BOX.map((selector) => document.querySelector(selector))].filter((part) => part !== null);
    if (sized.length !== observed.length || sized.some((part, i) => part !== observed[i])) {
      sizes.disconnect();
      for (const part of sized) sizes.observe(part);
      observed = sized;
    }
    const bottom = placeFor(element.getBoundingClientRect(), visibleBox(messageBox));
    element.style.visibility = bottom === null ? 'hidden' : 'visible';
    if (bottom !== null) element.style.bottom = `${bottom}px`;
  };
  const sizes = new ResizeObserver(guard(place));
  /** The button gets another width when its font arrives. In one observer with the parts above, Chrome would send the page an error when they are replaced. */
  const ownSize = new ResizeObserver(guard(place));

  const dispose = () => {
    ownSize.disconnect();
    sizes.disconnect();
    observed = [];
  };

  return {
    element,
    show(next: boolean) {
      wanted = next;
      if (wanted) {
        ownSize.observe(element);
        return place();
      }
      element.style.visibility = 'hidden';
      dispose();
    },
    /** Finds changes that no size tells, such as another page or a pane that opens over this one. */
    place,
    dispose,
  };
}
