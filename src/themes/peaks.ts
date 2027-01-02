import type { Theme } from './types';

export const peaks: Theme = {
  id: 'peaks',
  name: 'Mountains',
  mode: 'dark',
  layout: 'bubbles',
  colors: {
    bg: '#0b0f26', text: '#eaeffb', muted: '#a0acd1', side: '#090c20', field: '#19214b', code: '#070a1a', menu: '#131a3b',
    sheet: '#0d1230', user: '#283c7c', onAccent: '#2a2208',
    keyword: '#ffe9a8', string: '#9fc6f5', number: '#ffa8a0', comment: '#7c89b3',
    line: 'rgb(210 222 255/.17)', hover: 'rgb(210 222 255/.07)',
  },
  body: 'plexMono',
  display: 'plexMono',
  radius: 0,
  radiusSmall: 0,
  textSize: 14.5,
  lineHeight: 1.7,
  headingWeight: 600,
  defaults: { scene: 'peaks', accents: ['#ffe9a8', '#9fc6f5', '#ffa8a0', '#a8e6c8'], width: 720, dim: 0, through: 0.4, calm: 0.52, motion: 1 },
};
