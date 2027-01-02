import type { Hex } from '../color';
import type { Guard } from '../guard';
import { mostThrough, shownBehind } from '../material';
import { FONT_CHOICES, LIMITS, resolve, type Look, type Store, type Tweaks } from '../settings';
import { themes } from '../themes';
import type { ThemeId } from '../themes/types';
import { buttonsWith, el, grayOut, isGray } from './dom';

const FONT_NAMES: Record<Look['font'], string> = { theme: 'Theme default', system: 'System', figtree: 'Figtree', literata: 'Literata', mono: 'Plex Mono' };

interface Slider {
  label: string;
  range: readonly [min: number, max: number];
  /** Where it ends with this look, if that is before the end of its range. */
  most?(look: Look): number;
  step: number;
  /** The value, or null where the slider would change nothing. */
  read(look: Look): number | null;
  /** What is saved for a value. */
  write(value: number, look: Look): Tweaks;
  /** The value as text, and as a screen reader says it if that is different. */
  text(value: number): string;
  say?(value: number): string;
}
const percent = (value: number) => `${Math.round(value * 100)}%`;
const ofTheBackground = (value: number) => `${percent(value)} of the background shows`;
/** What the look would let through if the user had not changed it. */
const ownBehind = (look: Look) => shownBehind({ ...look, behind: 0 });

const SLIDERS = {
  motion: { label: 'Motion', range: LIMITS.motion, step: 0.1, read: (look) => look.motion, write: (motion) => ({ motion }), text: (value) => (value === 0 ? 'Still' : `${value.toFixed(1)}x`) },
  dim: { label: 'Dim', range: LIMITS.dim, step: 0.05, read: (look) => look.dim, write: (dim) => ({ dim }), text: percent },
  // Without a sheet, nothing is between the scene and the text that could let more or less of it through.
  through: { label: 'Behind text', range: LIMITS.through, most: mostThrough, step: 0.02, read: (look) => (look.theme.colors.sheet ? look.through : null), write: (through) => ({ through }), text: percent, say: ofTheBackground },
  // Saved as the difference, so it makes sense in another look too.
  behind: {
    label: 'Behind panels', range: [0, 1], step: 0.01, read: (look) => (look.material === 'solid' || look.material === 'bare' ? null : shownBehind(look)),
    write: (value, look) => ({ behind: Math.round((value - ownBehind(look)) * 100) / 100 }), text: percent, say: ofTheBackground,
  },
  width: { label: 'Chat width', range: LIMITS.width, step: 20, read: (look) => look.width, write: (width) => ({ width }), text: (value) => `${value}`, say: (value) => `${value} pixels` },
} satisfies Partial<Record<keyof Tweaks, Slider>>;

/** The second tab: everything that is saved for the chosen theme only. */
export function createAdjustTab(guard: Guard, store: Store) {
  const button = buttonsWith(guard);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /** The theme as this user would get it without changes of their own. */
  const ownOf = (id: ThemeId) => resolve({ ...store.current, on: true, theme: id, tweaks: {} }, calm.matches)!;
  /** Only what differs from that is saved. */
  const tweak = (tweaks: Tweaks, id = store.current.theme) => {
    const own = ownOf(id);
    store.update((settings) => {
      const next: Tweaks = { ...settings.tweaks[id], ...tweaks };
      for (const key of Object.keys(tweaks) as (keyof Tweaks)[]) if (next[key] === own[key]) delete next[key];
      return { ...settings, tweaks: { ...settings.tweaks, [id]: next } };
    });
  };

  /** For what the pointer drags, which can change more often than the screen: the last value of each frame. */
  let waiting: Tweaks | null = null;
  const tweakSoon = (tweaks: Tweaks) => {
    if (waiting) return void Object.assign(waiting, tweaks);
    waiting = tweaks;
    const id = store.current.theme;
    requestAnimationFrame(
      guard(() => {
        // A button has put it back meanwhile.
        if (waiting !== tweaks) return;
        waiting = null;
        tweak(tweaks, id);
      }),
    );
  };

  interface Row { element: HTMLElement; show(look: Look, changed: Set<string>): void }
  /** A label, the control, and a button that is only there after a change, and takes it back. */
  const row = (key: keyof Tweaks, name: string, { label, parts, focus, show }: { label: HTMLElement; parts: HTMLElement[]; focus(): void; show(look: Look): boolean | void }): Row => {
    const back = button('undo', () => {
      // First, because the button that has the focus is about to go.
      focus();
      waiting = null;
      tweak({ [key]: undefined });
    }, '↺');
    back.title = back.ariaLabel = `${name}: back to the theme's own`;
    const element = el('div', { className: 'row' }, label, ...parts, back);
    return {
      element,
      show(look, changed) {
        element.hidden = show(look) === false;
        back.hidden = !changed.has(key);
      },
    };
  };

  const slider = (key: keyof typeof SLIDERS): Row => {
    const { label, range: [min, max], most = () => max, step, read, write, text, say = text }: Slider = SLIDERS[key];
    const input = el('input', { id: key, type: 'range', min: `${min}`, max: `${max}`, step: `${step}` });
    // The slider itself says it to screen readers.
    const said = el('span', { className: 'value', ariaHidden: 'true' });
    let shown: Look;
    input.addEventListener('input', guard(() => tweakSoon(write(input.valueAsNumber, shown))));
    return row(key, label, {
      label: el('label', { htmlFor: key }, label),
      parts: [input, said],
      focus: () => input.focus(),
      show(look) {
        shown = look;
        const value = read(look);
        if (value === null) return false;
        const end = most(look);
        const at = Math.min(value, end);
        input.max = `${end}`;
        input.valueAsNumber = at;
        input.ariaValueText = say(at);
        said.textContent = text(at);
        input.style.setProperty('--at', `${(at - min) / (end - min)}`);
      },
    });
  };

  const font = (): Row => {
    const select = el('select', { id: 'font' }, ...FONT_CHOICES.map((value) => el('option', { value }, FONT_NAMES[value])));
    select.addEventListener('change', guard(() => tweak({ font: select.value as Look['font'] })));
    return row('font', 'Font', {
      label: el('label', { htmlFor: 'font' }, 'Font'),
      parts: [el('span', { className: 'choice wide' }, select)],
      focus: () => select.focus(),
      show: (look) => void (select.value = look.font),
    });
  };

  const accent = (): Row => {
    const own = themes.minimal.defaults.accents.map((_, i) => button('swatch', () => tweak({ accent: themes[store.current.theme].defaults.accents[i] })));
    const custom = el('input', { type: 'color', ariaLabel: 'Custom accent' });
    custom.addEventListener('input', guard(() => tweakSoon({ accent: custom.value as Hex })));
    return row('accent', 'Accent', {
      label: el('span', {}, 'Accent'),
      parts: [el('div', { className: 'accents wide', role: 'group', ariaLabel: 'Accent' }, ...own, custom)],
      focus: () => own[0]!.focus(),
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
    });
  };

  const background = (['motion', 'dim', 'through', 'behind'] as const).map(slider);
  const text = [accent(), font(), slider('width')];
  const name = el('span');
  const reset = button('quiet', () => {
    if (isGray(reset)) return;
    waiting = null;
    store.update((all) => ({ ...all, tweaks: { ...all.tweaks, [all.theme]: undefined } }));
  });

  return {
    element: el(
      'div',
      { className: 'view' },
      el('h2', {}, name, el('small', {}, 'only this theme')),
      el('h3', {}, 'Background'),
      ...background.map(({ element }) => element),
      el('h3', {}, 'Text and color'),
      ...text.map(({ element }) => element),
      el('div', { className: 'end' }, reset),
    ),
    show(look: Look) {
      // An earlier version also saved values that are the theme's own.
      const own = ownOf(look.theme.id);
      const tweaks = Object.entries(store.current.tweaks[look.theme.id] ?? {});
      const changed = new Set(tweaks.filter(([key, value]) => value !== own[key as keyof Tweaks]).map(([key]) => key));
      name.textContent = look.theme.name;
      reset.textContent = `Reset ${look.theme.name}`;
      grayOut(reset, changed.size === 0);
      for (const { show } of [...background, ...text]) show(look, changed);
    },
  };
}
