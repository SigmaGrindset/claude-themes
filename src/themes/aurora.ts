import type { Theme } from './types';

export const aurora: Theme = {
  id: 'aurora',
  name: 'Aurora',
  mode: 'dark',
  layout: 'bubbles',
  colors: {
    bg: '#0a1020', text: '#dfe6f2', muted: '#96a3bd', side: '#0b1122', field: '#151d33', code: '#080d1a', menu: '#121a2e',
    sheet: '#0c1326', user: '#1c2747', onAccent: '#06201c',
    keyword: '#a9a4f5', string: '#74d6b8', number: '#e6a0c8', comment: '#7d8aa6',
    line: 'rgb(190 208 240/.13)', hover: 'rgb(190 208 240/.07)',
  },
  body: 'hanken',
  display: 'hanken',
  radius: 10,
  radiusSmall: 7,
  textSize: 16,
  lineHeight: 1.66,
  headingWeight: 600,
  defaults: { scene: 'aurora', accents: ['#74d6b8', '#a9a4f5', '#7cc4ee', '#e6a0c8'], width: 720, dim: 0, through: 0.42, calm: 0.1, motion: 1 },
};
