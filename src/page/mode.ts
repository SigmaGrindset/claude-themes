import type { Guard } from '../guard';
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

  const onChange = guard(() => {
    const current = root.getAttribute(ATTRIBUTE);
    if (current === wanted) return;
    pageValue = current;
    const now = Date.now();
    tries = tries.filter((t) => now - t < WINDOW_MS);
    if (tries.length >= MAX_TRIES) return stop();
    tries.push(now);
    root.setAttribute(ATTRIBUTE, wanted!);
  });

  return {
    set(mode: 'dark' | 'light' | null) {
      if (mode === wanted) return;
      if (mode === null) {
        stop();
        if (pageValue === null) root.removeAttribute(ATTRIBUTE);
        else root.setAttribute(ATTRIBUTE, pageValue);
        wanted = null;
        return;
      }
      if (wanted === null) pageValue = root.getAttribute(ATTRIBUTE);
      wanted = mode;
      tries = [];
      root.setAttribute(ATTRIBUTE, mode);
      if (!observer) {
        observer = new MutationObserver(onChange);
        observer.observe(root as Node, { attributes: true, attributeFilter: [ATTRIBUTE] });
      }
    },
  };
}
