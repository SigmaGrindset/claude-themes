import type { Guard } from '../guard';
import { MATERIALS, type Material } from '../material';
import type { Look, Settings, Store } from '../settings';
import { themes } from '../themes';
import { THEME_IDS, type ThemeId } from '../themes/types';
import { buttonsWith, el, grayOut, isGray } from './dom';
import { createThumbnails } from './thumbnails';

const MATERIAL_NAMES: Record<Material, [name: string, says: string]> = {
  solid: ['Solid', 'Nothing shows through'],
  tint: ['Tint', 'The background shows through, sharp'],
  frost: ['Frosted', 'The background shows through, blurred'],
  glass: ['Glass', 'The clearest, with bright edges'],
  bare: ['Bare', 'No panels at all, on a calmer background'],
};
const SHAPES = [[false, 'Edge to edge'], [true, 'Floating']] as const;
/** How many pixels the small picture of a look has. It is shown half as large. */
const PREVIEW = { width: 116, height: 76 };

/** The first tab: the theme, and what is the same in all themes. */
export function createThemesTab(guard: Guard, store: Store) {
  const button = buttonsWith(guard);
  const pick = (change: Partial<Settings>) => store.update((settings) => ({ ...settings, ...change }));

  let shown = store.current.theme;
  const thumbnails = createThumbnails(guard, (id) => id === shown && paint());
  const themeButtons = Object.fromEntries(
    THEME_IDS.map((id) => [id, button('theme', () => pick({ on: true, theme: id }), thumbnails.canvases[id], el('span', {}, themes[id].name))]),
  ) as Record<ThemeId, HTMLButtonElement>;

  const looks = MATERIALS.map((material) => {
    const [name, title] = MATERIAL_NAMES[material];
    const canvas = el('canvas', { ...PREVIEW, ariaHidden: 'true' });
    const parts = ['side', 'bar', 'box'].map((part) => el('i', { className: part }));
    const choice = button('look', () => pick({ material }), el('span', { className: `mini ${material}` }, canvas, ...parts), el('span', {}, name));
    return { material, canvas, choice: Object.assign(choice, { title }) };
  });
  const shapes = SHAPES.map(([floating, name]) => {
    const choice = button('', () => void (isGray(choice) || pick({ floating })), name);
    return { floating, choice };
  });

  /** The looks lie on the picture of the chosen theme. Until that one is there, they have its background color. */
  const paint = () => {
    const from = thumbnails.canvases[shown];
    const scale = Math.max(PREVIEW.width / from.width, PREVIEW.height / from.height);
    const [width, height] = [from.width * scale, from.height * scale];
    for (const { canvas } of looks) {
      const context = canvas.getContext('2d')!;
      context.clearRect(0, 0, PREVIEW.width, PREVIEW.height);
      context.drawImage(from, (PREVIEW.width - width) / 2, (PREVIEW.height - height) / 2, width, height);
    }
  };

  const iconNote = el('span', {}, " The Claude themes icon in Chrome's toolbar opens this panel.");
  const note = el('p', { className: 'note' }, 'Themes are off, so claude.ai looks as usual. Pick a theme to turn them back on.', iconNote);
  const forAll = el(
    'section',
    {},
    el('h3', {}, 'Panels', el('small', {}, 'same in all themes')),
    el('div', { className: 'looks', role: 'group', ariaLabel: 'Panels' }, ...looks.map(({ choice }) => choice)),
    el('div', { className: 'segments', role: 'group', ariaLabel: 'Shape' }, ...shapes.map(({ choice }) => choice)),
  );

  return {
    element: el('div', { className: 'view' }, el('div', { className: 'themes' }, ...Object.values(themeButtons)), note, forAll),
    show(look: Look, on: boolean) {
      const isOther = look.theme.id !== shown;
      shown = look.theme.id;
      if (isOther) paint();
      const { material, floating } = store.current;
      for (const id of THEME_IDS) themeButtons[id].ariaPressed = `${on && id === shown}`;
      for (const { material: own, choice } of looks) choice.ariaPressed = `${own === material}`;
      for (const { floating: own, choice } of shapes) {
        choice.ariaPressed = `${own === floating}`;
        choice.title = material === 'bare' ? 'Bare has no panels' : '';
        grayOut(choice, material === 'bare');
      }
      forAll.inert = !on;
      note.hidden = on;
      iconNote.hidden = !store.connected;
    },
    /** Scrolls to the chosen theme. */
    reveal: () => themeButtons[shown].scrollIntoView({ block: 'nearest' }),
    focus: (id: ThemeId) => themeButtons[id].focus(),
    dispose: thumbnails.dispose,
  };
}
