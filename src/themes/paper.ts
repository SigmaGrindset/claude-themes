import type { Theme } from './types';

export const paper: Theme = {
  id: 'paper',
  name: 'Paper',
  mode: 'light',
  layout: 'cards',
  colors: {
    bg: '#cfdce2', text: '#1d3448', muted: '#526a7c', side: '#f3f6f6', field: '#ffffff', code: '#f1f5f6', menu: '#fbfcfc',
    sheet: '#fafbfb', user: '#ffffff', onAccent: '#ffffff',
    keyword: '#0f6283', string: '#2c6e49', number: '#a8482c', comment: '#5d7282',
    line: 'rgb(29 52 72/.14)', hover: 'rgb(29 52 72/.065)',
  },
  body: 'figtree',
  display: 'figtree',
  radius: 5,
  radiusSmall: 4,
  textSize: 16,
  lineHeight: 1.68,
  headingWeight: 600,
  defaults: { scene: 'paper', accents: ['#0f6283', '#a8482c', '#2c6e49', '#5d4a94'], width: 720, dim: 0, through: 0.38, calm: 0.25, motion: 0 },
};
