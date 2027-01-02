import type { Theme } from './types';

export const ink: Theme = {
  id: 'ink',
  name: 'Planet',
  mode: 'dark',
  layout: 'bubbles',
  colors: {
    bg: '#0d0b12', text: '#f3ece8', muted: '#a89fae', side: '#0b0910', field: '#1e1a27', code: '#08070c', menu: '#17141f',
    sheet: '#110f17', user: '#2c2638', onAccent: '#1c0c05',
    keyword: '#ff9a75', string: '#ffd98a', number: '#8fdcc0', comment: '#857c90',
    line: 'rgb(240 230 235/.16)', hover: 'rgb(240 230 235/.07)',
  },
  body: 'plexMono',
  display: 'plexMono',
  radius: 0,
  radiusSmall: 0,
  textSize: 14.5,
  lineHeight: 1.7,
  headingWeight: 600,
  // The planet is drawn in the accent color.
  defaults: { scene: 'ink', accents: ['#ff7a4d', '#5fd9ae', '#6f9dff', '#d9d2c8'], width: 720, dim: 0, through: 0.36, calm: 0, motion: 1 },
};
