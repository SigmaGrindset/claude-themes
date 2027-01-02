import { runAll, type Guard } from '../guard';
import { FIRST_RUN, type Look, type Store } from '../settings';
import { defaultLook } from '../themes';
import { createButton } from './button';
import { createControls } from './controls';
import { panelStyles } from './style';

export const PANEL_ID = 'ct-panel';
const CHECK_EVERY_MS = 1000;
const KEY_EVENTS = ['keydown', 'keyup', 'keypress', 'beforeinput', 'paste', 'copy', 'cut'];

/** The settings panel and the button that opens it, on an element of their own next to the page's body. */
export function createPanel(guard: Guard, store: Store, { opened, saveReport }: { opened(): void; saveReport(): void }) {
  const host = document.createElement('div');
  host.id = PANEL_ID;
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  const listening = new AbortController();
  /** What the page shows, or null while themes are off. */
  let look: Look | null = null;
  let open = false;
  /** What had the focus before the panel opened. */
  let before: Element | null = null;
  let styles = '';
  let timer: number | undefined;

  /** The panel can open before the page has a body. The button waits for one, because its place depends on the page. */
  const check = () => {
    if (!host.isConnected && (open || document.readyState !== 'loading')) document.documentElement.append(host);
    button.place();
  };

  /** Runs now and once a second, which finds any change to the page, and brings us back if the page has removed us. */
  const watch = () => {
    clearInterval(timer);
    if (document.hidden || !(open || look)) return;
    check();
    timer = window.setInterval(guard(check), CHECK_EVERY_MS);
  };

  const focusInside = () => controls.focus(look ? look.theme.id : FIRST_RUN.theme);

  /** If `change` hides what has the focus, another part of the panel gets it, or the next key press would go to the page. */
  const keepingFocus = (change: () => void) => {
    // Asked before, because the browser may take the focus away at once.
    const focused = shadow.activeElement;
    change();
    if (focused?.closest('[hidden], [inert], :disabled')) focusInside();
  };

  const update = () => {
    const shown = look ?? { ...defaultLook(store.current.theme), font: 'system' };
    const next = panelStyles(shown);
    if (next !== styles) {
      sheet.replaceSync(next);
      styles = next;
    }
    controls.element.hidden = !open;
    if (open) keepingFocus(() => controls.show(shown, look !== null));
    host.toggleAttribute('data-open', open);
    button.show(look !== null && !open);
    if (!open && !look) host.remove();
    watch();
  };

  const openFrom = (from: Element | null) => {
    before = from;
    open = true;
    update();
    focusInside();
    controls.announceProblem();
    opened();
  };

  const close = () => {
    const active = document.activeElement;
    // Someone who has gone on to another part of the page stays there.
    const elsewhere = active !== null && active !== host && active !== document.body;
    (shadow.activeElement as HTMLElement | null)?.blur();
    open = false;
    update();
    if (!elsewhere) (before as HTMLElement | null)?.focus({ preventScroll: true });
    before = null;
  };

  const button = createButton(guard, () => openFrom(button.element));
  const controls = createControls(guard, store, { close, saveReport });
  shadow.adoptedStyleSheets = [sheet];
  shadow.append(button.element, controls.element);

  /** The keys whose press is ours until their release, wherever the focus goes, and whether the panel was open at the press. */
  const pressed = new Map<string, boolean>();

  // On the window and before the page adds its own listeners, so the page hears nothing of what is typed in here.
  // The controls hear nothing either, but what the browser does with a key still happens.
  const onKey = guard((event: Event) => {
    const { type, key, code, repeat, isComposing } = event as KeyboardEvent;
    // The browser copies and pastes where text is selected, which can be on the page while the focus is in here.
    const inside = event.target === host || document.activeElement === host;
    // While a letter is being composed, Escape only ends that.
    const closes = open && key === 'Escape' && !isComposing;
    if (type === 'keydown' && !repeat) {
      // The release of the last press may have gone to another window.
      pressed.delete(code);
      // While the panel is closed, only the keys that press the Theme button are ours.
      if (inside ? open || key === 'Enter' || key === ' ' : closes) pressed.set(code, open);
      if (closes) close();
    }
    if ((open && inside) || pressed.has(code)) event.stopImmediatePropagation();
    // A key that has opened or closed the panel does nothing more while it is held down.
    if (pressed.has(code) && pressed.get(code) !== open) event.preventDefault();
    if (type === 'keydown' && open && inside && controls.press(event as KeyboardEvent, shadow.activeElement)) event.preventDefault();
    if (type === 'keyup') pressed.delete(code);
  });
  const { signal } = listening;
  for (const type of KEY_EVENTS) addEventListener(type, onKey, { capture: true, signal });
  document.addEventListener('visibilitychange', guard(watch), { signal });
  document.addEventListener('DOMContentLoaded', guard(watch), { signal });
  addEventListener('resize', guard(watch), { signal });

  return {
    /** Follows the settings. Null means that themes are off, and then only an open panel stays. */
    show(next: Look | null) {
      look = next;
      update();
    },
    toggle() {
      if (open) close();
      else openFrom(shadow.activeElement ?? document.activeElement);
    },
    /** What isn't themed on this page, in the words of the hooks' labels. */
    setProblems(labels: string[]) {
      keepingFocus(() => controls.setProblems(labels));
    },
    dispose() {
      runAll(
        () => listening.abort(),
        () => clearInterval(timer),
        button.dispose,
        controls.dispose,
        () => host.remove(),
      );
    },
  };
}
