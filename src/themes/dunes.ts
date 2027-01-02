import type { Theme } from './types';

export const dunes: Theme = {
  id: 'dunes',
  name: 'Dunes',
  mode: 'dark',
  layout: 'headings',
  colors: {
    bg: '#21141a', text: '#f0dfd3', muted: '#b59a92', side: '#1c1016', field: '#2d1c22', code: '#180d12', menu: '#291920',
    sheet: '#1f1218', user: null, onAccent: '#2a1208',
    keyword: '#eba676', string: '#b9bd8a', number: '#e58f87', comment: '#94797a',
    line: 'rgb(240 205 185/.15)', hover: 'rgb(240 205 185/.07)',
  },
  body: 'instrument',
  display: 'newsreader',
  radius: 2,
  radiusSmall: 2,
  textSize: 16,
  lineHeight: 1.68,
  headingWeight: 500,
  defaults: { scene: 'dunes', accents: ['#eba676', '#e58f87', '#cfc08a', '#c9a3bd'], width: 700, dim: 0, through: 0.34, calm: 0.15, motion: 0.6 },
};
