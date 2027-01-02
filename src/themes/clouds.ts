import type { Theme } from './types';

export const clouds: Theme = {
  id: 'clouds',
  name: 'Clouds',
  mode: 'dark',
  layout: 'bubbles',
  colors: {
    bg: '#1d1644', text: '#f5f0ff', muted: '#bcb0e4', side: '#1a133f', field: '#2c2266', code: '#160f36', menu: '#251c57',
    sheet: '#221a54', user: '#44349a', onAccent: '#2f0a2c',
    keyword: '#ff9be0', string: '#9fd0ff', number: '#ffc6a0', comment: '#9286c4',
    line: 'rgb(228 214 255/.17)', hover: 'rgb(228 214 255/.08)',
  },
  body: 'figtree',
  display: 'figtree',
  radius: 16,
  radiusSmall: 10,
  textSize: 16,
  lineHeight: 1.66,
  headingWeight: 600,
  defaults: { scene: 'clouds', accents: ['#ff8bdc', '#a9a6ff', '#8fd3ff', '#ffc08f'], width: 720, dim: 0, through: 0.46, calm: 0.34, motion: 1 },
};
