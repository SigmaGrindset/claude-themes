import { runAll, type Guard } from '../guard';
import { MODE_ATTRIBUTE as ATTRIBUTE } from './hooks';

const MAX_TRIES = 5;
const WINDOW_MS = 2000;

type Root = Pick<Element, 'getAttribute' | 'setAttribute' | 'removeAttribute'> & Partial<Node>;

/** Keeps claude.ai's own mode (dark, light, system) on the root element in step with the theme, and remembers the page's choice. */
export function createMode(guard: Guard, root: Root = document.documentElement) {
  let observer: MutationObserver | null = null;
  let wanted: 'dark' | 'light' | null = null;
  let pageValue: string | null = null;
  let tries: number[] = [];

  const stop = () => {
    observer?.disconnect();
    observer = null;
  };

  /** Our own writes are dropped from the queue, so every record that reaches `onChange` is the page's. */
  const write = (value: string) => {
    root.setAttribute(ATTRIBUTE, value);
    observer?.takeRecords();
  };

  const onChange = guard(() => {
    const current = root.getAttribute(ATTRIBUTE);
    pageValue = current;
    if (current === wanted) return;
    const now = Date.now();
    tries = tries.filter((t) => now - t < WINDOW_MS);
    if (tries.length >= MAX_TRIES) return stop();
    tries.push(now);
    write(wanted!);
  });

  /** Records still waiting are the page's. Its value is read directly, so this works after the guard has tripped. */
  const adoptWaiting = () => {
    if (observer && observer.takeRecords().length > 0) pageValue = root.getAttribute(ATTRIBUTE);
  };

  return {
    set(mode: 'dark' | 'light' | null) {
      if (mode === null) {
        if (wanted === null) return;
        wanted = null;
        if (!observer) return; // Gave up: the attribute is the page's again.
        return runAll(adoptWaiting, stop, () => {
          if (pageValue === null) root.removeAttribute(ATTRIBUTE);
          else root.setAttribute(ATTRIBUTE, pageValue);
        });
      }
      if (mode === wanted && observer) return;
      adoptWaiting();
      if (!observer) pageValue = root.getAttribute(ATTRIBUTE);
      wanted = mode;
      tries = [];
      write(mode);
      if (!observer) {
        observer = new MutationObserver(onChange);
        observer.observe(root as Node, { attributes: true, attributeFilter: [ATTRIBUTE] });
      }
    },
  };
}
