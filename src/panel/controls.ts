import type { Guard } from '../guard';
import { PICTURE_IDS, type PictureId } from '../pictures';
import { FONT_CHOICES, LIMITS, type Look, type Settings, type Store, type Tweaks } from '../settings';
import { themes } from '../themes';
import { SCENE_IDS, THEME_IDS, type SceneId, type ThemeId } from '../themes/types';
import { createThumbnails } from './thumbnails';

const SCENE_NAMES: Record<SceneId, string> = {
  contour: 'Contours', aurora: 'Aurora', paper: 'Cut paper', dunes: 'Dunes', clouds: 'Clouds', peaks: 'Mountains', ink: 'Planet', none: 'None',
  ...(Object.fromEntries(PICTURE_IDS.map((id) => [id, themes[id].name])) as Record<PictureId, string>),
};
const FONT_NAMES: Record<Look['font'], string> = { theme: 'Theme default', system: 'System', figtree: 'Figtree', literata: 'Literata', mono: 'Plex Mono' };
const OLD_TAB = 'Claude themes was updated. Refresh this page to save your changes.';
/** How long a screen reader needs to know a part that has just appeared. */
const ANNOUNCE_MS = 100;

interface Slider { label: string; step: number; /** What a screen reader says for a value. */ say(value: number): string }
type SliderKey = Exclude<keyof typeof LIMITS, 'behind'>;
const SLIDERS: Record<SliderKey, Slider> = {
  width: { label: 'Chat width', step: 20, say: (value) => `${value} pixels` },
  dim: { label: 'Dim scene', step: 0.05, say: (value) => `${Math.round(value * 100)}%` },
  through: { label: 'Behind text', step: 0.02, say: (value) => `${Math.round(value * 100)}% of the background shows` },
  motion: { label: 'Motion', step: 0.1, say: (value) => (value === 0 ? '0, still' : `${value}`) },
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

/** Everything in the panel. `show` brings it in line with the settings. */
export function createControls(guard: Guard, store: Store, { close, saveReport }: { close(): void; saveReport(): void }) {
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

  const slider = (key: SliderKey): Row => {
    const { label, step, say } = SLIDERS[key];
    const [min, max] = LIMITS[key];
    const input = el('input', { id: key, type: 'range', min: `${min}`, max: `${max}`, step: `${step}` });
    input.addEventListener('input', guard(() => tweakSoon({ [key]: input.valueAsNumber })));
    const element = row(key, label, input);
    return {
      element,
      show(look) {
        // Without a sheet, nothing is between the scene and the text that could let more or less of it through.
        if (key === 'through') element.hidden = !look.theme.colors.sheet;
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
    ...(Object.keys(SLIDERS) as SliderKey[]).map(slider),
  ];
  const settings = el('div', {}, ...rows.map(({ element }) => element));
  const iconNote = el('span', {}, " The Claude themes icon in Chrome's toolbar opens this panel.");
  const note = el('p', { className: 'note' }, 'Themes are off. Pick one to turn them back on.', iconNote);
  /** What isn't themed on this page. */
  let problems: string[] = [];
  /** What the line about it says. */
  let said = '';
  const problem = el('span');
  const report = button('quiet report', saveReport, 'Save page report');
  report.hidden = true;
  // Not `disabled`, because then it would lose the focus, and the next key press would go to the page.
  const reset = button('quiet', () => {
    if (reset.ariaDisabled === 'true') return;
    store.update((all) => ({ ...all, tweaks: { ...all.tweaks, [all.theme]: undefined } }));
  }, 'Reset to theme');

  /** One line at most. In a tab that can't save anymore it says only that, because a refresh comes first. */
  const showProblem = () => {
    const { connected } = store;
    const text = !connected ? OLD_TAB : problems.length ? `Not themed on this page: ${problems.join(', ')}.` : '';
    // Screen readers say it each time it is written.
    if (text !== said) problem.textContent = said = text;
    report.hidden = !connected || !problems.length;
    iconNote.hidden = !connected;
  };

  return {
    element: el(
      'aside',
      { className: 'panel', ariaLabel: 'Theme settings' },
      el('div', { className: 'themes' }, ...Object.values(themeButtons)),
      off,
      settings,
      note,
      // Always there, because screen readers only say what changes in a part they know.
      el('div', { className: 'problem' }, el('span', { role: 'status' }, problem), ' ', report),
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
      showProblem();
    },
    /** The parts of the page that aren't themed, or none. */
    setProblems(labels: string[]) {
      problems = labels;
      showProblem();
    },
    /** For a panel that opens with that line: to screen readers it only appears a moment later, so they say it. */
    announceProblem() {
      problem.ariaHidden = 'true';
      setTimeout(guard(() => void (problem.ariaHidden = null)), ANNOUNCE_MS);
    },
    focus: (id: ThemeId) => themeButtons[id].focus(),
    dispose: thumbnails.dispose,
  };
}
