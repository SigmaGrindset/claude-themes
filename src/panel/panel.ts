import type { Guard } from '../guard';
import { FONT_CHOICES, LIMITS, type Look, type Settings, type Store, type Tweaks } from '../settings';
import { defaultLook, themes } from '../themes';
import { SCENE_IDS, THEME_IDS, type SceneId, type ThemeId } from '../themes/types';
import { createButton } from './button';
import { panelStyles } from './style';
import { createThumbnails } from './thumbnails';

export const PANEL_ID = 'ct-panel';
const CHECK_EVERY_MS = 1000;
const KEY_EVENTS = ['keydown', 'keyup', 'keypress', 'beforeinput', 'paste', 'copy', 'cut'];

const SCENE_NAMES: Record<SceneId, string> = { contour: 'Contours', aurora: 'Aurora', paper: 'Cut paper', dunes: 'Dunes', none: 'None' };
const FONT_NAMES: Record<Look['font'], string> = { theme: 'Theme default', system: 'System', figtree: 'Figtree', literata: 'Literata', mono: 'Plex Mono' };

interface Slider { label: string; step: number; /** What a screen reader says for a value. */ say(value: number): string }
const SLIDERS: Record<keyof typeof LIMITS, Slider> = {
  width: { label: 'Chat width', step: 20, say: (value) => `${value} pixels` },
  dim: { label: 'Dim scene', step: 0.05, say: (value) => `${Math.round(value * 100)}%` },
  motion: { label: 'Motion', step: 0.1, say: (value) => (value === 0 ? '0, still' : `${value}`) },
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

/** Everything in the panel. `show` brings it in line with the settings. */
function createControls(guard: Guard, store: Store, close: () => void) {
  const thumbnails = createThumbnails(guard);
  const button = (className: string, onClick: () => void, ...children: (Node | string)[]): HTMLButtonElement => {
    const element = el('button', { className }, ...children);
    element.addEventListener('click', guard(onClick));
    return element;
  };

  const pick = (change: Partial<Settings>) => store.update((settings) => ({ ...settings, ...change }));
  const tweak = (tweaks: Tweaks, id = store.current.theme) =>
    store.update((settings) => ({ ...settings, tweaks: { ...settings.tweaks, [id]: { ...settings.tweaks[id], ...tweaks } } }));

  /** For what the pointer drags, which can change more often than the screen: the last value of each frame. */
  let waiting: Tweaks | null = null;
  const tweakSoon = (tweaks: Tweaks) => {
    if (waiting) return void Object.assign(waiting, tweaks);
    waiting = tweaks;
    const id = store.current.theme;
    requestAnimationFrame(
      guard(() => {
        waiting = null;
        tweak(tweaks, id);
      }),
    );
  };

  const themeButtons = Object.fromEntries(
    THEME_IDS.map((id) => [id, button('theme', () => pick({ on: true, theme: id }), thumbnails.canvases[id], el('span', {}, themes[id].name))]),
  ) as Record<ThemeId, HTMLButtonElement>;
  const off = button('off', () => pick({ on: false }), 'Off');

  interface Row { element: HTMLElement; show(look: Look): void }
  const row = (id: string, label: string, control: HTMLElement) => el('div', { className: 'row' }, el('label', { htmlFor: id }, label), control);

  const choice = <K extends 'scene' | 'font'>(key: K, label: string, order: readonly Look[K][], names: Record<Look[K], string>): Row => {
    const select = el('select', { id: key }, ...order.map((value) => el('option', { value }, names[value])));
    select.addEventListener('change', guard(() => tweak({ [key]: select.value })));
    return { element: row(key, label, el('span', { className: 'choice' }, select)), show: (look) => (select.value = look[key]) };
  };

  const slider = (key: keyof typeof LIMITS): Row => {
    const { label, step, say } = SLIDERS[key];
    const [min, max] = LIMITS[key];
    const input = el('input', { id: key, type: 'range', min: `${min}`, max: `${max}`, step: `${step}` });
    input.addEventListener('input', guard(() => tweakSoon({ [key]: input.valueAsNumber })));
    return {
      element: row(key, label, input),
      show(look) {
        input.valueAsNumber = look[key];
        input.ariaValueText = say(look[key]);
        input.style.setProperty('--at', `${(look[key] - min) / (max - min)}`);
      },
    };
  };

  const accent = (): Row => {
    const own = themes.minimal.defaults.accents.map((_, i) => button('swatch', () => tweak({ accent: themes[store.current.theme].defaults.accents[i] })));
    const custom = el('input', { type: 'color', ariaLabel: 'Custom accent' });
    custom.addEventListener('input', guard(() => tweakSoon({ accent: custom.value as Look['accent'] })));
    return {
      element: el('div', { className: 'row', role: 'group', ariaLabel: 'Accent' }, el('span', {}, 'Accent'), el('div', { className: 'accents' }, ...own, custom)),
      show({ theme, accent }) {
        const { accents } = theme.defaults;
        own.forEach((swatch, i) => {
          swatch.style.background = accents[i]!;
          swatch.ariaLabel = `Accent ${i + 1}, ${accents[i]}`;
          swatch.ariaPressed = `${accents[i] === accent}`;
        });
        custom.value = accent;
        custom.ariaPressed = `${!accents.includes(accent)}`;
      },
    };
  };

  const rows: Row[] = [
    choice('scene', 'Background', SCENE_IDS, SCENE_NAMES),
    accent(),
    choice('font', 'Font', FONT_CHOICES, FONT_NAMES),
    ...(Object.keys(SLIDERS) as (keyof typeof SLIDERS)[]).map(slider),
  ];
  const settings = el('div', {}, ...rows.map(({ element }) => element));
  const note = el('p', { className: 'note' }, "Themes are off. Pick one to turn them back on. The Claude themes icon in Chrome's toolbar opens this panel.");
  // Not `disabled`, because then it would lose the focus, and the next key press would go to the page.
  const reset = button('quiet', () => {
    if (reset.ariaDisabled === 'true') return;
    store.update((all) => ({ ...all, tweaks: { ...all.tweaks, [all.theme]: undefined } }));
  }, 'Reset to theme');

  return {
    element: el(
      'aside',
      { className: 'panel', ariaLabel: 'Theme settings' },
      el('div', { className: 'themes' }, ...Object.values(themeButtons)),
      off,
      settings,
      note,
      el('div', { className: 'foot' }, reset, button('quiet', close, 'Close')),
    ),
    show(look: Look, on: boolean) {
      const { theme, tweaks } = store.current;
      for (const id of THEME_IDS) themeButtons[id].ariaPressed = `${on && id === theme}`;
      off.ariaPressed = `${!on}`;
      settings.hidden = !on;
      note.hidden = on;
      reset.ariaDisabled = `${!on || !tweaks[theme]}`;
      for (const { show } of rows) show(look);
    },
    focus: (id: ThemeId) => themeButtons[id].focus(),
    dispose: thumbnails.dispose,
  };
}

/** The settings panel and the button that opens it, on an element of their own next to the page's body. */
export function createPanel(guard: Guard, store: Store) {
  const host = el('div', { id: PANEL_ID });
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

  const update = () => {
    const shown = look ?? { ...defaultLook(store.current.theme), font: 'system' };
    const next = panelStyles(shown);
    if (next !== styles) {
      sheet.replaceSync(next);
      styles = next;
    }
    controls.element.hidden = !open;
    if (open) controls.show(shown, look !== null);
    host.toggleAttribute('data-open', open);
    button.show(look !== null && !open);
    if (!open && !look) host.remove();
    watch();
  };

  const openFrom = (from: Element | null) => {
    before = from;
    open = true;
    update();
    controls.focus(look ? look.theme.id : THEME_IDS[0]);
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
  const controls = createControls(guard, store, close);
  shadow.adoptedStyleSheets = [sheet];
  shadow.append(button.element, controls.element);

  /** The keys whose press is ours until their release, wherever the focus goes, and whether the panel was open at the press. */
  const pressed = new Map<string, boolean>();

  // On the window and before the page adds its own listeners, so the page hears nothing of what is typed in here.
  // The controls hear nothing either, but what the browser does with a key still happens.
  const onKey = guard((event: Event) => {
    const { type, key, code, repeat } = event as KeyboardEvent;
    // The browser copies and pastes where text is selected, which can be on the page while the focus is in here.
    const inside = event.target === host || document.activeElement === host;
    if (type === 'keydown' && !repeat) {
      // The release of the last press may have gone to another window.
      pressed.delete(code);
      // While the panel is closed, only the keys that press the Theme button are ours.
      if (inside ? open || key === 'Enter' || key === ' ' : open && key === 'Escape') pressed.set(code, open);
      if (open && key === 'Escape') close();
    }
    if ((open && inside) || pressed.has(code)) event.stopImmediatePropagation();
    // A key that has opened or closed the panel does nothing more while it is held down.
    if (pressed.has(code) && pressed.get(code) !== open) event.preventDefault();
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
    dispose() {
      listening.abort();
      clearInterval(timer);
      button.dispose();
      controls.dispose();
      host.remove();
    },
  };
}
