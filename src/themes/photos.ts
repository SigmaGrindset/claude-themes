import { mix, parseHex, toHex, type Hex } from '../color';
import type { PictureId } from '../pictures';
import type { Family, Theme } from './types';

/** [radius, radiusSmall] */
const CORNERS = { round: [14, 9], soft: [9, 6], sharp: [3, 2] } as const;

interface Parts { bg: Hex; text: Hex; user: Hex; accents: Theme['defaults']['accents']; font: Family; corners: keyof typeof CORNERS; through: number; calm: number; lessOnNewChat?: number; brightest?: Hex }

/** A dark theme around a picture. The other colors follow from the page color, the text color and the accents. */
function around(id: PictureId, name: string, { bg, text, user, accents, font, corners, through, calm, lessOnNewChat, brightest }: Parts): Theme {
  const [radius, radiusSmall] = CORNERS[corners];
  const blend = (from: Hex, to: Hex, share: number) => toHex(mix(parseHex(from), parseHex(to), share));
  const clear = (percent: number) => `rgb(${parseHex(text).join(' ')}/.${percent.toString().padStart(2, '0')})`;
  return {
    id,
    name,
    mode: 'dark',
    layout: 'bubbles',
    colors: {
      bg, text, user, muted: blend(bg, text, 0.66), side: blend(bg, '#000000', 0.18), field: blend(bg, text, 0.09), code: blend(bg, '#000000', 0.34), menu: blend(bg, text, 0.055),
      sheet: blend(bg, text, 0.02), onAccent: blend(accents[0], '#000000', 0.86),
      keyword: accents[0], string: accents[1], number: accents[2], comment: blend(bg, text, 0.52),
      line: clear(15), hover: clear(7),
    },
    body: font,
    display: font,
    radius,
    radiusSmall,
    textSize: 16,
    lineHeight: 1.66,
    headingWeight: 600,
    defaults: { scene: id, accents, width: 720, dim: 0, through, calm, motion: 1 },
    lessOnNewChat,
    brightest,
  };
}

export const photos: Record<PictureId, Theme> = {
  hole: around('hole', 'Black hole', { bg: '#080a10', text: '#eef1f6', user: '#29303d', accents: ['#e3e9f4', '#ffcfa3', '#9db8e6', '#f0a48f'], font: 'figtree', corners: 'round', through: 0.42, calm: 0, lessOnNewChat: 0.16 }),
  nebula: around('nebula', 'Nebula', { bg: '#050a18', text: '#e6eefc', user: '#12305a', accents: ['#ff6f8c', '#5db8ff', '#b79bff', '#ffc08a'], font: 'hanken', corners: 'round', through: 0.5, calm: 0.24 }),
  sea: around('sea', 'Sunset sea', { bg: '#1b0c1f', text: '#fdebee', user: '#5a1f45', accents: ['#ffd38a', '#ff8fa9', '#d6a4f0', '#ffab86'], font: 'instrument', corners: 'round', through: 0.38, calm: 0.48 }),
  earth: around('earth', 'Earth', { bg: '#060d18', text: '#e8f0f8', user: '#173a5c', accents: ['#7fc0ff', '#f0b09a', '#9fe0cf', '#f3dc9f'], font: 'hanken', corners: 'soft', through: 0.4, calm: 0.24 }),
  storm: around('storm', 'Hurricane', { bg: '#0c1828', text: '#eef4fa', user: '#22497a', accents: ['#8fc6f4', '#f2dab6', '#a5e0d6', '#c6c6f2'], font: 'hanken', corners: 'soft', through: 0.3, calm: 0.5 }),
  orbit: around('orbit', 'High clouds', { bg: '#0a111e', text: '#ebf0f7', user: '#203a60', accents: ['#a9c9f7', '#e9d3b4', '#9adbe0', '#c9b6ee'], font: 'hanken', corners: 'soft', through: 0.36, calm: 0.52 }),
  dusk: around('dusk', 'Dusk clouds', { bg: '#0d1722', text: '#e5edf4', user: '#234257', accents: ['#a9cce2', '#f0d2a4', '#b5b8f0', '#a5d9c7'], font: 'hanken', corners: 'soft', through: 0.5, calm: 0 }),
  ember: around('ember', 'Red clouds', { bg: '#0d161b', text: '#fbece4', user: '#5a2a22', accents: ['#ff8f66', '#7cc0c2', '#ffc58a', '#f28c96'], font: 'instrument', corners: 'round', through: 0.34, calm: 0 }),
  folds: around('folds', 'Folds', { bg: '#110c36', text: '#f3f0ff', user: '#3a2aa0', accents: ['#ff9a80', '#8fb0ff', '#e58fff', '#ffc98a'], font: 'figtree', corners: 'round', through: 0.36, calm: 0.4 }),
  marble: around('marble', 'Red liquid', { bg: '#170f0f', text: '#fbebe8', user: '#5e2220', accents: ['#ff8172', '#f0c8a4', '#eda3b5', '#cfc6c1'], font: 'instrument', corners: 'round', through: 0.34, calm: 0, brightest: '#707070' }),
  waves: around('waves', 'Black waves', { bg: '#0a0a0c', text: '#eeeef0', user: '#2a2b30', accents: ['#d9dce3', '#9fbbdc', '#dcc6a6', '#bfb0d8'], font: 'hanken', corners: 'soft', through: 0.5, calm: 0.5 }),
  mono: around('mono', 'Monochrome', { bg: '#0b0e0e', text: '#e9efee', user: '#2c3534', accents: ['#c8d8d5', '#e2d3b8', '#a9c3d6', '#d9b3ab'], font: 'plexSans', corners: 'sharp', through: 0.34, calm: 0 }),
  sand: around('sand', 'Dark sand', { bg: '#0d0d10', text: '#eceaf1', user: '#2a2933', accents: ['#cfc6ee', '#e8dcc0', '#a9c4e0', '#e6b3b3'], font: 'instrument', corners: 'sharp', through: 0.5, calm: 0.54 }),
};
