import { runAll, type Guard } from '../guard';
import { h } from './hooks';

/** On the text of your messages that are too long for a heading. */
export const LONG = 'data-ct-long';
const MAX_LENGTH = 200;

/** Keeps `LONG` on your long messages. Of a message, only its length and the number of its paragraphs are read. */
export function createMessages(guard: Guard) {
  let observer: MutationObserver | null = null;

  const mark = (text: Element) => void text.toggleAttribute(LONG, text.textContent.length > MAX_LENGTH || text.querySelectorAll('p').length > 1);

  // Runs many times a second while a reply streams in, so it only looks at what changed.
  const onChange = guard((changes: MutationRecord[]) => {
    const texts = new Set<Element>();
    for (const { target, addedNodes } of changes) {
      const around = (target instanceof Element ? target : target.parentElement)?.closest(h.userText);
      if (around) texts.add(around);
      else
        for (const node of addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(h.userText)) texts.add(node);
          else for (const text of node.querySelectorAll(h.userText)) texts.add(text);
        }
    }
    texts.forEach(mark);
  });

  return {
    watch(on: boolean) {
      const old = observer;
      if (on === (old !== null)) return;
      if (old) {
        observer = null;
        return runAll(
          () => old.disconnect(),
          () => document.querySelectorAll(`[${LONG}]`).forEach((text) => text.removeAttribute(LONG)),
        );
      }
      observer = new MutationObserver(onChange);
      // The root element stays when claude.ai changes pages.
      observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
      document.querySelectorAll(h.userText).forEach(mark);
    },
  };
}
