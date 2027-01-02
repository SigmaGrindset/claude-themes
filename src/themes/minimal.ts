import type { Theme } from './types';

export const minimal: Theme = {
  id: 'minimal',
  name: 'Minimal',
  mode: 'dark',
  layout: 'log',
  colors: {
    bg: '#1a2021', text: '#d6dcd8', muted: '#97a39e', side: '#1f2627', field: '#232b2c', code: '#151a1b', menu: '#232b2c',
    sheet: null, user: null, onAccent: '#1d1705',
    keyword: '#e2b650', string: '#9fc3a5', number: '#d99b7c', comment: '#82908b',
    line: 'rgb(214 220 216/.13)', hover: 'rgb(214 220 216/.07)',
  },
  body: 'plexSans',
  display: 'plexSans',
  radius: 0,
  radiusSmall: 0,
  textSize: 15,
  lineHeight: 1.65,
  headingWeight: 600,
  defaults: { scene: 'contour', accents: ['#e0b04a', '#8fc1a9', '#dd8d6d', '#c9d2ce'], width: 800, dim: 0.3, through: 0, calm: 0, motion: 0 },
};
